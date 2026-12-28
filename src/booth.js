// Booth setup: zoom, camera choice and a PIN lock. Settings are saved on this device only.
const $ = (id) => document.getElementById(id);
const KEY = 'mito-booth';
let saved = {};
try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* storage unavailable: settings last until reload */ }
const save = (changes) => {
  Object.assign(saved, changes);
  try { localStorage.setItem(KEY, JSON.stringify(saved)); return true; } catch { return false; }
};

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
// Use the camera's own zoom when the browser offers it. Otherwise enlarge the picture.
export function zoomRange(caps) {
  const z = caps && caps.zoom;
  return z && z.max > z.min
    ? { hardware: true, min: z.min, max: Math.min(z.max, z.min * 6), step: Math.max(z.step || 0, z.min * 0.05), base: z.min }
    : { hardware: false, min: 1, max: 3, step: 0.05, base: 1 };
}

let track = null, range = zoomRange(null), zoom = 1, wanted = null, busy = false;

async function pushZoom() { // the camera accepts one change at a time, so always send the latest
  if (busy) return;
  busy = true;
  while (wanted !== null) {
    const v = wanted; wanted = null;
    try { await track.applyConstraints({ advanced: [{ zoom: v }] }); }
    catch { range = zoomRange(null); wanted = null; setZoom(1); drawZoom(); }
  }
  busy = false;
}
function drawZoom() {
  const s = $('zoom'); s.min = range.min; s.max = range.max; s.step = range.step; s.value = zoom;
  $('zoom-value').textContent = `${(range.hardware && range.min >= 10 ? zoom / 100 : zoom).toFixed(1)}×`;
}
function setZoom(v) {
  zoom = clamp(Number(v), range.min, range.max);
  $('camera').style.transform = range.hardware ? '' : `scale(${zoom})`;
  if (range.hardware) { wanted = zoom; pushZoom(); }
  drawZoom();
}
const changeZoom = (v) => { setZoom(v); save({ zoom, hardware: range.hardware }); };

const isFront = (label) => /front|user|facetime/i.test(label);
async function listCameras(current) {
  const all = await navigator.mediaDevices.enumerateDevices();
  const cams = all.filter((d) => d.kind === 'videoinput' && d.label && !isFront(d.label));
  $('lens-row').hidden = cams.length < 2;
  $('lens').replaceChildren(...cams.map((d) => new Option(d.label, d.label, false, d.label === current)));
  return cams;
}

// Wraps the camera request the AR engine makes, so the saved lens and zoom are applied to it.
export function hookCamera() {
  const md = navigator.mediaDevices, original = md.getUserMedia.bind(md);
  md.getUserMedia = async (constraints) => {
    let stream = await original(constraints);
    if (!constraints || !constraints.video) return stream;
    try {
      const label = stream.getVideoTracks()[0].label;
      const cams = await listCameras(saved.lens || label);
      const pick = saved.lens && saved.lens !== label && cams.find((d) => d.label === saved.lens);
      if (pick) {
        stream.getTracks().forEach((t) => t.stop());
        const video = { ...(typeof constraints.video === 'object' ? constraints.video : {}), deviceId: { exact: pick.deviceId } };
        delete video.facingMode;
        try { stream = await original({ ...constraints, video }); }
        catch { stream = await original(constraints); }
        $('lens').value = stream.getVideoTracks()[0].label;
      }
    } catch (e) { console.warn('Camera list unavailable', e); if (!stream.active) stream = await original(constraints); }
    track = stream.getVideoTracks()[0];
    range = zoomRange(track.getCapabilities ? track.getCapabilities() : null);
    setZoom(saved.zoom && saved.hardware === range.hardware ? saved.zoom : clamp(range.hardware ? track.getSettings().zoom || range.base : 1, range.min, range.max));
    return stream;
  };
}

/* ---------- Panel and lock ---------- */
const showLock = () => { document.body.classList.toggle('locked', !!saved.pin); $('setup-open').setAttribute('aria-label', saved.pin ? 'Staff: hold to unlock' : 'Setup'); };
const view = (name) => {
  $('setup').dataset.view = name; $('setup').hidden = !name; $('pin').value = ''; $('pin-error').textContent = '';
  if (name === 'lock') $('pin-label').textContent = 'Choose a 4-digit PIN';
  if (name === 'unlock') $('pin-label').textContent = 'Enter the PIN to unlock';
  if (name === 'lock' || name === 'unlock') $('pin').focus();
};
export const isLocked = () => !!saved.pin;

export function initBooth() {
  showLock();
  $('zoom').oninput = (e) => changeZoom(e.target.value);
  const nudge = (d) => changeZoom(zoom + d * Math.max(range.step, range.base * 0.1));
  $('zoom-out').onclick = () => nudge(-1);
  $('zoom-in').onclick = () => nudge(1);
  $('lens').onchange = (e) => {
    save({ lens: e.target.value, zoom: null });
    try { sessionStorage.setItem('mito-restart', '1'); } catch { /* the visitor taps Start again */ }
    location.reload();
  };
  $('setup-done').onclick = () => view('');
  $('setup-lock').onclick = () => view('lock');
  $('pin-cancel').onclick = () => view(saved.pin ? '' : 'main');

  let hold;
  const b = $('setup-open'), stop = () => { clearTimeout(hold); b.classList.remove('holding'); };
  b.onclick = () => { if (!saved.pin) view('main'); };
  b.onpointerdown = () => { if (saved.pin) { b.classList.add('holding'); hold = setTimeout(() => { stop(); view('unlock'); }, 2000); } };
  b.onpointerup = b.onpointerleave = b.onpointercancel = stop;
  b.oncontextmenu = (e) => e.preventDefault();

  $('pin-form').onsubmit = (e) => {
    e.preventDefault();
    const pin = $('pin').value;
    if (!/^\d{4}$/.test(pin)) { $('pin-error').textContent = 'Use 4 digits.'; return; }
    if ($('setup').dataset.view === 'lock') {
      const kept = save({ pin }); showLock(); view(kept ? '' : 'lock');
      if (!kept) $('pin-error').textContent = 'Locked until this page reloads. Turn off Private Browsing to keep it.';
    } else if (pin === saved.pin) { save({ pin: null }); showLock(); view('main'); }
    else { view('unlock'); $('pin-error').textContent = 'That PIN is not right.'; }
  };
  // Stop pinches from zooming the web page itself while the camera is on.
  const noPinch = (e) => { if (document.body.dataset.mode !== 'start') e.preventDefault(); };
  for (const t of ['gesturestart', 'gesturechange']) document.addEventListener(t, noPinch, { passive: false });
}
export function shouldAutoStart() {
  let restart = false;
  try { restart = !!sessionStorage.getItem('mito-restart'); sessionStorage.removeItem('mito-restart'); } catch { /* ignore */ }
  return restart || isLocked();
}
