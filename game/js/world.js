// Island 1: what you can stand on, what blocks you, the carrots and the warp flower.
// Collision is made of simple shapes, which keeps it exact and fast and lets the bots reason about it:
//   solids  stand on the island and block from the side (pillars, stools, tower, steps); their tops are floors;
//   ledges  float and are one-way: you jump up through them and land on top (cloud bridge, pads, tree crowns).
import * as THREE from 'three';
import { scene, add, GEO, toon, mat, decal, grassTex, soilTex, stoneM, instanced, blob, glowTex, grad } from './render.js';
import { CFG } from './config.js';
import { TAU, clamp, lerp, srand } from './util.js';

export const SOLIDS = [], PLATS = [], FADE = [];
export let lastSup = null;
function solid(o) {
  const s = Object.assign({base: 0}, o); SOLIDS.push(s);
  s.top = {kind: s.kind === 'cyl' ? 'disc' : 'rect', x: s.x, z: s.z, r: s.r, hw: s.hw, hd: s.hd, y: s.h, h: s.h, solid: s, tag: s.tag};
  PLATS.push(s.top); return s;
}
function ledge(o) { const p = Object.assign({bob: 0, ph: srand() * TAU}, o); p.h = p.y; PLATS.push(p); return p; }
const onPlat = (p, x, z, pad) => p.kind === 'disc' ? (x - p.x) ** 2 + (z - p.z) ** 2 <= (p.r + pad) ** 2 : Math.abs(x - p.x) <= p.hw + pad && Math.abs(z - p.z) <= p.hd + pad;
export { onPlat };
// the highest floor at (x, z) that is no higher than fromY; -Infinity over the void
export function floorAt(x, z, fromY) {
  let f = x * x + z * z <= CFG.islandR * CFG.islandR && fromY >= -0.01 ? 0 : -Infinity; lastSup = null;
  for (const p of PLATS) if (p.y <= fromY && p.y > f && onPlat(p, x, z, 0.12)) { f = p.y; lastSup = p; }
  return f;
}
// push a body of radius R out of the sides of solids; a body moving down onto a top is landing, not hitting a wall
export function pushOut(B, prevY, grounded, R) {
  for (const s of SOLIDS) {
    if (B.pos.y >= s.h - 0.02 || (grounded && s.h - B.pos.y <= CFG.step)) continue;
    if (s.kind === 'cyl') {
      const dx = B.pos.x - s.x, dz = B.pos.z - s.z, d = Math.hypot(dx, dz), m = s.r + R;
      if (d >= m || (prevY >= s.h - 0.001 && d <= s.r + 0.15)) continue;
      const nx = d > 1e-4 ? dx / d : 1, nz = d > 1e-4 ? dz / d : 0;
      B.pos.x = s.x + nx * m; B.pos.z = s.z + nz * m;
      const vr = B.vel.x * nx + B.vel.z * nz; if (vr < 0) { B.vel.x -= vr * nx; B.vel.z -= vr * nz; }
    } else {
      const dx = B.pos.x - s.x, dz = B.pos.z - s.z, ox = s.hw + R - Math.abs(dx), oz = s.hd + R - Math.abs(dz);
      if (ox <= 0 || oz <= 0 || (prevY >= s.h - 0.001 && Math.abs(dx) <= s.hw + 0.15 && Math.abs(dz) <= s.hd + 0.15)) continue;
      if (ox < oz) { const sx = Math.sign(dx) || 1; B.pos.x += sx * ox; if (B.vel.x * sx < 0) B.vel.x = 0; }
      else { const sz = Math.sign(dz) || 1; B.pos.z += sz * oz; if (B.vel.z * sz < 0) B.vel.z = 0; }
    }
  }
  if (B.pos.y < -0.02 && B.pos.y > -8) {           // below the grass, the island's rocky rim is a wall
    const d = Math.hypot(B.pos.x, B.pos.z), m = CFG.islandR + R;
    if (d < m && d > CFG.islandR - 1.5) {
      const nx = B.pos.x / d, nz = B.pos.z / d; B.pos.x = nx * m; B.pos.z = nz * m;
      const vr = B.vel.x * nx + B.vel.z * nz; if (vr < 0) { B.vel.x -= vr * nx; B.vel.z -= vr * nz; }
    }
  }
}

