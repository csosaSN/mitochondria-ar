import test from 'node:test';
import assert from 'node:assert/strict';
import { cardPose, CODE } from '../src/codes.js';
test('recovers a tilted card position from its code corners', () => {
  const t = 0.5, h = CODE.size / 2, pos = [0.4, -0.3, -5];
  const rays = [[-h, h], [h, h], [h, -h], [-h, -h]].map(([x, y]) => {
    const X = x + CODE.x, Y = y + CODE.y, z = pos[2] - Y * Math.sin(t); // top edge leans away
    return [(pos[0] + X) / -z, (pos[1] + Y * Math.cos(t)) / -z];
  });
  const p = cardPose(rays);
  p.position.forEach((v, i) => assert.ok(Math.abs(v - pos[i]) < 1e-6));
  assert.ok(Math.abs(p.z[2] - Math.cos(t)) < 1e-6 && Math.abs(p.z[1] - Math.sin(t)) < 1e-6);
});
