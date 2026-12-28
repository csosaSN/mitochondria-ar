// The 3D content. Camera mode and no-card mode both use this.
import * as THREE from '../vendor/three.module.min.js';
import { VITAMINS } from './config.js';
import { MOLECULES } from './molecules.js';

const IDS = Object.keys(VITAMINS);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const tmp = V(), tmp2 = V(), quat = new THREE.Quaternion(), obj = new THREE.Object3D();
const ease = (t) => t * t * (3 - 2 * t);
const fract = (v) => v - Math.floor(v);
const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.45, ...extra });

const L = 0.25; // half the straight part of the capsule
function capsule(r, Type = THREE.Shape) {
  const s = new Type();
  s.absarc(0, L, r, 0, Math.PI, false);
  s.absarc(0, -L, r, Math.PI, Math.PI * 2, false);
  s.closePath();
  return s;
}

// Outline of the matrix, with the folds of the inner membrane (cristae) cutting into it.
function matrixOutline() {
  const r = 0.17, w = 0.021, tip = -0.065, pts = [];
  const fold = (y0, side) => {
    const out = [[r, y0 - w]];
    for (let i = 0; i <= 6; i++) {
      const a = -Math.PI / 2 - (Math.PI * i) / 6;
      out.push([tip + w + Math.cos(a) * w, y0 + Math.sin(a) * w]);
    }
    out.push([r, y0 + w]);
    return out.map(([x, y]) => new THREE.Vector2(x * side, y * side));
  };
  const arc = (from, cy) => {
    for (let i = 0; i <= 16; i++) {
      const a = from + (Math.PI * i) / 16;
      pts.push(new THREE.Vector2(Math.cos(a) * r, cy + Math.sin(a) * r));
    }
  };
  for (const y of [-0.2, -0.04, 0.12]) pts.push(...fold(y, 1));
  arc(0, L);
  for (const y of [-0.2, -0.04, 0.12]) pts.push(...fold(y, -1));
  arc(Math.PI, -L);
  return pts;
}

function extrude(shape, depth, bevel = 0) {
  return new THREE.ExtrudeGeometry(shape, {
    depth, curveSegments: 28, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3,
  });
}

function buildMitochondrion() {
  const g = new THREE.Group();
  const outline = matrixOutline();
  const shell = capsule(0.25); shell.holes.push(capsule(0.222, THREE.Path));
  const inner = capsule(0.212); inner.holes.push(new THREE.Path(outline));
  const base = new THREE.Mesh(extrude(capsule(0.25), 0.03, 0.012), mat('#c5482a'));
  const wall = new THREE.Mesh(extrude(shell, 0.17, 0.01), mat('#e2603a'));
  const membraneTop = mat('#ffc98a', { emissive: '#ff8a1f', emissiveIntensity: 0 });
  const membraneSide = mat('#ee8443', { emissive: '#ff6a00', emissiveIntensity: 0 });
  const membrane = new THREE.Mesh(extrude(inner, 0.15), [membraneTop, membraneSide]);
  const floor = new THREE.Mesh(new THREE.ShapeGeometry(capsule(0.2), 24), mat('#7a2230', { roughness: 0.8 }));
  wall.position.z = 0.03; membrane.position.z = 0.03; floor.position.z = 0.046;
  g.add(base, wall, membrane, floor);

  const track = new THREE.CatmullRomCurve3(outline.map((p) => V(p.x, p.y, 0.19)), true, 'catmullrom', 0.05);
  const knobs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0085, 10, 8), mat('#f7c948', { emissive: '#7a5200', emissiveIntensity: 0.5 }), 90);
  for (let i = 0; i < 90; i++) {
    track.getPointAt(i / 90, obj.position); obj.position.z = 0.186; obj.scale.setScalar(1); obj.updateMatrix();
    knobs.setMatrixAt(i, obj.matrix);
  }
  g.add(knobs);
  return { group: g, track, membraneTop, membraneSide };
}

const ATOM = { C: ['#46515e', 0.07], N: ['#3f6fe0', 0.07], O: ['#e8483c', 0.07], P: ['#f59a22', 0.085], H: ['#f2f5f8', 0.045] };
function buildMolecule(id) {
  const { atoms, bonds } = MOLECULES[id];
  const g = new THREE.Group();
  const size = id === 'coq10' ? 0.8 : id === 'carnitine' ? 1.5 : 1;
  const balls = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 12), mat('#ffffff', { roughness: 0.3 }), atoms.length);
  const sticks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.024 * size, 0.024 * size, 1, 8), mat('#c3ccd6'), bonds.length);
  const color = new THREE.Color();
  obj.rotation.set(0, 0, 0);
  atoms.forEach(([el, x, y, z], i) => {
    obj.position.set(x, y, z); obj.quaternion.identity(); obj.scale.setScalar(ATOM[el][1] * size); obj.updateMatrix();
    balls.setMatrixAt(i, obj.matrix); balls.setColorAt(i, color.set(ATOM[el][0]));
  });
  bonds.forEach(([a, b], i) => {
    const p = V(...atoms[a].slice(1)), q = V(...atoms[b].slice(1));
    obj.position.copy(p).add(q).multiplyScalar(0.5);
    const d = q.sub(p), len = d.length();
    obj.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); obj.scale.set(1, len, 1); obj.updateMatrix();
    sticks.setMatrixAt(i, obj.matrix);
  });
  obj.quaternion.identity();
  const halo = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.022, 8, 64), new THREE.MeshBasicMaterial({ color: VITAMINS[id].color }));
  const spin = new THREE.Group(); spin.add(balls, sticks);
  g.add(spin, halo);
  // InstancedMesh bounds would be computed once; skip culling for these small models.
  g.traverse((o) => { o.frustumCulled = false; });
  return { group: g, spin };
}

