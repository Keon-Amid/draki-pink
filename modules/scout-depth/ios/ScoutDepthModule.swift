import ARKit
import ExpoModulesCore

// Patterns copied from node_modules:
// - Module + View in one definition: expo-symbols/ios/SymbolModule.swift, expo-image/ios/ImageModule.swift
// - View functions `AsyncFunction("x") { (view: ViewType, ...) in }`: expo-image/ios/ImageModule.swift
//   (expo-modules-core/ios/Api/Builders/ViewDefinitionBuilder.swift forces these onto the main queue
//   when the first argument is the view type, so the view code below always runs on the main thread.)
// - View function with a trailing Promise: expo-camera/ios/CameraViewModule.swift (`takePicture`)
// - Optional returns `-> String? in`: expo-clipboard/ios/ClipboardModule.swift
//
// JS: requireNativeModule('ScoutDepth') and requireNativeView('ScoutDepth'). The first View in a
// module is its default view, registered under the module name (expo-modules-core/ios/Core/Modules/ModuleDefinition.swift).
public class ScoutDepthModule: Module {
  public func definition() -> ModuleDefinition {
    Name("ScoutDepth")

    Function("isSupported") { () -> Bool in
      return scoutDepthSupported()
    }

    View(ScoutDepthView.self) {
      // Promise form (as in expo-camera/ios/CameraViewModule.swift `takePicture`): grab the frame on the
      // main thread, encode the JPEG on a background queue, resolve when done.
      AsyncFunction("takeFrame") { (view: ScoutDepthView, maxSide: Int, quality: Double, promise: Promise) in
        view.takeFrame(maxSide: maxSide, quality: quality, promise: promise)
      }

      AsyncFunction("depthAt") { (view: ScoutDepthView, x: Double, y: Double) -> Double? in
        return view.depthAt(x: x, y: y)
      }

      // Id of the photo takeFrame last took; pass it to depthInBox when that photo's answer comes back.
      AsyncFunction("lastFrameId") { (view: ScoutDepthView) -> Int in
        return view.lastFrameId
      }

      AsyncFunction("depthInBox") { (view: ScoutDepthView, frameId: Int, x: Double, y: Double, w: Double, h: Double) -> Double? in
        return view.depthInBox(frameId: frameId, x: x, y: y, w: w, h: h)
      }
    }
  }
}