// ---------- the island ----------
add(scene, new THREE.CircleGeometry(CFG.islandR, 96), toon(0xffffff, {map: grassTex(9)}), null, null, 0, [-Math.PI / 2, 0, 0]);
add(scene, new THREE.RingGeometry(CFG.islandR - 1.2, CFG.islandR, 96), decal(0x2f5a28, 0.35), [0, 0.02, 0], null, 0, [-Math.PI / 2, 0, 0]);
add(scene, new THREE.CylinderGeometry(CFG.islandR, CFG.islandR - 1, 2, 64, 1, true), toon(0xffffff, {map: soilTex}), [0, -1, 0]);
add(scene, new THREE.ConeGeometry(CFG.islandR - 1, 34, 48, 1, true), toon(0xffffff, {map: soilTex, side: THREE.DoubleSide}), [0, -19, 0], null, 0, [Math.PI, 0, 0]);
instanced(GEO.ico1, Array.from({length: 140}, (_, i) => i), (i, o) => {   // the sea of clouds far below
  const a = srand() * TAU, r = 20 + Math.sqrt(srand()) * 260, s = 9 + srand() * 14;
  o.position.set(Math.sin(a) * r, -70 - srand() * 18, Math.cos(a) * r); o.scale.set(s * 1.6, s * 0.45, s * 1.6); o.rotation.set(0, srand() * 3, 0);
  return [0xffffff, 0xf2f6ff, 0xe8eefc][i % 3];
});
const FAR = Array.from({length: 9}, (_, i) => ({a: i / 9 * TAU + srand() * 0.4, r: 150 + srand() * 140, s: 8 + srand() * 12, y: -10 + srand() * 50, spin: srand() * 3}));
instanced(GEO.cone6, FAR, (f, o, i) => { o.position.set(Math.sin(f.a) * f.r, f.y, Math.cos(f.a) * f.r); o.scale.set(f.s, f.s * 1.6, f.s); o.rotation.set(Math.PI, f.spin, 0); return [0x9b6b45, 0x8a5c3a][i % 2]; });
instanced(GEO.cyl, FAR, (f, o) => { o.position.set(Math.sin(f.a) * f.r, f.y + f.s * 0.8 + 0.2, Math.cos(f.a) * f.r); o.scale.set(f.s * 0.98, 0.4, f.s * 0.98); return 0x7cc35a; });
const clearOfStart = (x, z) => x * x + (z - 24) ** 2 > 16;
const tufts = []; while (tufts.length < 160) { const a = srand() * TAU, r = Math.sqrt(srand()) * (CFG.islandR - 2), x = Math.sin(a) * r, z = Math.cos(a) * r; if (clearOfStart(x, z)) tufts.push([x, z]); }
instanced(GEO.cone6, tufts, ([x, z], o, i) => { const s = 0.18 + srand() * 0.2; o.position.set(x, s * 0.9, z); o.scale.set(s, s * 1.8, s); return [0x5fa845, 0x6fb84f, 0x4f9a3c][i % 3]; });
const flw = []; while (flw.length < 70) { const a = srand() * TAU, r = Math.sqrt(srand()) * (CFG.islandR - 3), x = Math.sin(a) * r, z = Math.cos(a) * r; if (clearOfStart(x, z)) flw.push([x, z]); }
instanced(GEO.ico1, flw, ([x, z], o, i) => { o.position.set(x, 0.32, z); o.scale.setScalar(0.16); return [0xffffff, 0xffd84d, 0xff8fbf, 0xb08cff][i % 4]; });

