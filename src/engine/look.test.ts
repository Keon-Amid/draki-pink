import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseLook } from './look.ts';

const center = (r: ReturnType<typeof parseLook>) => (r.box ? r.box.x + r.box.w / 2 : null);

test('a clean answer passes through', () => {
  const r = parseLook(
    '{"found":true,"side":"left","box":{"x":0.05,"y":0.4,"w":0.2,"h":0.3},"near":"mid","confidence":0.8,"label":"door"}',
    'm',
    900,
  );
  assert.equal(r.found, true);
  assert.equal(r.near, 'mid');
  assert.ok(Math.abs(center(r)! - 0.15) < 1e-9);
  assert.equal(r.ms, 900);
});

test('side wins when the box disagrees, and a missing box comes from the side', () => {
  const r = parseLook('{"found":true,"side":"right","box":{"x":0,"y":0,"w":0.2,"h":0.2},"near":"near"}', 'm', 1);
  assert.ok(center(r)! > 2 / 3);
  const s = parseLook('```json\n{"found":true,"side":"center","near":"reach","confidence":0.9}\n```', 'm', 1);
  assert.equal(s.found, true);
  assert.ok(Math.abs(center(s)! - 0.5) < 1e-9);
});

test('not found, junk and out-of-range values are safe', () => {
  assert.equal(parseLook('{"found":false,"label":"a wall"}', 'm', 1).found, false);
  assert.equal(parseLook('sorry, I cannot help', 'm', 1).found, false);
  const r = parseLook('{"found":true,"box":{"x":1.5,"y":-2,"w":3,"h":0.2},"near":"close","confidence":7}', 'm', 1);
  assert.equal(r.near, 'mid');
  assert.equal(r.confidence, 1);
  assert.ok(r.box!.x <= 1 && r.box!.x + r.box!.w <= 1 && r.box!.y >= 0);
});
