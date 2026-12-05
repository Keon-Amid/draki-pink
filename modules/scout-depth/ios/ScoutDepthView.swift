import ARKit
import CoreImage
import CoreVideo
import ExpoModulesCore
import SceneKit
import UIKit

/// True when this phone can give LiDAR depth (iPhone Pro / iPad Pro). False on the simulator.
func scoutDepthSupported() -> Bool {
  return ARWorldTrackingConfiguration.isSupported
    && ARWorldTrackingConfiguration.supportsFrameSemantics(.sceneDepth)
}

/// The Guiding screen's camera: an ARKit view (ARSCNView) instead of expo-camera, because ARKit and
/// AVCaptureSession can't both own the back camera. ARKit gives us the camera picture *and* the LiDAR depth map.
///
/// Lifecycle and init copied from node_modules/expo-camera/ios/Current/CameraView.swift
/// (`required init(appContext:)`, `didMoveToWindow`, `removeFromSuperview`).
/// The view functions below are called on the main thread (ViewDefinitionBuilder runs view
/// AsyncFunctions on `.main`), so touching `arView` and `running` here is safe.
class ScoutDepthView: ExpoView {
  private let arView = ARSCNView(frame: .zero)
  private var running = false

  /// One CIContext for the life of the view: making one per frame is slow.
  private let ciContext = CIContext(options: nil)
  /// JPEG encoding happens off the main thread.
  private let encodeQueue = DispatchQueue(label: "scoutdepth.encode", qos: .userInitiated)

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    clipsToBounds = true
    backgroundColor = UIColor.black
    arView.automaticallyUpdatesLighting = false
    arView.scene = SCNScene()
    addSubview(arView)
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    arView.frame = bounds
  }

  override func didMoveToWindow() {
    super.didMoveToWindow()
    if window != nil {
      startSession()
    } else {
      pauseSession()
    }
  }

  override func removeFromSuperview() {
    pauseSession()
    super.removeFromSuperview()
  }

  private func startSession() {
    if running || !ARWorldTrackingConfiguration.isSupported {
      return
    }
    let configuration = ARWorldTrackingConfiguration()
    // LiDAR depth when the phone has it; otherwise plain camera (depthAt then returns nil).
    if ARWorldTrackingConfiguration.supportsFrameSemantics(.sceneDepth) {
      configuration.frameSemantics.insert(.sceneDepth)
    }
    arView.session.run(configuration, options: [.resetTracking, .removeExistingAnchors])
    running = true
  }

  private func pauseSession() {
    if !running {
      return
    }
    arView.session.pause()
    running = false
  }

  // MARK: - takeFrame

  /// Base64 JPEG (no `data:` prefix) of the latest camera frame, upright for a phone held in portrait,
  /// scaled so its long side is at most `maxSide`. Resolves nil when there is no frame yet.
  func takeFrame(maxSide: Int, quality: Double, promise: Promise) {
    guard let frame = arView.session.currentFrame else {
      promise.resolve(nil)
      return
    }
    // capturedImage is in the camera sensor's orientation: landscape, as if the phone were turned with
    // the home side on the right. `.right` rotates it 90° clockwise so it reads upright in portrait.
    // CIImage keeps its own reference to the pixel buffer, so we can let go of the ARFrame here.
    let image = CIImage(cvPixelBuffer: frame.capturedImage).oriented(.right)
    let context = ciContext

    encodeQueue.async {
      let extent = image.extent
      let longSide = max(extent.width, extent.height)
      let limit = CGFloat(max(maxSide, 1))
      let scale = longSide > limit ? limit / longSide : 1.0
      let scaled = scale < 1.0 ? image.transformed(by: CGAffineTransform(scaleX: scale, y: scale)) : image

      guard let cgImage = context.createCGImage(scaled, from: scaled.extent) else {
        promise.resolve(nil)
        return
      }
      let jpegQuality = CGFloat(min(max(quality, 0.0), 1.0))
      guard let data = UIImage(cgImage: cgImage).jpegData(compressionQuality: jpegQuality) else {
        promise.resolve(nil)
        return
      }
      promise.resolve(data.base64EncodedString())
    }
  }

  // MARK: - depthAt

  /// Meters to whatever is at a point of the portrait picture (x, y in 0...1, origin top-left: the same
  /// coordinates as the vision API's box on the frame from takeFrame). Nil when there is no LiDAR depth
  /// or no confident reading around that point.
  func depthAt(x: Double, y: Double) -> Double? {
    guard let depth = arView.session.currentFrame?.sceneDepth else {
      return nil
    }
    // The depth map is in the same landscape sensor orientation as capturedImage (and covers the same
    // field of view), and takeFrame turned that landscape picture 90° clockwise to make the portrait one.
    // Turning a picture clockwise moves its left edge to the top and its top edge to the right, so a
    // landscape point (u, v) lands at portrait (x = 1 - v, y = u). Going back the other way:
    //   u = y        (portrait top-to-bottom runs along landscape left-to-right)
    //   v = 1 - x    (portrait left-to-right runs along landscape bottom-to-top)
    // Corner check: portrait top-left (0, 0) -> landscape (0, 1), the bottom-left corner, which the
    // clockwise turn carries to the top-left. Portrait top-right (1, 0) -> landscape (0, 0), top-left.
    let u = min(max(y, 0.0), 1.0)
    let v = 1.0 - min(max(x, 0.0), 1.0)
    return medianDepth(depth, u: u, v: v, radius: 2)
  }
}