// things that can stand between the camera and the bunny fade out (each has its own materials so it fades alone)
function fadeable(mats, test) { FADE.push({mats, test, fade: 1}); }
function cylSolid(x, z, r, h, m, tag, capCol) {
  const s = solid({kind: 'cyl', x, z, r, h, tag}), mats = [m];
  add(scene, GEO.col, m, [x, h / 2, z], [r, h, r]);
  if (capCol) { const cm = toon(capCol); mats.push(cm); add(scene, GEO.col, cm, [x, h - 0.11, z], [r * 1.1, 0.24, r * 1.1]); }
  fadeable(mats, () => occVert(x, z, r + 0.4, 0, h));
  return s;
}
function boxSolid(x, z, hw, hd, h, m, tag) {
  const s = solid({kind: 'box', x, z, hw, hd, h, tag});
  add(scene, GEO.box, m, [x, h / 2, z], [hw * 2, h, hd * 2]);
  fadeable([m], () => occVert(x, z, Math.hypot(hw, hd) + 0.3, 0, h));
  return s;
}
export const STEP1 = boxSolid(-5, 16, 2, 2, 1.6, stoneM(1.7, 0.7), 'step');
boxSolid(-9, 12.5, 1.5, 1.5, 3.2, stoneM(1.3, 1.3), 'step');
function mushroom(x, z, r, h, capCol) {
  const s = solid({kind: 'cyl', x, z, r, h, tag: 'mushroom'}), mats = [toon(0xf3e6cf), toon(capCol)];
  add(scene, GEO.col, mats[0], [x, (h - 0.5) / 2, z], [r * 0.42, h - 0.5, r * 0.42]);
  add(scene, new THREE.CylinderGeometry(r * 0.9, r, 0.45, 32), mats[1], [x, h - 0.225, z]);
  add(scene, GEO.ball, mats[1], [x, h - 0.45, z], [r * 0.99, 0.42, r * 0.99]);
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + srand(), d = r * (0.35 + srand() * 0.35); add(scene, GEO.ballLo, 0xffffff, [x + Math.sin(a) * d, h, z + Math.cos(a) * d], [0.22, 0.03, 0.22]); }
  fadeable(mats, () => occVert(x, z, r + 0.3, 0, h));
  return s;
}
mushroom(5, 15, 1.8, 3.5, 0xe8463a);
mushroom(9, 9.5, 1.6, 6.8, 0xb455e0);
mushroom(-11, 4, 2.0, 4.0, 0xff7a2f);
export const LOOKOUT = cylSolid(-15, -3, 2.2, 11.5, stoneM(6, 4.8), 'lookout', 0x8fbf5a);
boxSolid(13.4, 2, 0.8, 0.8, 7, stoneM(0.7, 2.9), 'pillar');
boxSolid(20.6, 2, 0.8, 0.8, 7, stoneM(0.7, 2.9), 'pillar');
export const BRIDGE = ledge({kind: 'rect', x: 17, z: 2, hw: 4.6, hd: 1.1, y: 7.6, tag: 'cloud'});
{
  const m = new THREE.MeshToonMaterial({color: 0xffffff, gradientMap: grad});
  const puffs = []; for (let i = 0; i < 12; i++) puffs.push([-4.2 + i * 0.76 + srand() * 0.3, srand() * 0.8 - 0.4, 0.9 + srand() * 0.5]);
  instanced(GEO.ico1, puffs, ([dx, dz, s], o) => { o.position.set(17 + dx, 7.6 - s * 0.45, 2 + dz); o.scale.set(s * 1.1, s * 0.5, s * 1.1); return 0xffffff; }, m);
  fadeable([m], () => occFlat(17, 7.3, 2, 5.2, 1.8, true));
  const sh = blob(1); sh.scale.set(5.2, 1.6, 1); sh.position.set(17, 0.03, 2); sh.material.opacity = 0.5;
}
export const TOWER = cylSolid(0, -12, 3.5, 24, stoneM(9, 10), 'tower', 0xe0b85a);
export const PADS = [[6, 6, -4, 2.0], [10, 10.5, -11, 1.8], [6, 15, -18.5, 1.8], [-1.5, 19.5, -20.5, 1.9]].map(([x, y, z, r]) => {
  const p = ledge({kind: 'disc', x, z, r, y, bob: 0.18, tag: 'pad'}), mats = [toon(0xffe2c4), toon(0xff8a1f), toon(0x6b4a2e)];
  p.mesh = new THREE.Group(); scene.add(p.mesh);
  add(p.mesh, new THREE.CylinderGeometry(r, r * 0.85, 0.35, 28), mats[0], [0, -0.18, 0], null, 0.035);
  add(p.mesh, GEO.band, mats[1], [0, -0.06, 0], [r * 0.97, r * 0.97, 1.3], 0, [Math.PI / 2, 0, 0]);
  add(p.mesh, GEO.cone6, mats[2], [0, -0.95, 0], [r * 0.8, 1.3, r * 0.8], 0, [Math.PI, 0, 0]);
  fadeable(mats, () => occFlat(p.x, p.y - 0.3, p.z, r + 0.3, r + 0.3, false));
  const sh = blob(r * 1.15); sh.position.set(x, 0.03, z); sh.material.opacity = 0.55;
  return p;
});
for (const [x, z, h] of [[8, 22, 4.6], [-14, 20, 5.0], [22, -10, 5.5], [-22, -14, 4.8], [24, 14, 5.2]]) {
  solid({kind: 'cyl', x, z, r: 0.5, h: h - 0.6, tag: 'trunk'});
  PLATS.pop();                                   // the trunk's own top is hidden inside the crown
  ledge({kind: 'disc', x, z, r: 2.0, y: h, tag: 'crown'});
  const mats = [toon(0x8a5a36), toon(0x4f9a3c), toon(0x5fae49)];
  add(scene, GEO.cyl, mats[0], [x, (h - 0.6) / 2, z], [0.42, h - 0.6, 0.42]);
  add(scene, GEO.ico1, mats[1], [x, h - 0.9, z], [2.25, 0.9, 2.25]);
  add(scene, GEO.ico1, mats[2], [x, h - 0.1, z], [1.5, 0.14, 1.5]);
  fadeable(mats, () => occVert(x, z, 2.3, 0, h));
}
// a pond with lily pads, home to a frog
export const POND = {x: -2, z: 2, r: 5.5};
add(scene, new THREE.CircleGeometry(POND.r, 40), decal(0x5fb6e8, 0.85), [POND.x, 0.03, POND.z], null, 0, [-Math.PI / 2, 0, 0]);
for (const [x, z, s] of [[-4, 1, 0.6], [0, 4, 0.6], [-1.5, 0.5, 1.1], [1.5, 1, 0.6]]) add(scene, new THREE.CircleGeometry(s, 16), decal(0x5fa845, 0.95), [x, 0.05, z], null, 0, [-Math.PI / 2, 0, 0]);

