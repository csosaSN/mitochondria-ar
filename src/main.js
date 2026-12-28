import { Stage, THREE } from './stage.js';
import { CardLogic, normalizePose, caption } from './logic.js';
import { hookCamera, initBooth, shouldAutoStart } from './booth.js';
import { CodeReader } from './codes.js';
import { ENGINE_URL, IDLE, VITAMINS } from './config.js';

const $ = (id) => document.getElementById(id);
const IDS = Object.keys(VITAMINS);
const CARDS = ['mito', ...IDS];
const logic = new CardLogic();
const poses = {};
let hooked = false, stage, lastActive = null, before = {}, shown = '', mode = null;

// Lines scroll up and loop. The list is repeated so the loop has no visible jump.
function showCaption({ title, lines }) {
  $('title').textContent = title;
  const list = $('lines'), moving = lines.length > 1;
  const copies = moving ? 2 : 1;
  list.replaceChildren(...Array.from({ length: copies }, (_, n) => lines.map((line) => {
    const li = document.createElement('li'); li.textContent = line;
    if (n) li.setAttribute('aria-hidden', 'true');
    return li;
  })).flat());
  list.style.animation = 'none'; void list.offsetHeight; // restart from the first line
  list.style.animation = moving ? `scroll-up ${lines.length * 3.2}s linear 1.2s infinite` : 'none';
}

function tick(dt) {
  const state = logic.update(performance.now());
  for (const id of IDS) if (state.active[id] && !before[id]) lastActive = id;
  before = { ...state.active };
  stage.update(dt, poses, state);

  let c = caption(state, lastActive);
  if (mode === 'demo' && !IDS.some((id) => state.active[id])) c = { ...IDLE, lines: [...IDLE.lines, 'Tap a nutrient to bring it closer'] };
  if (c.title !== shown) {
    shown = c.title; showCaption(c);
  }
  for (const id of IDS) {
    const b = $('chip-' + id);
    b.classList.toggle('seen', state.present[id]);
    b.classList.toggle('on', state.active[id]);
    if (mode === 'demo') b.setAttribute('aria-pressed', String(state.active[id]));
  }
}

function enter(next) {
  mode = next; scrollTo(0, 0); document.body.dataset.mode = next;
  $('chips').replaceChildren(...IDS.map((id) => {
    const b = document.createElement(next === 'demo' ? 'button' : 'span');
    b.id = 'chip-' + id; b.className = 'chip'; b.textContent = VITAMINS[id].name;
    b.style.setProperty('--c', VITAMINS[id].color);
    if (next === 'demo') b.onclick = () => demo.toggle(id);
    return b;
  }));
}

function fail(message) {
  $('camera').style.display = '';
  document.body.dataset.mode = 'start';
  $('error').textContent = message; $('error').hidden = false; $('error').scrollIntoView({ block: 'center' });
  $('start').disabled = false; $('start').textContent = 'Start camera';
}

/* ---------- Camera mode (8th Wall) ---------- */
function loadEngine() {
  if (window.XR8) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), 45000);
    window.addEventListener('xrloaded', () => { clearTimeout(timer); resolve(); }, { once: true });
    const s = document.createElement('script');
    s.src = ENGINE_URL; s.async = true; s.crossOrigin = 'anonymous';
    s.setAttribute('data-preload-chunks', 'slam');
    s.onerror = () => { clearTimeout(timer); s.remove(); reject(new Error('network')); };
    document.head.append(s);
  });
}

