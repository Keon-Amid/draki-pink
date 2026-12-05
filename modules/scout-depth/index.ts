// Scout's LiDAR camera: an ARKit camera view that can also say how far away a point in the picture is.
// Native side: ./ios/ScoutDepthModule.swift and ./ios/ScoutDepthView.swift (iOS only).
//
// Safe to import anywhere: in Expo Go, on Android/web, or in a dev build made before this module
// existed, `depthAvailable` is false and `ScoutDepthView` is a plain black View. Use expo-camera then.
import { requireNativeView, requireOptionalNativeModule } from 'expo';
import { createElement, type ComponentType, type Ref } from 'react';
import { Platform, View, type ViewProps } from 'react-native';

type ScoutDepthNativeModule = {
  isSupported(): boolean;
};

/** What a ref to <ScoutDepthView> can do. */
export type ScoutDepthViewRef = {
  /** Base64 JPEG (no `data:` prefix) of the latest frame, upright in portrait, long side <= maxSide. Null before the first frame. */
  takeFrame(maxSide: number, quality: number): Promise<string | null>;
  /**
   * Meters to what is at (x, y) in the frame: 0..1 fractions, origin top-left, the same coordinates as
   * the vision box. Median of a small window of confident LiDAR readings. Null when there is no depth there.
   */
  depthAt(x: number, y: number): Promise<number | null>;
  /** Id of the frame takeFrame last returned (its LiDAR depth is kept for the next few frames). */
  lastFrameId(): Promise<number>;
  /**
   * Meters to the object in box (x, y, w, h) of frame `frameId`, read from that frame's own depth:
   * the 25th percentile of confident readings in the box. Null when unknown.
   */
  depthInBox(frameId: number, x: number, y: number, w: number, h: number): Promise<number | null>;
};

export type ScoutDepthViewProps = ViewProps & { ref?: Ref<ScoutDepthViewRef> };

const nativeModule: ScoutDepthNativeModule | null =
  Platform.OS === 'ios' ? requireOptionalNativeModule<ScoutDepthNativeModule>('ScoutDepth') : null;

function checkSupported(): boolean {
  if (!nativeModule) return false;
  try {
    return nativeModule.isSupported() === true;
  } catch {
    return false;
  }
}

/** True when the native module is in this build AND the phone has LiDAR depth (iPhone/iPad Pro). */
export const depthAvailable: boolean = checkSupported();

function FallbackView(props: ScoutDepthViewProps) {
  const { ref: _ref, style, ...rest } = props;
  // createElement, not JSX: this file is .ts.
  return createElement(View, { ...rest, style: [{ backgroundColor: 'black' }, style] });
}

function loadNativeView(): ComponentType<ScoutDepthViewProps> {
  if (!nativeModule) return FallbackView;
  try {
    return requireNativeView<ScoutDepthViewProps>('ScoutDepth');
  } catch {
    return FallbackView;
  }
}

/**
 * The camera picture from ARKit, filling its box. Render it only when `depthAvailable` (and never at the
 * same time as expo-camera's CameraView: both want the back camera). The AR session runs while the view is
 * on screen and pauses when it leaves.
 */
export const ScoutDepthView: ComponentType<ScoutDepthViewProps> = loadNativeView();

export type DepthNearness = 'reach' | 'near' | 'mid' | 'far';

/** Meters to the app's hot-and-cold buckets: reach < 0.7 m, near < 1.5 m, mid < 3 m, else far. */
export function metersToNearness(m: number): DepthNearness {
  if (m < 0.7) return 'reach';
  if (m < 1.5) return 'near';
  if (m < 3) return 'mid';
  return 'far';
}

/** Meters to walking steps, about 0.7 m a step, rounded, at least 1. */
export function metersToSteps(m: number): number {
  return Math.max(1, Math.round(m / 0.7));
}