// ---------- the warp flower: opens when all four carrots are found ----------
export const FLOWER = {x: 0, z: -28.5, open: 0};
{
  const f = FLOWER;
  solid({kind: 'cyl', x: f.x, z: f.z, r: 2.3, h: 0.4, tag: 'flower'});
  f.g = new THREE.Group(); f.g.position.set(f.x, 0, f.z); scene.add(f.g);
  add(f.g, GEO.col, 0x5fa845, [0, 0.2, 0], [2.3, 0.4, 2.3]);
  f.center = add(f.g, GEO.ball, mat(0xffd84d, {emissive: 0x6a4a00}), [0, 0.4, 0], [1.6, 0.25, 1.6]);
  f.petals = [];
  for (let i = 0; i < 8; i++) {
    const piv = new THREE.Group(); piv.rotation.y = i / 8 * TAU; piv.position.y = 0.35; f.g.add(piv);
    const hinge = new THREE.Group(); hinge.position.z = 1.9; piv.add(hinge);
    add(hinge, GEO.ball, i % 2 ? 0xff7fb6 : 0xff9ac6, [0, 0, 1.4], [1.0, 0.22, 1.6], 0.04);
    f.petals.push(hinge);
  }
  f.beam = new THREE.Mesh(GEO.beam, new THREE.MeshBasicMaterial({color: 0xff9ac6, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending}));
  f.beam.scale.set(28, 60, 28); f.beam.position.set(f.x, 30, f.z); scene.add(f.beam);
}

// ---------- carrots ----------
const CM = {body: mat(0xff8a1f, {emissive: 0x5a2200}), leaf: mat(0x4cc04a)};
const glowM = new THREE.SpriteMaterial({map: glowTex, color: 0xffa04a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.85});
export const CARROTS = [[STEP1.x, STEP1.h, STEP1.z], [LOOKOUT.x, LOOKOUT.h, LOOKOUT.z], [BRIDGE.x, BRIDGE.y, BRIDGE.z], [TOWER.x, TOWER.h, TOWER.z]].map(([x, y, z], i) => {
  const g = new THREE.Group(); g.position.set(x, y + 1.1, z); g.scale.setScalar(2.1); scene.add(g);
  const glow = new THREE.Sprite(glowM); glow.scale.setScalar(1.0); g.add(glow);
  add(g, GEO.cone, CM.body, [0, -0.04, 0], [0.13, 0.46, 0.13], 0.12, [Math.PI, 0, 0]);
  for (let k = 0; k < 3; k++) { const a = k * 2.1; add(g, GEO.ballLo, CM.leaf, [Math.cos(a) * 0.035, 0.27, Math.sin(a) * 0.035], [0.042, 0.13, 0.042], 0, [Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5]); }
  const beam = new THREE.Mesh(GEO.beam, new THREE.MeshBasicMaterial({color: 0xffb54d, transparent: true, opacity: 0.32, depthWrite: false, blending: THREE.AdditiveBlending}));
  beam.scale.set(4, 60, 4); beam.position.set(x, y + 31, z); scene.add(beam);
  return {id: i, x, y: y + 1.1, z, g, beam, done: false, ph: srand() * TAU};
});

// named places for the tuning panel's teleport buttons
export const SPOTS = {
  'Start': [0, 0, 24], 'Lookout': [LOOKOUT.x, LOOKOUT.h, LOOKOUT.z], 'Cloud bridge': [14, BRIDGE.y, 2], 'Tower top': [TOWER.x, TOWER.h, TOWER.z + 1.5],
  'Pond frog': [-1.5, 0, 9], 'Grasshopper meadow': [20, 0, -2], 'Ninja dojo grass': [6, 0, 0]
};

