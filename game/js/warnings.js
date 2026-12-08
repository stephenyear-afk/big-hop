// Ground warnings: every attack draws its danger zone on the ground before it can hurt.
// One colour means one thing everywhere: red-orange is "this spot is about to be hit".
// Each warning has a faint full shape (where), a brighter fill that grows to the edge (when), and a white flash (now).
import * as THREE from 'three';
import { scene } from './render.js';

const COL = 0xff4a2e, HOT = 0xffffff;
const wm = op => new THREE.MeshBasicMaterial({color: COL, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4});
const flat = g => g.rotateX(-Math.PI / 2);   // lay a flat shape on the ground (its +y becomes -z)
// a pie slice centred on +z: a circle angle of -90 degrees points along +z once laid flat
const PIE = half => flat(new THREE.CircleGeometry(1, 40, -Math.PI / 2 - half, half * 2));
const PIE_EDGE = half => flat(new THREE.RingGeometry(0.92, 1, 40, 1, -Math.PI / 2 - half, half * 2));
const STRIP = flat(new THREE.PlaneGeometry(1, 1)).translate(0, 0, 0.5);   // spans z from 0 to 1
const DISC = flat(new THREE.CircleGeometry(1, 48)), RING = flat(new THREE.RingGeometry(0.92, 1, 64)), WAVE = flat(new THREE.RingGeometry(0.86, 1, 72));

function group() { const g = new THREE.Group(); g.visible = false; scene.add(g); return g; }
function meshes(g, list) { return list.map(([geo, op]) => { const m = new THREE.Mesh(geo, wm(op)); m.renderOrder = 5; g.add(m); return m; }); }
function paint(w, p, t) {
  // p: how far through the warning (0 to 1); in the last third the edge blinks; hot = the strike itself
  const blink = p > 0.66 && !w.isHot ? (Math.sin(t * 40) > 0 ? 1 : 0.35) : 1;
  w.base.material.opacity = w.isHot ? 0.5 : 0.18;
  w.fill.material.opacity = w.isHot ? 0.6 : 0.24 + 0.22 * p;
  w.edge.material.opacity = 0.95 * blink;
  for (const m of [w.base, w.fill, w.edge]) m.material.color.setHex(w.isHot ? HOT : COL);
}

// the ninja's kick: an arc in front of it, radius R, spread 2 x half (radians)
export function makeArc(R, half) {
  const g = group(), [base, fill, edge] = meshes(g, [[PIE(half), 0.18], [PIE(half), 0.3], [PIE_EDGE(half), 0.9]]);
  base.scale.set(R, 1, R); edge.scale.set(R, 1, R);
  const w = {g, base, fill, edge, R, half, isHot: false,
    show(x, y, z, yaw) { g.position.set(x, y + 0.04, z); g.rotation.y = yaw; g.visible = true; },
    set(p, t, hot) { w.isHot = !!hot; const s = hot ? R : Math.max(0.05, p) * R; fill.scale.set(s, 1, s); paint(w, p, t); },
    hide() { g.visible = false; }};
  return w;
}
// the frog's tongue: a strip W wide and L long, starting at the frog and pointing along yaw
export function makeLine(W) {
  const g = group(), [base, fill, edge] = meshes(g, [[STRIP, 0.18], [STRIP, 0.3], [STRIP, 0.9]]);
  const edge2 = new THREE.Mesh(STRIP, edge.material); edge2.renderOrder = 5; g.add(edge2);
  const w = {g, base, fill, edge, W, L: 10, isHot: false,
    show(x, y, z, yaw, L) { w.L = L; g.position.set(x, y + 0.04, z); g.rotation.y = yaw; base.scale.set(W, 1, L); edge.scale.set(0.09, 1, L); edge2.scale.set(0.09, 1, L); edge.position.x = -W / 2; edge2.position.x = W / 2; g.visible = true; },
    set(p, t, hot) { w.isHot = !!hot; fill.scale.set(W, 1, Math.max(0.02, hot ? 1 : p) * w.L); paint(w, p, t); },
    hide() { g.visible = false; }};
  return w;
}
// the grasshopper's landing spot: a circle of radius R that fills in as it falls
export function makeCircle(R) {
  const g = group(), [base, fill, edge] = meshes(g, [[DISC, 0.18], [DISC, 0.3], [RING, 0.9]]);
  base.scale.set(R, 1, R); edge.scale.set(R, 1, R);
  const w = {g, base, fill, edge, R, isHot: false,
    show(x, y, z) { g.position.set(x, y + 0.04, z); g.visible = true; },
    move(x, z) { g.position.x = x; g.position.z = z; },
    set(p, t, hot) { w.isHot = !!hot; const s = hot ? R : Math.max(0.05, p) * R; fill.scale.set(s, 1, s); paint(w, p, t); },
    hide() { g.visible = false; }};
  return w;
}
// the shockwave after a landing: a ring that runs outward along the ground; jump over it
export function makeWave() {
  const g = group(), m = new THREE.Mesh(WAVE, wm(0.85)); m.renderOrder = 5; g.add(m);
  return {g, show(x, y, z) { g.position.set(x, y + 0.05, z); g.visible = true; }, set(r, a) { m.scale.set(r, 1, r); m.material.opacity = a; m.material.color.setHex(a > 0.6 ? HOT : COL); }, hide() { g.visible = false; }};
}
