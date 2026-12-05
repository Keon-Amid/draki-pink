import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Cue } from './steer.ts';
import { MIN_GAP_MS, REPEAT_MS, shouldSay, type Spoken } from './talk.ts';

const cue = (state: Cue['state'], direction: Cue['direction'] = null, near: Cue['near'] = null): Cue => ({
  state,
  direction,
  near,
  say: null,
  haptic: 'ahead',
  obstacle: null,
  words: 'x',
});
const spoken = (c: Cue, at: number): Spoken => ({ state: c.state, direction: c.direction, near: c.near, at });

test('first sighting speaks; the same cue a second later does not', () => {
  const a = cue('guide', 'ahead', 'far');
  assert.equal(shouldSay(a, null, spoken(cue('search'), 0), 2000), true);
  assert.equal(shouldSay(a, a, spoken(a, 2000), 3000), false);
  assert.equal(shouldSay(a, a, spoken(a, 2000), 4500), false);
});

test('the same cue repeats only after a long quiet', () => {
  const a = cue('guide', 'ahead', 'far');
  assert.equal(shouldSay(a, a, spoken(a, 0), 7000), true);
});

test('a new direction must show up twice before it is spoken', () => {
  const ahead = cue('guide', 'ahead', 'far');
  const left = cue('guide', 'left', 'far');
  assert.equal(shouldSay(left, ahead, spoken(ahead, 0), 3000), false);
  assert.equal(shouldSay(left, left, spoken(ahead, 0), 3500), true);
});

test('one missed frame is never spoken; arrival always is, once', () => {
  const a = cue('guide', 'ahead', 'mid');
  assert.equal(shouldSay(cue('hold', 'ahead'), a, spoken(a, 0), 9000), false);
  const arrived = cue('arrived', 'ahead', 'reach');
  assert.equal(shouldSay(arrived, a, spoken(a, 0), 100), true);
  assert.equal(shouldSay(arrived, arrived, spoken(arrived, 100), 5000), false);
});

test('getting closer is said, but not right after other speech', () => {
  const far = cue('guide', 'ahead', 'far');
  const near = cue('guide', 'ahead', 'near');
  assert.equal(shouldSay(near, far, spoken(far, 0), 2000), false);
  assert.equal(shouldSay(near, far, spoken(far, 0), 3200), true);
  assert.equal(shouldSay(far, near, spoken(near, 0), 3200), false);
});

test('something in the way is said at once, not repeated soon, and clearing it speaks the next step', () => {
  const careful: Cue = { ...cue('guide', 'ahead', 'mid'), obstacle: { what: 'chair', side: 'center' }, haptic: 'careful' };
  const before = spoken(cue('guide', 'ahead', 'mid'), 0);
  assert.equal(shouldSay(careful, null, before, 500), true);
  const warned: Spoken = { ...spoken(careful, 500), obstacle: true };
  assert.equal(shouldSay(careful, careful, warned, 500 + REPEAT_MS - 1), false);
  assert.equal(shouldSay(careful, careful, warned, 500 + REPEAT_MS), true);
  const clear = cue('guide', 'ahead', 'mid');
  assert.equal(shouldSay(clear, careful, warned, 500 + MIN_GAP_MS - 1), false);
  assert.equal(shouldSay(clear, careful, warned, 500 + MIN_GAP_MS), true);
});
