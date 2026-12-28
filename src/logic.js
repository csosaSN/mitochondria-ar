// Decides which cards are present and which reactions run. No graphics code, so it can be tested alone.
import { NEAR, FAR, GRACE_MS, VITAMINS, COMBO, IDLE } from './config.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

// 8th Wall gives each image its own scale. Dividing the camera-to-card offset by that
// scale puts every card in one shared unit (1 = one card height), so distances compare.
export function normalizePose(position, scale, camera) {
  return {
    x: camera.x + (position.x - camera.x) / scale,
    y: camera.y + (position.y - camera.y) / scale,
    z: camera.z + (position.z - camera.z) / scale,
  };
}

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
      ? { title: 'Now add the mitochondrion', text: 'Bring the blue mitochondrion card into view.' }
      : { title: 'Find the mitochondrion card', text: 'Point your camera at the blue card and move in close.' };
  }
  if (state.combo && lastActive !== 'carnitine') return COMBO;
  if (on.length) return VITAMINS[on.includes(lastActive) ? lastActive : on[0]];
  const waiting = Object.keys(state.present).find((id) => state.present[id]);
  if (waiting) return { title: `Move ${VITAMINS[waiting].name} closer`, text: 'Slide the two cards together to see what happens.' };
  return { ...IDLE, text: IDLE.text + ' Slide a nutrient card next to it.' };
}