function swarm(geometry, material, count) {
  const m = new THREE.InstancedMesh(geometry, material, count);
  m.frustumCulled = false; m.visible = false;
  return m;
}
function put(mesh, i, p, scale, rx = 0, ry = 0) {
  obj.position.copy(p); obj.rotation.set(rx, ry, 0); obj.scale.setScalar(Math.max(scale, 0.0001)); obj.updateMatrix();
  mesh.setMatrixAt(i, obj.matrix);
}

const N_E = 42, N_COIN = 16, N_FAT = 9, N_SPARK = 30;

export class Stage {
  constructor(scene) {
    this.time = 0;
    this.root = new THREE.Group(); scene.add(this.root);
    const sun = new THREE.DirectionalLight('#ffffff', 2.2); sun.position.set(1.5, 3, 4);
    this.root.add(new THREE.HemisphereLight('#ffffff', '#8090b0', 1.9), sun);

    this.mito = new THREE.Group(); this.mito.visible = false; this.root.add(this.mito);
    this.model = buildMitochondrion();
    this.mito.add(this.model.group);
    this.mitoShow = 0;

    this.vit = {};
    for (const id of IDS) {
      const m = buildMolecule(id);
      m.group.visible = false; this.root.add(m.group);
      this.vit[id] = { ...m, show: 0, dock: 0, fx: 0, slot: V(...VITAMINS[id].slot), card: { p: V(), q: new THREE.Quaternion(), set: false } };
    }
    this.pose = { p: V(), q: new THREE.Quaternion(), set: false };

    const glow = (c) => new THREE.MeshBasicMaterial({ color: c });
    this.electrons = swarm(new THREE.SphereGeometry(0.012, 10, 8), glow('#5df2ff'), N_E);
    this.sparks = swarm(new THREE.OctahedronGeometry(0.014), glow('#fff1b8'), N_SPARK);
    this.fat = swarm(new THREE.SphereGeometry(0.036, 14, 10), mat('#ffe066', { roughness: 0.2, emissive: '#a87b00', emissiveIntensity: 0.4 }), N_FAT);
    this.coins = swarm(new THREE.CylinderGeometry(0.03, 0.03, 0.009, 20), mat('#ffc933', { roughness: 0.25, emissive: '#b37400', emissiveIntensity: 0.6 }), N_COIN);
    this.mito.add(this.electrons, this.sparks, this.fat, this.coins);
  }

  // poses: { id: {position, quaternion} } in card units. state: result of CardLogic.update().
  update(dt, poses, state) {
    dt = Math.min(dt, 0.1);
    const t = (this.time += dt);
    const go = (v, target, speed) => THREE.MathUtils.clamp(v + Math.sign(target - v) * Math.min(Math.abs(target - v), speed * dt), 0, 1);
    const k = 1 - Math.exp(-dt * 14);
    // Hold still cards steady, but keep up with ones that move.
    const ease1 = (moved) => 1 - Math.exp(-dt * THREE.MathUtils.clamp(3 + moved * 150, 3, 20));
    const follow = (s, pose, visible) => {
      if (!pose) return;
      if (!s.set || !visible) { s.p.copy(pose.position); s.q.copy(pose.quaternion); s.set = true; }
      else { const r = ease1(s.p.distanceTo(pose.position)), t2 = ease1(s.q.angleTo(pose.quaternion) * 0.25); s.p.lerp(pose.position, r); s.q.slerp(quat.copy(pose.quaternion), t2); }
    };

    follow(this.pose, poses.mito, this.mito.visible);
    this.mitoShow = go(this.mitoShow, state.mito ? 1 : 0, 2.5);
    this.mito.visible = this.mitoShow > 0;
    this.mito.position.copy(this.pose.p); this.mito.quaternion.copy(this.pose.q);
    this.mito.scale.setScalar(ease(this.mitoShow) || 0.0001);
    this.mito.updateMatrixWorld();
    const lift = 0.1 + Math.sin(t * 1.4) * 0.015;
    this.model.group.position.z = lift;
    this.model.group.rotation.set(Math.sin(t * 0.9) * 0.05, Math.cos(t * 0.7) * 0.07, 0);

    for (const id of IDS) {
      const v = this.vit[id], slot = v.slot;
      follow(v.card, poses[id], v.group.visible);
      if (state.active[id]) { // dock on the side the card is on
        tmp.copy(v.card.p).sub(this.pose.p).applyQuaternion(quat.copy(this.pose.q).invert()); tmp.z = 0;
        if (tmp.lengthSq() > 0.01) { tmp.normalize(); slot.lerp(tmp.set(tmp.x * 0.5, tmp.y * 0.68, 0.34), v.dock === 0 ? 1 : k * 0.4); }
      }
      v.show = go(v.show, state.present[id] ? 1 : 0, 3);
      v.dock = go(v.dock, state.active[id] ? 1 : 0, 1.4);
      v.fx = go(v.fx, state.active[id] && v.dock > 0.8 ? 1 : 0, 1.6);
      v.group.visible = v.show > 0;
      if (!v.group.visible) { v.dock = 0; continue; }
      tmp.set(0, 0.08, 0.3 + Math.sin(t * 2) * 0.02).applyQuaternion(v.card.q).add(v.card.p);
      tmp2.copy(slot); tmp2.z += Math.sin(t * 2 + 1) * 0.02;
      tmp2.applyQuaternion(this.pose.q).add(this.pose.p);
      const e = ease(v.dock);
      v.group.position.lerpVectors(tmp, tmp2, e);
      tmp.set(0, 0, Math.sin(Math.PI * e) * 0.25).applyQuaternion(this.pose.q); // arc over the table
      v.group.position.add(tmp);
      v.group.quaternion.copy(v.card.q).slerp(this.pose.q, e);
      v.group.scale.setScalar(0.0001 + ease(v.show) * (0.24 - 0.1 * e));
      v.spin.rotation.set(0.35, t * 0.9, 0);
    }
    this.effects(t, lift);
  }

