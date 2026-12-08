// Puffs, sparks and dust: up to 240 small balls in one draw call, each living a fraction of a second.
import * as THREE from 'three';
import { scene, GEO, grad, tmpCol } from './render.js';
import { TAU, rand } from './util.js';

const PN = 240;
const parts = new THREE.InstancedMesh(GEO.ico1, new THREE.MeshToonMaterial({color: 0xffffff, gradientMap: grad}), PN);
parts.frustumCulled = false; scene.add(parts);
const PA = {}; for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz', 'life', 'max', 'size', 'grav', 'drag']) PA[k] = new Float32Array(PN); PA.kind = new Uint8Array(PN);
const _m = new THREE.Matrix4(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
for (let i = 0; i < PN; i++) { parts.setMatrixAt(i, ZERO); parts.setColorAt(i, tmpCol.setHex(0xffffff)); }
let pHead = 0;
export function emit(x, y, z, vx, vy, vz, life, size, color, grav, drag, kind) {
  const i = pHead; pHead = (pHead + 1) % PN;
  PA.x[i] = x; PA.y[i] = y; PA.z[i] = z; PA.vx[i] = vx; PA.vy[i] = vy; PA.vz[i] = vz; PA.life[i] = PA.max[i] = life; PA.size[i] = size; PA.grav[i] = grav; PA.drag[i] = drag; PA.kind[i] = kind;
  parts.setColorAt(i, tmpCol.setHex(color));
}
export function puff(x, y, z, n, color, spd) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = spd * (0.4 + Math.random() * 0.6); emit(x, y, z, Math.cos(a) * s, 0.4 + Math.random() * spd * 0.5, Math.sin(a) * s, rand(0.45, 0.8), rand(0.18, 0.34), color, -1.2, 3.5, 0); } }
export function sparks(x, y, z, n, color, spd) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, u = Math.random() * 2 - 1, r = Math.sqrt(1 - u * u), s = spd * (0.5 + Math.random() * 0.5); emit(x, y, z, Math.cos(a) * r * s, u * s + 2, Math.sin(a) * r * s, rand(0.4, 0.7), rand(0.06, 0.12), color, 9, 1, 1); } }
export function dust(x, y, z, n, spd) { for (let i = 0; i < n; i++) { const a = i / n * TAU + Math.random() * 0.4; emit(x + Math.cos(a) * 0.3, y + 0.08, z + Math.sin(a) * 0.3, Math.cos(a) * spd, 0.5, Math.sin(a) * spd, rand(0.3, 0.5), rand(0.11, 0.2), 0xf1e4cc, -0.4, 5, 0); } }
export function drawParticles(dt) {
  for (let i = 0; i < PN; i++) {
    if (PA.life[i] <= 0) continue;
    PA.life[i] -= dt;
    if (PA.life[i] <= 0) { parts.setMatrixAt(i, ZERO); continue; }
    const dr = Math.exp(-PA.drag[i] * dt);
    PA.vx[i] *= dr; PA.vz[i] *= dr; PA.vy[i] = PA.vy[i] * dr - PA.grav[i] * dt;
    PA.x[i] += PA.vx[i] * dt; PA.y[i] += PA.vy[i] * dt; PA.z[i] += PA.vz[i] * dt;
    const t = 1 - PA.life[i] / PA.max[i];
    const s = PA.kind[i] === 0 ? PA.size[i] * Math.sin(Math.PI * Math.min(1, 0.15 + t * 0.85)) : PA.size[i] * (1 - t * t);
    _m.makeScale(s, s, s); _m.setPosition(PA.x[i], PA.y[i], PA.z[i]); parts.setMatrixAt(i, _m);
  }
  parts.instanceMatrix.needsUpdate = true; parts.instanceColor.needsUpdate = true;
}
