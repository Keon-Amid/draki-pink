import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ago, memoryUrl } from './memory.ts';

test('memoryUrl keeps a Boat token and adds the path and query', () => {
  assert.equal(
    memoryUrl('/where', { device: 'demo', q: 'my keys' }, 'https://abc-8000.on.boat.dev/?_token=t0k'),
    'https://abc-8000.on.boat.dev/where?_token=t0k&device=demo&q=my%20keys',
  );
  assert.equal(memoryUrl('/seen', {}, 'https://abc-8000.on.boat.dev'), 'https://abc-8000.on.boat.dev/seen');
});

test('ago reads like a person would say it', () => {
  assert.equal(ago(20), 'just now');
  assert.equal(ago(60), '1 minute ago');
  assert.equal(ago(250), '4 minutes ago');
  assert.equal(ago(7200), '2 hours ago');
  assert.equal(ago(90000), 'yesterday');
});
