// Decides which cards are present and which reactions run. No graphics code, so it can be tested alone.
import { NEAR, FAR, GRACE_MS, VITAMINS, COMBO, IDLE } from './config.js';

// Depth is the least certain part of a camera reading, and gets worse with distance (z).
// Ignore small depth differences so far-off cards that touch still count as touching.
const dist = (a, b) => {
  const depth = (Math.abs(a.z) + Math.abs(b.z)) / 2;
  return Math.hypot(a.x - b.x, a.y - b.y, Math.max(0, Math.abs(a.z - b.z) - depth * 0.06));
};

export class CardLogic {
  constructor() { this.cards = {}; this.near = {}; }

  see(id, position, now) { this.cards[id] = { position, lastSeen: now, tracked: true }; }

  lose(id, now) {
    const card = this.cards[id];
    if (card && card.tracked) { card.tracked = false; card.lastSeen = now; }
  }

  present(id, now) {
    const card = this.cards[id];
    return !!card && (card.tracked || now - card.lastSeen < GRACE_MS);
  }

  update(now) {
    const mito = this.present('mito', now);
    const present = {}, active = {};
    for (const id of Object.keys(VITAMINS)) {
      present[id] = this.present(id, now);
      if (mito && present[id]) {
        const d = dist(this.cards.mito.position, this.cards[id].position);
        this.near[id] = d < (this.near[id] ? FAR : NEAR);
      } else this.near[id] = false;
      active[id] = this.near[id];
    }
    return { mito, present, active, combo: active.nad && active.coq10 };
  }
}

export function caption(state, lastActive) {
  const on = Object.keys(state.active).filter((id) => state.active[id]);
  if (!state.mito) {
    return Object.values(state.present).some(Boolean)
      ? { title: 'Now add the mitochondrion', lines: ['Lay it code side up'] }
      : { title: 'Find the mitochondrion card', lines: ['Point the camera at the big square code', 'It is on the matte side of the card'] };
  }
  if (state.combo && lastActive !== 'carnitine') return COMBO;
  if (on.length) return VITAMINS[on.includes(lastActive) ? lastActive : on[0]];
  const waiting = Object.keys(state.present).find((id) => state.present[id]);
  if (waiting) return { title: `Move ${VITAMINS[waiting].name} closer`, lines: ['Slide the two cards together'] };
  return { ...IDLE, lines: [...IDLE.lines, 'Slide a nutrient card next to it'] };
}
