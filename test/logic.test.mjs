// Run with: node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import { CardLogic, normalizePose, caption } from '../src/logic.js';
const at = (x) => ({ x, y: 0, z: 0 });

test('a vitamin reacts only when close, and does not flicker at the edge', () => {
  const l = new CardLogic(); l.see('mito', at(0), 0); l.see('nad', at(1.6), 0);
  assert.equal(l.update(0).active.nad, false);
  l.see('nad', at(1), 1); assert.equal(l.update(1).active.nad, true);
  l.see('nad', at(1.6), 2); assert.equal(l.update(2).active.nad, true);
  l.see('nad', at(2), 3); assert.equal(l.update(3).active.nad, false);
});
test('a briefly covered card keeps reacting, then drops out', () => {
  const l = new CardLogic(); l.see('mito', at(0), 0); l.see('coq10', at(1), 0); l.update(0);
  l.lose('coq10', 1000);
  assert.equal(l.update(1500).active.coq10, true);
  assert.equal(l.update(2500).active.coq10, false);
});
test('nothing reacts without the mitochondrion', () => {
  const l = new CardLogic(); l.see('nad', at(0), 0);
  assert.equal(l.update(0).active.nad, false);
  assert.match(caption(l.update(0)).title, /mitochondrion/);
});
test('NAD+ and CoQ10 together make the combo', () => {
  const l = new CardLogic(); l.see('mito', at(0), 0); l.see('nad', at(-1), 0); l.see('coq10', at(1), 0);
  assert.match(caption(l.update(0), 'coq10').title, /Combo/);
});
test('cards reported at different scales land in the same units', () => {
  const cam = at(0);
  assert.deepEqual(normalizePose({ x: 2, y: 4, z: -8 }, 2, cam), normalizePose({ x: 1, y: 2, z: -4 }, 1, cam));
});
