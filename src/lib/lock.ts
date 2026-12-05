// The lock. A look takes about 2 seconds, so its answer describes where the phone was pointing 2 seconds ago.
// Once a look has seen the target, the lock remembers which way it was as a bearing (built from the phone's own
// turn sensor, heading.ts), and from then on "where is it relative to the phone right now" is known instantly as
// the phone turns. Later looks correct the bearing, or drop the lock when the thing isn't where it should be.
// Pure and deterministic, so it's unit tested (lock.test.ts). Angles in degrees; positive is to the right.

import type { LookResult, Nearness } from './types.ts';

/** How wide the camera sees left to right when the phone is upright: about 53 degrees for the full 4:3 picture
 * (the LiDAR camera), about 41 for a 16:9 photo (expo-camera's 1920x1080). */
export const HFOV_43 = 53;
export const HFOV_169 = 41;

/** Sightings kept, and for how long. */
const KEEP = 3;
const KEEP_MS = 12_000;
/** A new sighting this far from where the lock points means the lock was wrong or the thing moved: start over. */
const DISAGREE_DEG = 30;
/** Looks that pointed at the lock and didn't see the thing, in a row, before the lock is dropped. */
export const MISSES_TO_DROP = 3;
/** A look only counts as "pointed at it" if the lock was this far inside the edge of the picture. */
const EDGE_MARGIN_DEG = 8;
/** With no confirming sighting for this long, the lock is too old to steer by. */
export const STALE_MS = 25_000;

export type LockSighting = { bearing: number; at: number; near: Nearness; label: string };
export type Lock = {
  sightings: LockSighting[];
  /** Looks in a row that pointed at the lock and didn't see the thing. */
  missesInView: number;
  /** Sightings in a row that said "within reach". */
  reachRun: number;
};

export const emptyLock = (): Lock => ({ sightings: [], missesInView: 0, reachRun: 0 });

/** Wrap an angle to -180..180. */
export const wrap = (deg: number): number => ((((deg + 180) % 360) + 360) % 360) - 180;

/** Which way the lock points: the average of the recent sightings (the newest counts double), or null. */
export function bearingOf(lock: Lock): number | null {
  const s = lock.sightings;
  if (s.length === 0) return null;
  const ref = s[s.length - 1].bearing;
  let sum = 0;
  let weight = 0;
  s.forEach((x, i) => {
    const w = i === s.length - 1 ? 2 : 1;
    sum += wrap(x.bearing - ref) * w;
    weight += w;
  });
  return ref + sum / weight;
}

/**
 * Fold one look's answer into the lock.
 * @param headingAtCapture the phone's heading when that photo was taken
 * @param hfov the camera's left-to-right field of view for that photo
 */
export function observe(lock: Lock, result: LookResult, headingAtCapture: number, now: number, hfov: number): Lock {
  const bearing = bearingOf(lock);
  if (result.found && result.box) {
    const cx = result.box.x + result.box.w / 2;
    const seen = headingAtCapture + (cx - 0.5) * hfov;
    const agrees = bearing === null || Math.abs(wrap(seen - bearing)) < DISAGREE_DEG;
    const kept = agrees ? lock.sightings.filter((s) => now - s.at < KEEP_MS).slice(-(KEEP - 1)) : [];
    const near = result.near ?? 'far';
    return {
      sightings: [...kept, { bearing: seen, at: now, near, label: result.label }],
      missesInView: 0,
      reachRun: near === 'reach' ? lock.reachRun + 1 : 0,
    };
  }
  if (bearing === null) return lock;
  // Not found. That only counts against the lock if this photo was pointing at where the thing should be.
  const offAxis = Math.abs(wrap(bearing - headingAtCapture));
  if (offAxis > hfov / 2 - EDGE_MARGIN_DEG) return lock;
  const missesInView = lock.missesInView + 1;
  return missesInView >= MISSES_TO_DROP ? emptyLock() : { ...lock, missesInView };
}

/** How far from the middle of the picture a thing at this angle is drawn, for steering's zones (steer.ts ZONES):
 * within 8 degrees is "ahead", within 22 is "a little left/right", beyond is "left/right". */
export function offsetFor(angle: number): number {
  const a = Math.abs(angle);
  const off = a <= 8 ? (0.07 * a) / 8 : a <= 22 ? 0.07 + (0.13 * (a - 8)) / 14 : Math.min(0.45, 0.2 + (a - 22) / 300);
  return angle < 0 ? -off : off;
}

/** The angle from where the phone points now to the locked thing, or null with no usable lock. */
export function angleTo(lock: Lock, headingNow: number, now: number): number | null {
  const bearing = bearingOf(lock);
  if (bearing === null) return null;
  if (now - lock.sightings[lock.sightings.length - 1].at > STALE_MS) return null;
  return wrap(bearing - headingNow);
}

/**
 * A stand-in look result made from the lock: where the thing is relative to where the phone points right now.
 * Steering (steer.ts) treats it like any look, so the same rules, words and vibrations apply, just without the wait.
 * @param obstacle what the last real looks agreed is in the way, if anything
 */
export function trackedLook(lock: Lock, headingNow: number, now: number, obstacle: LookResult['obstacle'] = null): LookResult | null {
  const angle = angleTo(lock, headingNow, now);
  if (angle === null) return null;
  const newest = lock.sightings[lock.sightings.length - 1];
  // One "within reach" answer isn't enough to say "reach out": wait for a second one.
  const near: Nearness = newest.near === 'reach' && lock.reachRun < 2 ? 'near' : newest.near;
  const w = 0.14;
  const cx = 0.5 + offsetFor(angle);
  return {
    found: true,
    box: { x: Math.min(1 - w, Math.max(0, cx - w / 2)), y: 0.4, w, h: 0.2 },
    near,
    confidence: 1,
    label: newest.label,
    model: 'motion lock',
    ms: 0,
    obstacle,
  };
}
