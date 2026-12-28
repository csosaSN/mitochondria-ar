// Reads the square codes on the backs of the cards, anywhere in the camera view.
// This runs alongside 8th Wall, which tracks the artwork on the fronts.
export const CODE_IDS = { 1: 'mito', 2: 'nad', 3: 'coq10', 4: 'carnitine' };
// Where the code sits on the back of a card, in card heights from the card's center. Must match the printed art.
export const CODE = { size: 0.6, x: 0, y: 0.075 };
const LONGEST_SIDE = 960, EVERY_MS = 90;

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => Math.hypot(...a);

function solve(A, b) { // Gaussian elimination
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    if (Math.abs(M[c][c]) < 1e-12) return null;
    for (let r = 0; r < n; r++) if (r !== c) {
      const f = M[r][c] / M[c][c];
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  return M.map((r, i) => r[n] / r[i]);
}

// Card pose in camera space (x right, y up, looking along -z), in card heights.
// rays: where each corner appears, as [x/-z, y/-z], ordered top left, top right, bottom right, bottom left.
export function cardPose(rays) {
  const h = CODE.size / 2, P = [[-h, h], [h, h], [h, -h], [-h, -h]].map(([x, y]) => [x + CODE.x, y + CODE.y]);
  const A = [], b = [];
  P.forEach(([X, Y], i) => {
    const [u, v] = rays[i];
    A.push([X, Y, 1, 0, 0, 0, -u * X, -u * Y]); b.push(u);
    A.push([0, 0, 0, X, Y, 1, -v * X, -v * Y]); b.push(v);
  });
  const H = solve(A, b);
  if (!H) return null;
  let a = [H[0], H[3], -H[6]], c = [H[1], H[4], -H[7]];
  const k = 2 / (norm(a) + norm(c)), position = [H[2] * k, H[5] * k, -k];
  a = a.map((v) => v / norm(a)); c = c.map((v) => v / norm(c));
  const z0 = cross(a, c), z = z0.map((v) => v / norm(z0));
  const y0 = cross(z, a), y = y0.map((v) => v / norm(y0));
  return { position, x: cross(y, z), y, z };
}

export class CodeReader {
  constructor() {
    this.detector = new window.AR.Detector({ dictionaryName: 'ARUCO_MIP_25h7', maxHammingDistance: 1 });
    this.canvas = document.createElement('canvas');
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
    this.last = 0; this.streak = {};
  }

  // Returns null when it is not time to look yet, otherwise the cards found: { id: pose }.
  read(video, view, proj, now) {
    const vw = video.videoWidth, vh = video.videoHeight;
    if (!vw || now - this.last < EVERY_MS) return null;
    this.last = now;
    const s = Math.min(1, LONGEST_SIDE / Math.max(vw, vh)), w = Math.round(vw * s), h = Math.round(vh * s);
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    this.ctx.drawImage(video, 0, 0, w, h);
    const markers = this.detector.detect(this.ctx.getImageData(0, 0, w, h));
    // The video fills the screen and is cropped evenly on the longer side.
    const fill = Math.max(view.width / w, view.height / h), found = {};
    for (const m of markers) {
      const id = CODE_IDS[m.id];
      if (!id || m.hammingDistance > 1) continue;
      const rays = m.corners.map(({ x, y }) => [
        (((x - w / 2) * fill) / (view.width / 2) + proj[8]) / proj[0],
        ((-(y - h / 2) * fill) / (view.height / 2) + proj[9]) / proj[5],
      ]);
      const pose = cardPose(rays);
      if (pose) found[id] = pose;
    }
    // Two looks in a row before believing a code, so a stray pattern can't trigger a reaction.
    const sure = {};
    for (const id of Object.values(CODE_IDS)) {
      this.streak[id] = found[id] ? (this.streak[id] || 0) + 1 : 0;
      if (this.streak[id] >= 2) sure[id] = found[id];
    }
    return sure;
  }
}
