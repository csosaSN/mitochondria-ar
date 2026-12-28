// Run with: node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import { CardLogic, caption } from '../src/logic.js';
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
  assert.match(caption(l.update(0), 'coq10').title, /relay/);
});
test('depth noise does not separate far-off cards that touch', () => {
  const l = new CardLogic(); l.see('mito', { x: 0, y: 0, z: -13 }, 0); l.see('nad', { x: 0.95, y: 0, z: -13.7 }, 0);
  assert.equal(l.update(0).active.nad, true);
  l.see('nad', { x: 2, y: 0, z: -13 }, 1); assert.equal(l.update(1).active.nad, false);
});
