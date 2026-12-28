import test from 'node:test';
import assert from 'node:assert/strict';
import { zoomRange } from '../src/booth.js';
test('uses camera zoom when offered, including wide lenses below 1x', () => {
  const r = zoomRange({ zoom: { min: 0.5, max: 10, step: 0.1 } });
  assert.equal(r.hardware, true); assert.equal(r.min, 0.5); assert.equal(r.max, 3);
});
test('falls back to enlarging the picture', () => { assert.equal(zoomRange({}).hardware, false); assert.equal(zoomRange(null).max, 3); });
