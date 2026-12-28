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
    title: 'NAD+ delivers electrons',
    text: 'It carries electrons from food to the inner membrane, where they are used in making ATP.',
  },
  coq10: {
    name: 'CoQ10', color: '#ff9a3c', slot: [0.52, 0.2, 0.34],
    title: 'CoQ10 passes them along',
    text: 'It shuttles electrons between protein complexes inside the inner membrane.',
  },
  carnitine: {
    name: 'L-Carnitine', color: '#a6d84a', slot: [0, -0.68, 0.34],
    title: 'L-Carnitine moves fuel in',
    text: 'It helps carry long-chain fatty acids into the mitochondrion, where they are broken down for energy.',
  },
};
export const COMBO = {
  title: 'Combo: the electron relay',
  text: 'NAD+ drops electrons off and CoQ10 passes them on. They are two steps of the same chain.',
};
export const IDLE = {
  title: 'This is a mitochondrion',
  text: 'It turns food and oxygen into ATP, the molecule your cells spend as energy.',
};
