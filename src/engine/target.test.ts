import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseTarget } from './target.ts';

test('find requests give the thing', () => {
  assert.equal(parseTarget('Find my water bottle.'), 'water bottle');
  assert.equal(parseTarget('Can you help me find the door?'), 'door');
  assert.equal(parseTarget("Where's my phone"), 'phone');
  assert.equal(parseTarget('Take me to the exit please'), 'exit');
  assert.equal(parseTarget('Hey Guide, look for a chair'), 'chair');
  assert.equal(parseTarget('Where are my keys'), 'keys');
  assert.equal(parseTarget('Where did I leave my keys?'), 'keys');
  assert.equal(parseTarget('where did I put the water bottle'), 'water bottle');
});

test('a short answer is the target itself', () => {
  assert.equal(parseTarget('Water bottle'), 'water bottle');
  assert.equal(parseTarget('the red mug'), 'red mug');
});

test('stop and chatter give no target', () => {
  assert.equal(parseTarget('Stop'), '');
  assert.equal(parseTarget('never mind'), '');
  assert.equal(parseTarget(''), '');
  assert.equal(parseTarget('I was just thinking about what to have for dinner tonight'), '');
});
