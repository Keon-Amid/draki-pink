import { test } from 'node:test';
import assert from 'node:assert/strict';
import { metersFrom, nearnessFor, parseLook } from './look.ts';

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

test('distance from object size: a 2 m door filling 40% of the frame is ~4 m away', () => {
  const m = metersFrom(2.0, { x: 0.4, y: 0.3, w: 0.2, h: 0.4 })!;
  assert.ok(m > 3.5 && m < 4.5, String(m));
  assert.equal(nearnessFor(m), 'far');
  // a 25 cm bottle filling 35% of the frame (~0.56 m) is within reach
  assert.equal(nearnessFor(metersFrom(0.25, { x: 0.4, y: 0.3, w: 0.1, h: 0.35 })!), 'reach');
  // cut off at the bottom edge: unknown, keep the model's guess
  assert.equal(metersFrom(2.0, { x: 0.4, y: 0.5, w: 0.2, h: 0.5 }), null);
  const r = parseLook('{"found":true,"side":"center","box":{"x":0.45,"y":0.4,"w":0.1,"h":0.05},"near":"reach","size_m":0.25}', 'm', 1);
  assert.equal(r.near, 'far');
});

test('a doubtful sighting counts as not seen', () => {
  const r = parseLook('{"found":true,"side":"left","box":{"x":0.1,"y":0.4,"w":0.1,"h":0.2},"near":"mid","confidence":0.3}', 'm', 1);
  assert.equal(r.found, false);
  assert.equal(parseLook('{"found":true,"side":"left","near":"mid","confidence":0.6}', 'm', 1).found, true);
});

test('an obstacle is read even when the target is not found; junk obstacles are dropped', () => {
  const r = parseLook('{"found": false, "obstacle": {"what": "chair", "side": "center"}}', 'm', 1);
  assert.deepEqual(r.obstacle, { what: 'chair', side: 'center' });
  // Only straight ahead counts, and nothing once the target is close.
  assert.equal(parseLook('{"found": false, "obstacle": {"what": "chair", "side": "left"}}', 'm', 1).obstacle, null);
  const close = '{"found": true, "side": "center", "box": {"x": 0.4, "y": 0.4, "w": 0.2, "h": 0.2}, "near": "reach", "confidence": 0.9, "obstacle": {"what": "table", "side": "center"}}';
  assert.equal(parseLook(close, 'm', 1).obstacle, null);
  assert.equal(parseLook('{"found": false, "obstacle": {"what": "", "side": "left"}}', 'm', 1).obstacle, null);
  assert.equal(parseLook('{"found": false, "obstacle": "yes"}', 'm', 1).obstacle, null);
  assert.equal(parseLook('{"found": false, "obstacle": {"what": "bag", "side": "up"}}', 'm', 1).obstacle?.side, 'center');
});

test('"center" steers straight ahead even when the rough box is a little off', () => {
  const r = parseLook('{"found": true, "side": "center", "box": {"x": 0.5, "y": 0.4, "w": 0.1, "h": 0.2}, "near": "far", "confidence": 0.9}', 'm', 1);
  assert.ok(r.box && Math.abs(r.box.x + r.box.w / 2 - 0.5) < 1e-9);
});