async function startCamera() {
  $('error').hidden = true; $('start').disabled = true; $('start').textContent = 'Loading…';
  if (!window.isSecureContext || !navigator.mediaDevices) {
    fail('The camera needs a secure (https) link. If you opened this inside another app, open it in Safari or Chrome.'); return;
  }
  if (!hooked) { hookCamera(); hooked = true; }
  try { await loadEngine(); } catch { fail('The AR engine did not load. Check your connection and try again.'); return; }

  const targets = await Promise.all(CARDS.map(async (id) => (await fetch(`image-targets/${id}.json`)).json()));
  const { XR8 } = window;
  window.THREE = { ...THREE }; // the engine's three.js module looks for this
  XR8.XrController.configure({ disableWorldTracking: true, imageTargetData: targets });

  let camera, last = performance.now();
  const source = {}; // which side of each card is being tracked: 'art' (8th Wall) or 'code'
  const seen = ({ detail }) => {
    source[detail.name] = 'art';
    const p = normalizePose(detail.position, detail.scale, camera.position);
    const { x, y, z, w } = detail.rotation;
    poses[detail.name] = { position: new THREE.Vector3(p.x, p.y, p.z), quaternion: new THREE.Quaternion(x, y, z, w) };
    logic.see(detail.name, p, performance.now());
  };
  let reader = null, video = null;
  const readCodes = (now) => {
    if (!video || !window.AR) return;
    reader ||= new CodeReader();
    const found = reader.read(video, canvas, camera.projectionMatrix.elements, now);
    if (!found) return;
    camera.updateMatrixWorld();
    for (const id of CARDS) {
      const f = found[id];
      if (f) {
        const m = new THREE.Matrix4().makeBasis(...[f.x, f.y, f.z].map((v) => new THREE.Vector3(...v))).setPosition(...f.position).premultiply(camera.matrixWorld);
        const position = new THREE.Vector3(), quaternion = new THREE.Quaternion();
        m.decompose(position, quaternion, new THREE.Vector3());
        poses[id] = { position, quaternion }; source[id] = 'code';
        logic.see(id, position, now);
      } else if (source[id] === 'code') logic.lose(id, now);
    }
  };
  const canvas = $('camera');
  const fit = () => { canvas.width = innerWidth * Math.min(devicePixelRatio, 2); canvas.height = innerHeight * Math.min(devicePixelRatio, 2); };
  fit(); addEventListener('resize', fit);

  XR8.addCameraPipelineModules([
    XR8.GlTextureRenderer.pipelineModule(),
    XR8.Threejs.pipelineModule(),
    XR8.XrController.pipelineModule(),
    {
      name: 'mitochondria',
      onStart: () => {
        const xr = XR8.Threejs.xrScene(); camera = xr.camera;
        camera.position.set(0, 2, 2);
        XR8.XrController.updateCameraProjectionMatrix({ origin: camera.position, facing: camera.quaternion });
        stage = new Stage(xr.scene); enter('camera');
      },
      onUpdate: () => {
        if (!stage) return;
        const now = performance.now(); readCodes(now); tick((now - last) / 1000); last = now;
      },
      onCameraStatusChange: ({ status, video: v }) => {
        if (v) video = v;
        if (status === 'failed') fail('Camera access was blocked. Allow the camera for this site in your browser settings, then reload.');
      },
      onException: (e) => { console.error(e); if (!stage) fail('AR could not start on this device. Try "Explore without cards" instead.'); },
      listeners: [
        { event: 'reality.imagefound', process: seen },
        { event: 'reality.imageupdated', process: seen },
        { event: 'reality.imagelost', process: ({ detail }) => { if (source[detail.name] === 'art') logic.lose(detail.name, performance.now()); } },
      ],
    },
  ]);
  canvas.style.display = 'block'; // the engine measures the canvas when it starts
  XR8.run({ canvas, allowedDevices: XR8.XrConfig.device().ANY });
}

/* ---------- Explore without cards ---------- */
const demo = {
  spots: {
    nad: { near: [-0.92, 0.12, 0.12], far: [-0.95, -1.75, 0.2] },
    coq10: { near: [0.92, 0.12, -0.12], far: [0.95, -1.75, -0.2] },
    carnitine: { near: [0, -1.12, 0.05], far: [0, -1.85, 0] },
  },
  on: {}, cards: {},
  toggle(id) { this.on[id] = !this.on[id]; },
  start() {
    const canvas = $('demo');
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(45, 1, 0.1, 50);
    const table = new THREE.Group(); scene.add(table);
    stage = new Stage(scene); enter('demo');
    const loader = new THREE.TextureLoader();
    for (const id of CARDS) {
      const map = loader.load(`cards/${id}.jpg`); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 1), new THREE.MeshBasicMaterial({ map }));
      table.add(m); this.cards[id] = m;
      if (id !== 'mito') { const [x, y, r] = this.spots[id].far; m.position.set(x, y, 0); m.rotation.z = r; }
      poses[id] = { position: m.position, quaternion: m.quaternion };
    }
    const fit = () => {
      renderer.setSize(innerWidth, innerHeight, false);
      const a = innerWidth / innerHeight; camera.aspect = a;
      const d = Math.max(4.6, 3.05 / a); // keep all cards in frame on narrow screens
      camera.position.set(0, -0.8 - d * 0.42, d * 0.9); camera.lookAt(0, -0.7, 0);
      camera.setViewOffset(innerWidth, innerHeight, 0, innerWidth < 700 ? innerHeight * 0.13 : innerHeight * 0.1, innerWidth, innerHeight); // clear the caption panel
    };
    fit(); addEventListener('resize', fit);
    let last = performance.now();
    renderer.setAnimationLoop(() => {
      const now = performance.now(), dt = Math.min((now - last) / 1000, 0.1); last = now;
      for (const id of IDS) {
        const [x, y, r] = this.spots[id][this.on[id] ? 'near' : 'far'], m = this.cards[id], k = 1 - Math.exp(-dt * 5);
        m.position.x += (x - m.position.x) * k; m.position.y += (y - m.position.y) * k; m.rotation.z += (r - m.rotation.z) * k;
      }
      for (const id of CARDS) logic.see(id, this.cards[id].position, now);
      tick(dt); renderer.render(scene, camera);
    });
  },
};

$('start').onclick = startCamera;
$('explore').onclick = () => demo.start();
$('exit').onclick = () => location.reload();
initBooth();
if (shouldAutoStart()) startCamera(); // a locked booth device goes straight back to the camera