export function setCarrotDone(c, done) { c.done = done; c.g.visible = !done; c.beam.visible = !done; }
export function resetWorld() { for (const c of CARROTS) setCarrotDone(c, false); FLOWER.open = 0; }
export function bobPads(t) { for (const p of PADS) p.y = p.h + Math.sin(t * 0.9 + p.ph) * p.bob; }
export function drawWorld(dt, t, open) {
  for (const p of PADS) p.mesh.position.set(p.x, p.y, p.z);
  for (const c of CARROTS) { if (c.done) continue; c.g.position.y = c.y + Math.sin(t * 2.2 + c.ph) * 0.15; c.g.rotation.y += dt * 1.8; c.g.children[0].scale.setScalar(1 + Math.sin(t * 5 + c.ph) * 0.12); }
  const F = FLOWER; F.open += ((open ? 1 : 0) - F.open) * (1 - Math.exp(-dt * 2));
  F.petals.forEach((h, i) => { h.rotation.x = lerp(-1.25, -0.05, F.open) + Math.sin(t * 2 + i) * 0.04 * F.open; });
  F.beam.material.opacity = 0.32 * F.open * (0.8 + Math.sin(t * 4) * 0.2);
  F.center.scale.set(1.6, 0.25 + 0.1 * F.open, 1.6);
}

// ---------- what hides the bunny fades out ----------
const segA = new THREE.Vector3(), segB = new THREE.Vector3();
function occVert(cx, cz, r, y0, y1) {   // does the camera-to-bunny line pass through a vertical column?
  const bx = segB.x - segA.x, bz = segB.z - segA.z, L2 = bx * bx + bz * bz; if (L2 < 1e-4) return false;
  const t = clamp(((cx - segA.x) * bx + (cz - segA.z) * bz) / L2, 0, 1); if (t < 0.02 || t > 0.97) return false;
  const qx = segA.x + bx * t - cx, qz = segA.z + bz * t - cz, y = segA.y + (segB.y - segA.y) * t;
  return qx * qx + qz * qz < r * r && y > y0 && y < y1;
}
function occFlat(cx, cy, cz, rx, rz, rect) {   // does it pass through a flat platform?
  const dy = segB.y - segA.y; if (Math.abs(dy) < 1e-4) return false;
  const t = (cy - segA.y) / dy; if (t < 0.02 || t > 0.97) return false;
  const x = segA.x + (segB.x - segA.x) * t - cx, z = segA.z + (segB.z - segA.z) * t - cz;
  return rect ? Math.abs(x) < rx && Math.abs(z) < rz : (x / rx) ** 2 + (z / rz) ** 2 < 1;
}
export function fadeOccluders(dt, from, to, on) {
  segA.copy(from); segB.copy(to);
  for (const f of FADE) {
    const occ = on && f.test();
    f.fade += ((occ ? 0.22 : 1) - f.fade) * (1 - Math.exp(-dt * 10));
    const see = f.fade < 0.97;
    for (const m of f.mats) { if (m.transparent !== see) { m.transparent = see; m.depthWrite = !see; m.needsUpdate = true; } m.opacity = see ? f.fade : 1; }
  }
}

// ---------- collision view for the tuning panel ----------
let colGroup = null;
export function setColView(on) {
  if (on && !colGroup) {
    colGroup = new THREE.Group(); scene.add(colGroup);
    const lm = new THREE.LineBasicMaterial({color: 0xff2fd0, depthTest: false, transparent: true, opacity: 0.85});
    for (const s of SOLIDS) {
      const g = s.kind === 'cyl' ? new THREE.CylinderGeometry(s.r, s.r, s.h, 20, 1) : new THREE.BoxGeometry(s.hw * 2, s.h, s.hd * 2);
      const l = new THREE.LineSegments(new THREE.EdgesGeometry(g), lm); l.position.set(s.x, s.h / 2, s.z); l.renderOrder = 10; colGroup.add(l);
    }
    for (const p of PLATS) {
      if (p.solid) continue;
      const g = p.kind === 'disc' ? new THREE.CylinderGeometry(p.r, p.r, 0.05, 24, 1) : new THREE.BoxGeometry(p.hw * 2, 0.05, p.hd * 2);
      const l = new THREE.LineSegments(new THREE.EdgesGeometry(g), lm); l.userData.plat = p; l.position.set(p.x, p.y, p.z); l.renderOrder = 10; colGroup.add(l);
    }
  }
  if (colGroup) colGroup.visible = !!on;
}
export function drawColView() { if (colGroup && colGroup.visible) for (const l of colGroup.children) if (l.userData.plat) l.position.y = l.userData.plat.y; }