  effects(t, lift) {
    const nad = this.vit.nad.fx, coq = this.vit.coq10.fx, car = this.vit.carnitine.fx, combo = Math.min(nad, coq);
    const { track, membraneTop, membraneSide } = this.model;
    const pulse = 0.65 + 0.35 * Math.sin(t * 5);
    membraneTop.emissiveIntensity = coq * pulse * 0.75;
    membraneSide.emissiveIntensity = coq * pulse;

    // Electrons: from the NAD+ molecule to the membrane, then along its folds.
    this.electrons.visible = nad > 0;
    if (nad > 0) {
      const s = this.vit.nad.slot, speed = 0.13 + combo * 0.12;
      for (let i = 0; i < N_E; i++) {
        const u = fract(t * speed + i / N_E), start = 0.58;
        track.getPointAt(fract(start + Math.max(0, u - 0.25) * 0.9), tmp); tmp.z += lift;
        if (u < 0.25) {
          const a = u / 0.25; tmp2.copy(s);
          tmp.lerpVectors(tmp2, tmp.clone(), a); tmp.z += Math.sin(a * Math.PI) * 0.12;
        }
        put(this.electrons, i, tmp, nad * Math.min(1, (1 - u) * 8) * (1 + combo * 0.35));
      }
      this.electrons.instanceMatrix.needsUpdate = true;
    }

    // CoQ10: twinkles on the inner membrane.
    this.sparks.visible = coq > 0;
    if (coq > 0) {
      for (let i = 0; i < N_SPARK; i++) {
        track.getPointAt(fract(i / N_SPARK + t * 0.02), tmp); tmp.z += lift + 0.015;
        put(this.sparks, i, tmp, coq * Math.max(0, Math.sin(t * 6 + i * 2.4)), t, t * 2);
      }
      this.sparks.instanceMatrix.needsUpdate = true;
    }

    // L-carnitine: fat droplets carried through both membranes into the matrix.
    this.fat.visible = car > 0;
    if (car > 0) {
      const s = this.vit.carnitine.slot;
      for (let i = 0; i < N_FAT; i++) {
        const u = fract(t * 0.2 + i / N_FAT), a = ease(Math.min(1, u / 0.7));
        tmp2.set(((i % 3) - 1) * 0.07, -0.33 + (i % 2) * 0.05, lift + 0.09);
        tmp.copy(s).lerp(tmp2, a); tmp.z += Math.sin(a * Math.PI) * 0.1;
        put(this.fat, i, tmp, car * Math.min(1, u * 8) * (u > 0.7 ? 1 - (u - 0.7) / 0.3 : 1));
      }
      this.fat.instanceMatrix.needsUpdate = true;
    }

    // ATP: a slow trickle when idle, shown as part of each step. Not a measure of product effect.
    const amount = 3 + Math.max(nad, coq, car) * 5 + combo * 8;
    this.coins.visible = this.mitoShow > 0.9;
    if (this.coins.visible) {
      for (let i = 0; i < N_COIN; i++) {
        const u = fract(t * 0.22 + i * 0.618), on = THREE.MathUtils.clamp(amount - i, 0, 1), a = i * 2.4 + t * 0.4;
        const r = 0.05 + u * (0.12 + combo * 0.16);
        tmp.set(Math.cos(a) * r, Math.sin(a) * r * 1.6, lift + 0.16 + u * 0.55);
        put(this.coins, i, tmp, on * Math.sin(Math.PI * u) ** 0.5, 1.2, t * 3 + i);
      }
      this.coins.instanceMatrix.needsUpdate = true;
    }
  }
}
export { THREE };
