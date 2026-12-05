import assert from 'node:assert/strict';
import { test } from 'node:test';

import { HFOV_43, MISSES_TO_DROP, STALE_MS, angleTo, bearingOf, emptyLock, observe, offsetFor, trackedLook, wrap } from './lock.ts';
import { steer } from './steer.ts';
import type { LookResult } from './types.ts';

const seen = (cx: number, near: LookResult['near'] = 'mid'): LookResult => ({
  found: true, box: { x: cx - 0.05, y: 0.4, w: 0.1, h: 0.2 }, near, confidence: 0.9, label: 'blue bottle', model: 'm', ms: 1800,
});
const miss: LookResult = { found: false, box: null, near: null, confidence: 0.9, label: 'a desk', model: 'm', ms: 1800 };

test('wrap keeps angles in -180..180', () => {
  assert.equal(wrap(190), -170);
  assert.equal(wrap(-190), 170);
  assert.equal(wrap(45), 45);
});

test('a sighting in the middle of the picture locks straight ahead of where the phone pointed then', () => {
  const lock = observe(emptyLock(), seen(0.5), 100, 1000, HFOV_43);
  assert.equal(bearingOf(lock), 100);
  // the phone has since turned 30 degrees to the right: the thing is now 30 degrees to the left
  assert.equal(angleTo(lock, 130, 2000), -30);
});

test('a sighting at the right edge of the picture is half the field of view to the right', () => {
  const lock = observe(emptyLock(), seen(1.0), 0, 1000, HFOV_43);
  assert.equal(bearingOf(lock), HFOV_43 / 2);
});

test('the answer arrives late: the lock uses the heading when the photo was taken, not now', () => {
  // photo taken at heading 10 with the bottle dead center; by the time the answer is back the phone is at 70
  const lock = observe(emptyLock(), seen(0.5), 10, 3000, HFOV_43);
  assert.equal(angleTo(lock, 70, 3000), -60); // it's 60 degrees back to the left, not "straight ahead"
});

test('tracked looks steer left, then ahead as the phone turns back', () => {
  const lock = observe(emptyLock(), seen(0.5), 10, 3000, HFOV_43);
  const far = steer([trackedLook(lock, 70, 3100)!], null);
  assert.equal(far.direction, 'left');
  const on = steer([trackedLook(lock, 12, 3300)!], far);
  assert.equal(on.direction, 'ahead');
});

test('offsets match the steering zones', () => {
  assert.ok(Math.abs(offsetFor(8)) <= 0.07 + 1e-9);
  assert.ok(offsetFor(15) > 0.07 && offsetFor(15) < 0.2);
  assert.ok(offsetFor(40) > 0.2);
  assert.equal(offsetFor(-40), -offsetFor(40));
});

test('later sightings refine the lock; a far-off one replaces it', () => {
  let lock = observe(emptyLock(), seen(0.5), 100, 1000, HFOV_43);
  lock = observe(lock, seen(0.5), 104, 2000, HFOV_43);
  const b = bearingOf(lock)!;
  assert.ok(b > 100 && b < 104);
  lock = observe(lock, seen(0.5), 200, 3000, HFOV_43); // the thing moved, or the first lock was wrong
  assert.equal(bearingOf(lock), 200);
});

test('misses only count when the photo pointed at the lock, and enough of them drop it', () => {
  let lock = observe(emptyLock(), seen(0.5), 100, 1000, HFOV_43);
  lock = observe(lock, miss, 190, 2000, HFOV_43); // looking away: a miss is expected
  assert.equal(lock.missesInView, 0);
  for (let i = 0; i < MISSES_TO_DROP; i++) lock = observe(lock, miss, 101, 3000 + i, HFOV_43);
  assert.equal(bearingOf(lock), null);
});

test('one "within reach" answer is held at "near" until a second agrees; an old lock stops steering', () => {
  let lock = observe(emptyLock(), seen(0.5, 'reach'), 0, 1000, HFOV_43);
  assert.equal(trackedLook(lock, 0, 1100)!.near, 'near');
  lock = observe(lock, seen(0.5, 'reach'), 0, 2000, HFOV_43);
  assert.equal(trackedLook(lock, 0, 2100)!.near, 'reach');
  assert.equal(trackedLook(lock, 0, 2000 + STALE_MS + 1), null);
});
