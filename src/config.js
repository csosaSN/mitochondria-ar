// The panel shows each title with its short lines scrolling slowly underneath.
// Everything you are likely to change lives here: wording, colors and distances.
export const ENGINE_URL = 'https://cdn.jsdelivr.net/npm/@8thwall/engine-binary@1.0.0/dist/xr.js';

// Distances are in card heights, so they hold at any print size,
// as long as all cards are printed at the same size.
export const NEAR = 1.45;      // closer than this: the reaction starts
export const FAR = 1.8;        // farther than this: it stops (the gap prevents flicker)
export const GRACE_MS = 900;   // a card can be covered this long before it counts as gone

// slot: where each molecule docks by default. It moves to the side its card is on.
export const VITAMINS = {
  nad: {
    name: 'NAD+', color: '#19c3d6', slot: [-0.52, 0.2, 0.34],
    title: 'NAD+ brings electrons',
    lines: ['Carries electrons to the mitochondria', 'Drops them off at the inner membrane', 'There they are used in making ATP'],
  },
  coq10: {
    name: 'CoQ10', color: '#ff9a3c', slot: [0.52, 0.2, 0.34],
    title: 'CoQ10 passes electrons on',
    lines: ['Works inside the inner membrane', 'Moves electrons from step to step', 'Part of how mitochondria make ATP'],
  },
  carnitine: {
    name: 'L-Carnitine', color: '#a6d84a', slot: [0, -0.68, 0.34],
    title: 'L-Carnitine brings in fuel',
    lines: ['Helps carry fatty acids inside', 'The mitochondria break them down', 'That releases energy to make ATP'],
  },
};
export const COMBO = {
  title: 'NAD+ and CoQ10 relay',
  lines: ['NAD+ drops electrons off', 'CoQ10 passes them along', 'Two steps of the same chain'],
};
export const IDLE = {
  title: 'Mitochondria',
  lines: ['Turn food and oxygen into ATP', 'ATP is the energy your cells spend'],
};
