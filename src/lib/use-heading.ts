// The phone's heading: how far it has turned about the vertical since this screen opened, in degrees, positive to
// the right. Built from the gyroscope and the gravity sensor, which react-native-reanimated (already in every build)
// reads on the UI thread, so it stays accurate even while JS is busy with camera frames.
//
// Turn rate about the vertical = rotation rate (device axes) projected on the downward gravity direction (device
// axes). Both are in the same frame, so the phone's pose doesn't matter. By the right-hand rule a positive rate
// about the downward axis is clockwise seen from above, which is turning right.
// Checked against node_modules/react-native-reanimated/apple/reanimated/apple/sensor/ReanimatedSensor.m:
// GYROSCOPE is CoreMotion's rotationRate in rad/s; GRAVITY is CoreMotion's gravity (pointing down) times 9.81.

import { SensorType, useAnimatedSensor, useFrameCallback, useSharedValue } from 'react-native-reanimated';

const DEG = 180 / Math.PI;

export type Heading = {
  /** Degrees turned to the right since the screen opened; null when the phone has no motion sensors (web, simulator). */
  now: () => number | null;
};

export function useHeading(): Heading {
  const gyro = useAnimatedSensor(SensorType.GYROSCOPE, { interval: 'auto', adjustToInterfaceOrientation: false });
  const gravity = useAnimatedSensor(SensorType.GRAVITY, { interval: 'auto', adjustToInterfaceOrientation: false });
  const heading = useSharedValue(0);
  const samples = useSharedValue(0);
  // +1 when the gravity vector is reported pointing down (iOS), -1 if a platform reports the opposite.
  const down = useSharedValue(1);

  useFrameCallback((frame) => {
    'worklet';
    const dt = Math.min(100, frame.timeSincePreviousFrame ?? 0) / 1000;
    const w = gyro.sensor.value;
    const g = gravity.sensor.value;
    const n = Math.sqrt(g.x * g.x + g.y * g.y + g.z * g.z);
    if (dt <= 0 || n < 0.5) return; // no reading yet
    // The phone is held with its top up, so true "down" has a negative y. If the sensor says otherwise, flip it.
    if (Math.abs(g.y) > 0.5 * n) down.value = g.y < 0 ? 1 : -1;
    const rate = (down.value * (w.x * g.x + w.y * g.y + w.z * g.z)) / n; // rad/s, + = turning right
    heading.value += rate * dt * DEG;
    samples.value += 1;
  });

  return { now: () => (samples.value > 0 ? heading.value : null) };
}
