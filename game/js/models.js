// Characters, built from toon-shaded balls and capsules with ink outlines. Every model faces +z.
import * as THREE from 'three';
import { add, GEO } from './render.js';

export const PAL_P = {fur: 0xfbf5ec, belly: 0xffffff, tail: 0xffffff, nose: 0xff7aa2, inner: 0xffb0c6, eye: 0x2a2140};
export const PAL_N = {fur: 0x2c2e42, belly: 0x3c3f58, tail: 0x3c3f58, nose: 0x14151e, inner: 0x8c2c3f, band: 0xe8392e};

// the bunny (and, with ninja = true, the ninja bunny with a headband and a kicking leg)
export function makeBunny(pal, ninja) {
  const root = new THREE.Group(), body = new THREE.Group(); body.position.y = 0.4; root.add(body);
  const C = -0.4; // body pivot sits at the belly so tumbles spin around the middle
  add(body, GEO.ball, pal.fur, [0, 0.36 + C, 0], [0.33, 0.35, 0.38], 0.07);
  add(body, GEO.ball, pal.belly, [0, 0.33 + C, 0.2], [0.21, 0.22, 0.15]);
  add(body, GEO.ball, pal.tail, [0, 0.34 + C, -0.38], [0.12, 0.12, 0.12], 0.18);
  for (const s of [-1, 1]) add(body, GEO.ball, pal.fur, [s * 0.17, 0.06 + C, 0.08], [0.1, 0.07, 0.2], 0.2);
  for (const s of [-1, 1]) add(body, GEO.ball, pal.fur, [s * 0.13, 0.27 + C, 0.28], [0.07, 0.075, 0.08], 0.22);
  const head = new THREE.Group(); head.position.set(0, 0.71 + C, 0.1); body.add(head);
  add(head, GEO.ball, pal.fur, [0, 0, 0], [0.26, 0.24, 0.25], 0.08);
  add(head, GEO.ball, pal.belly, [0, -0.075, 0.165], [0.13, 0.09, 0.1]);
  add(head, GEO.ball, pal.nose, [0, -0.025, 0.25], [0.035, 0.028, 0.03]);
  const ears = [-1, 1].map(s => {
    const piv = new THREE.Group(); piv.position.set(s * 0.1, 0.15, -0.03); piv.rotation.z = -s * 0.2; head.add(piv);
    add(piv, GEO.ear, pal.fur, [0, 0.21, 0], [1, 1, 0.72], 0.12);
    add(piv, GEO.ear, pal.inner, [0, 0.21, 0.035], [0.55, 0.85, 0.4]);
    return piv;
  });
  const r = {root, body, head, ears};
  if (ninja) {
    for (const s of [-1, 1]) {
      add(head, GEO.ball, 0xffffff, [s * 0.1, 0.035, 0.2], [0.058, 0.042, 0.03]);
      add(head, GEO.ballLo, 0x14151e, [s * 0.09, 0.03, 0.226], [0.022, 0.024, 0.01]);
      add(head, GEO.box, 0x14151e, [s * 0.1, 0.09, 0.212], [0.1, 0.022, 0.02], 0, [0, 0, s * 0.38]);
    }
    add(head, GEO.band, pal.band, [0, 0.075, 0], [0.258, 0.248, 0.3], 0, [Math.PI / 2 - 0.12, 0, 0]);
    r.rib = new THREE.Group(); r.rib.position.set(0, 0.07, -0.24); head.add(r.rib);
    for (const s of [-1, 1]) add(r.rib, GEO.box, pal.band, [s * 0.035, 0, -0.14], [0.05, 0.016, 0.28], 0, [0, s * 0.3, 0]);
    add(body, GEO.band, pal.band, [0, 0.31 + C, 0], [0.335, 0.385, 0.4], 0, [Math.PI / 2, 0, 0]);
    r.legPiv = new THREE.Group(); r.legPiv.position.set(0.17, 0.3 + C, 0); body.add(r.legPiv);
    r.legIn = new THREE.Group(); r.legPiv.add(r.legIn);
    add(r.legIn, GEO.leg, pal.fur, [0, -0.28, 0], null, 0.14);
    add(r.legIn, GEO.ball, pal.fur, [0, -0.57, 0.05], [0.13, 0.1, 0.21], 0.16);
    add(r.legIn, GEO.ball, pal.band, [0, -0.47, 0], [0.105, 0.03, 0.105]);
  } else {
    for (const s of [-1, 1]) {
      add(head, GEO.ball, pal.eye, [s * 0.105, 0.035, 0.195], [0.046, 0.062, 0.035]);
      add(head, GEO.ballLo, 0xffffff, [s * 0.105 + 0.016, 0.062, 0.226], [0.016, 0.016, 0.01]);
      add(head, GEO.ballLo, 0xffb3c8, [s * 0.16, -0.05, 0.16], [0.04, 0.025, 0.02]);
    }
    add(body, GEO.band, 0x2f80ff, [0, 0.6 + C, 0.01], [0.265, 0.275, 0.6], 0, [Math.PI / 2, 0, 0]);
    add(body, GEO.box, 0x2f80ff, [0.08, 0.52 + C, -0.25], [0.07, 0.03, 0.22], 0, [0.5, 0.25, 0]);
  }
  return r;
}

