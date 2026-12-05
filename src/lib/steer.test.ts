import assert from 'node:assert/strict';
import { test } from 'node:test';

import { directionFor, steer, type Cue } from './steer.ts';
import type { LookResult, Nearness } from './types.ts';

const miss: LookResult = { found: false, box: null, near: null, confidence: 0, label: '', model: 'test', ms: 0 };

/** A found look whose box is centered at cx. */
function seen(cx: number, near: Nearness = 'far'): LookResult {
  return { found: true, box: { x: cx - 0.05, y: 0.4, w: 0.1, h: 0.2 }, near, confidence: 0.9, label: 'bottle', model: 'test', ms: 0 };
}

/** Feed looks one by one, like the loop does, and return every cue. */
function run(looks: LookResult[]): Cue[] {
  const cues: Cue[] = [];
  let prev: Cue | null = null;
  for (let i = 0; i < looks.length; i++) {
    prev = steer(looks.slice(0, i + 1), prev);
    cues.push(prev);
  }
  return cues;
}

test('search at the start, before anything is seen', () => {
  const empty = steer([], null);
  assert.equal(empty.state, 'search');
  assert.equal(empty.haptic, 'search');
  assert.equal(empty.say, "I don't see it yet. Turn slowly");
  const cues = run([miss, miss]);
  assert.equal(cues[1].state, 'search');
});

test('one miss after a sighting: hold still and keep the direction', () => {
  const cues = run([seen(0.1), seen(0.1), miss]);
  assert.equal(cues[1].direction, 'left');
  assert.equal(cues[2].state, 'hold');
  assert.equal(cues[2].direction, 'left');
  assert.equal(cues[2].haptic, 'hold');
});

test('two misses in a row: back to search', () => {
  const cues = run([seen(0.1), seen(0.1), miss, miss]);
  assert.equal(cues[3].state, 'search');
  assert.equal(cues[3].direction, null);
});

test('direction zones: left, ahead, right', () => {
  assert.equal(run([seen(0.1)])[0].direction, 'left');
  assert.equal(run([seen(0.1)])[0].haptic, 'left');
  assert.equal(run([seen(0.5)])[0].direction, 'ahead');
  assert.equal(run([seen(0.5)])[0].haptic, 'ahead');
  assert.equal(run([seen(0.9)])[0].direction, 'right');
  assert.equal(run([seen(0.9)])[0].haptic, 'right');
  assert.equal(run([seen(0.38)])[0].direction, 'slight_left');
  assert.equal(run([seen(0.63)])[0].direction, 'slight_right');
});

test('hysteresis: a center just past the edge keeps the previous direction', () => {
  assert.equal(directionFor(0.44, 'slight_left'), 'slight_left');
  assert.equal(directionFor(0.5, 'slight_left'), 'ahead');
  assert.equal(directionFor(0.29, 'slight_left'), 'slight_left');
  assert.equal(directionFor(0.2, 'slight_left'), 'left');
  // Through steer: two looks at 0.44 after slight_left stay slight_left.
  const cues = run([seen(0.38), seen(0.44), seen(0.44)]);
  assert.equal(cues[0].direction, 'slight_left');
  assert.equal(cues[2].direction, 'slight_left');
});

test('arrived only after three reach readings in a row, roughly ahead', () => {
  const cues = run([seen(0.5, 'near'), seen(0.5, 'reach'), seen(0.5, 'reach'), seen(0.5, 'reach')]);
  assert.equal(cues[1].state, 'guide');
  assert.equal(cues[2].state, 'guide');
  assert.equal(cues[3].state, 'arrived');
  assert.equal(cues[3].haptic, 'arrived');
  assert.equal(cues[3].say, "You're there. Reach out now");

  const offToSide = run([seen(0.1, 'reach'), seen(0.1, 'reach'), seen(0.1, 'reach')]);
  assert.equal(offToSide[2].state, 'guide');
  assert.equal(offToSide[2].direction, 'left');

  const broken = run([seen(0.5, 'reach'), miss, seen(0.5, 'reach')]);
  assert.notEqual(broken[2].state, 'arrived');
});

test('say is null when the words did not change', () => {
  const cues = run([seen(0.1), seen(0.1), seen(0.1)]);
  assert.equal(cues[0].say, "It's on your left. Turn left");
  assert.equal(cues[1].say, null);
  assert.equal(cues[2].say, null);
  assert.equal(cues[2].words, "It's on your left. Turn left");
});

test('something in the way: warn only after two looks agree, never over arrival', () => {
  const chair = { what: 'chair', side: 'center' as const };
  const cues = run([seen(0.5), { ...seen(0.5), obstacle: chair }, { ...seen(0.5), obstacle: chair }, seen(0.5)]);
  assert.equal(cues[1].obstacle, null);
  assert.equal(cues[2].words, 'Careful, chair right in front of you. Go slowly');
  assert.equal(cues[2].haptic, 'careful');
  assert.equal(cues[3].obstacle, null);
  const box = { what: 'box', side: 'left' as const };
  assert.equal(run([{ ...miss, obstacle: box }, { ...miss, obstacle: box }])[1].words, 'Careful, box on your left');
  const reach = run([1, 2, 3].map(() => ({ ...seen(0.5, 'reach'), obstacle: chair })));
  assert.equal(reach[2].state, 'arrived');
  assert.equal(reach[2].obstacle, null);
});