/// Median of the confident, valid depth values in a (2 * radius + 1)² window around landscape point (u, v).
private func medianDepth(_ depth: ARDepthData, u: Double, v: Double, radius: Int) -> Double? {
  let depthMap = depth.depthMap
  guard CVPixelBufferGetPixelFormatType(depthMap) == kCVPixelFormatType_DepthFloat32 else {
    return nil
  }
  let confidenceMap = depth.confidenceMap

  CVPixelBufferLockBaseAddress(depthMap, .readOnly)
  defer { CVPixelBufferUnlockBaseAddress(depthMap, .readOnly) }
  if let confidenceMap = confidenceMap {
    CVPixelBufferLockBaseAddress(confidenceMap, .readOnly)
  }
  defer {
    if let confidenceMap = confidenceMap {
      CVPixelBufferUnlockBaseAddress(confidenceMap, .readOnly)
    }
  }

  let width = CVPixelBufferGetWidth(depthMap)
  let height = CVPixelBufferGetHeight(depthMap)
  guard width > 0, height > 0, let depthBase = CVPixelBufferGetBaseAddress(depthMap) else {
    return nil
  }
  let depthRowBytes = CVPixelBufferGetBytesPerRow(depthMap)

  // The confidence map is one UInt8 (an ARConfidenceLevel raw value) per depth pixel, same size.
  var confidenceBase: UnsafeMutableRawPointer? = nil
  var confidenceRowBytes = 0
  if let confidenceMap = confidenceMap,
     CVPixelBufferGetWidth(confidenceMap) == width,
     CVPixelBufferGetHeight(confidenceMap) == height {
    confidenceBase = CVPixelBufferGetBaseAddress(confidenceMap)
    confidenceRowBytes = CVPixelBufferGetBytesPerRow(confidenceMap)
  }

  let centerX = min(max(Int(u * Double(width)), 0), width - 1)
  let centerY = min(max(Int(v * Double(height)), 0), height - 1)

  var values: [Float32] = []
  values.reserveCapacity((2 * radius + 1) * (2 * radius + 1))

  for row in max(centerY - radius, 0)...min(centerY + radius, height - 1) {
    let depthRow = depthBase.advanced(by: row * depthRowBytes).assumingMemoryBound(to: Float32.self)
    for column in max(centerX - radius, 0)...min(centerX + radius, width - 1) {
      if let confidenceBase = confidenceBase {
        let confidence = confidenceBase.advanced(by: row * confidenceRowBytes).load(fromByteOffset: column, as: UInt8.self)
        if Int(confidence) < ARConfidenceLevel.medium.rawValue {
          continue // low confidence: skip
        }
      }
      let meters = depthRow[column]
      if meters.isFinite && meters > 0 {
        values.append(meters)
      }
    }
  }

  if values.isEmpty {
    return nil
  }
  values.sort()
  return Double(values[values.count / 2])
}