// a placeholder frog, about a metre across, with a throat sac that swells before it lashes its tongue
export function makeFrog() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const green = 0x58b947, dark = 0x3f8f35, belly = 0xd9f0a8;
  add(body, GEO.ball, green, [0, 0.38, 0], [0.55, 0.36, 0.6], 0.05);
  add(body, GEO.ball, belly, [0, 0.3, 0.22], [0.42, 0.24, 0.4]);
  for (const s of [-1, 1]) {
    add(body, GEO.ball, green, [s * 0.27, 0.68, 0.22], [0.17, 0.17, 0.17], 0.08);
    add(body, GEO.ball, 0xffffff, [s * 0.29, 0.72, 0.32], [0.11, 0.11, 0.08]);
    add(body, GEO.ballLo, 0x1a1a24, [s * 0.3, 0.72, 0.38], [0.05, 0.07, 0.03]);
    add(body, GEO.ball, dark, [s * 0.5, 0.2, -0.15], [0.18, 0.16, 0.36], 0.08);
    add(body, GEO.ball, dark, [s * 0.58, 0.05, 0.12], [0.12, 0.05, 0.3]);
    add(body, GEO.ball, green, [s * 0.32, 0.1, 0.42], [0.08, 0.12, 0.08]);
    add(body, GEO.ball, dark, [s * 0.34, 0.03, 0.5], [0.11, 0.035, 0.12]);
  }
  add(body, GEO.box, 0x2a3f22, [0, 0.42, 0.57], [0.5, 0.02, 0.02]);
  for (const [x, z, r] of [[0.2, -0.2, 0.09], [-0.15, -0.3, 0.07], [0.02, 0.02, 0.06]]) add(body, GEO.ballLo, dark, [x, 0.71, z], [r, 0.03, r]);
  const sac = add(body, GEO.ball, 0xff9bc0, [0, 0.27, 0.45], [0.22, 0.17, 0.16]);
  const tongue = new THREE.Group(); tongue.position.set(0, 0.4, 0.55); root.add(tongue);
  const tube = add(tongue, GEO.cyl, 0xff6f9f, [0, 0, 0.5], [0.07, 1, 0.07], 0, [Math.PI / 2, 0, 0]);
  const tip = add(tongue, GEO.ball, 0xff4f88, [0, 0, 1], [0.17, 0.14, 0.17], 0.1);
  tongue.visible = false;
  return {root, body, sac, tongue, tube, tip};
}

// a placeholder grasshopper, about 2 m long, with big folded hind legs for the leap
export function makeGrasshopper() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const lime = 0x8fd14f, dark = 0x5f9a2e, yellow = 0xe6e15a;
  add(body, GEO.ball, lime, [0, 0.75, -0.45], [0.32, 0.3, 0.75], 0.05);
  add(body, GEO.ball, lime, [0, 0.85, 0.35], [0.3, 0.32, 0.35], 0.05);
  const head = new THREE.Group(); head.position.set(0, 1.0, 0.75); body.add(head);
  add(head, GEO.ball, lime, [0, 0, 0], [0.24, 0.3, 0.26], 0.06);
  for (const s of [-1, 1]) {
    add(head, GEO.ball, 0x3a2a1a, [s * 0.2, 0.08, 0.06], [0.09, 0.13, 0.11]);
    const ant = new THREE.Group(); ant.position.set(s * 0.08, 0.25, 0.1); ant.rotation.set(-0.9, 0, s * 0.35); head.add(ant);
    add(ant, GEO.cyl, dark, [0, 0.45, 0], [0.015, 0.9, 0.015]);
  }
  add(head, GEO.box, 0x3d5a22, [0, -0.2, 0.16], [0.14, 0.05, 0.08]);
  for (const s of [-1, 1]) add(body, GEO.ball, dark, [s * 0.12, 1.02, -0.35], [0.14, 0.04, 0.85], 0, [0.1, s * 0.08, 0]);
  const legs = [];
  for (const s of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(s * 0.3, 0.8, -0.05); body.add(hip);
    add(hip, GEO.ball, yellow, [0, 0.25, -0.35], [0.12, 0.16, 0.5], 0.06, [0.5, 0, 0]);
    const shin = new THREE.Group(); shin.position.set(0, 0.48, -0.75); hip.add(shin);
    add(shin, GEO.cyl, dark, [0, -0.4, 0.1], [0.05, 0.85, 0.05], 0, [0.25, 0, 0]);
    add(shin, GEO.ball, dark, [0, -0.83, 0.22], [0.08, 0.04, 0.16]);
    legs.push({hip, shin});
  }
  for (const s of [-1, 1]) for (const [z, a] of [[0.45, 0.4], [0.2, 0.0]]) { const lg = new THREE.Group(); lg.position.set(s * 0.22, 0.75, z); lg.rotation.set(a, 0, s * 0.5); body.add(lg); add(lg, GEO.cyl, dark, [0, -0.35, 0], [0.035, 0.7, 0.035]); }
  return {root, body, head, legs};
}
