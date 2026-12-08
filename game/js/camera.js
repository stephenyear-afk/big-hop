// The third-person camera. It circles the bunny at a set distance; you turn it by dragging (or Q/E).
// Left alone for a moment while you run away from it, it swings in behind you. On the second and third jump,
// and on long falls, it tips up to look down on the bunny so you can see its shadow and where it will land:
// Jumping Flash's look-down, moved from first person to third.
import * as THREE from 'three';
import { G, P, C, input } from './state.js';
import { CFG } from './config.js';
import { camera } from './render.js';
import { floorAt, fadeOccluders } from './world.js';
import { keyTurn } from './input.js';
import { clamp, lerp, angDiff, DEG, REDUCED } from './util.js';

const tgt = new THREE.Vector3(), pos = new THREE.Vector3(), seeTo = new THREE.Vector3();
const PITCH_MIN = -78 * DEG, PITCH_MAX = 5 * DEG;

// a 60-degree view in landscape; tall portrait screens get a wider one so the sides aren't cut too close
export function baseFov() { const a = camera.aspect; return a < 1 ? lerp(74, 60, clamp((a - 0.45) / 0.55, 0, 1)) : 60; }
export function resetCamera(yaw) { C.yaw = yaw; C.pitch = CFG.camPitch * DEG; C.idle = 9; C.tiltA = 0; C.tiltW = 0; C.ty = P.pos.y; C.tyV = 0; }

export function updateCamera(dt, playing) {
  // 1. turning by hand: drag pixels and held keys
  const turn = keyTurn();
  if (input.lookDX || input.lookDY || turn) {
    C.yaw -= input.lookDX * CFG.camSens; C.yaw += turn * 2.2 * dt;
    C.pitch = clamp(C.pitch - input.lookDY * CFG.camSens * 0.8, PITCH_MIN, PITCH_MAX);
    C.idle = 0; input.lookDX = input.lookDY = 0;
  }
  C.idle += dt;
  // 2. swinging in behind you: only while you run away from the camera or diagonally across it, never when
  //    you run toward it or straight sideways (that is you circling an enemy, and a swinging camera would bend your path)
  const sp = Math.hypot(P.vel.x, P.vel.z);
  if (playing && C.idle > CFG.camLazy && sp > 1 && P.dodgeT <= 0 && P.stunT <= 0 && !G.ending) {
    const d = angDiff(C.yaw, Math.atan2(-P.vel.x, -P.vel.z)), w = Math.max(0, Math.cos(d)) ** 2;
    const k = 1 - Math.exp(-dt * 2.2 * w * Math.min(1, sp / CFG.run) * (P.grounded ? 1 : 0.5));
    C.yaw += d * k; C.pitch += (CFG.camPitch * DEG - C.pitch) * k * 0.5;
  }
  // 3. the look-down: on jumps 2 and 3, and when falling fast from high up
  const tilting = playing && CFG.tiltMode > 0 && !P.grounded && (P.tiltT < 0 || (P.vel.y < -9 && P.pos.y - P.floor > 4));
  const want = (P.tiltT < 0 ? P.tiltT : CFG.tiltFall * DEG) * (CFG.tiltMode === 2 ? 0.55 : 1);
  if (tilting) C.tiltA += (want - C.tiltA) * (1 - Math.exp(-dt * 6));
  C.tiltW += ((tilting ? 1 : 0) - C.tiltW) * (1 - Math.exp(-dt * (tilting ? 5 : 6)));
  const pitch = lerp(C.pitch, Math.min(C.pitch, C.tiltA), C.tiltW);
  // 4. what to aim at: the bunny, with the height eased so hops don't jolt the view (but never more than a step behind)
  const k = P.grounded ? 9 : P.vel.y > 0 ? 3.5 : 7;
  C.ty += (P.pos.y - C.ty) * (1 - Math.exp(-dt * k));
  C.ty = clamp(C.ty, P.pos.y - 2.5, P.pos.y + 1.5);
  tgt.set(P.pos.x, C.ty + CFG.camHeight, P.pos.z);
  // 5. where to stand: out along the orbit, further back in portrait, when looking down, and when the flower carries you off
  const dist = CFG.camDist * (camera.aspect < 1 ? 1.25 : 1) * (1 + 0.3 * C.tiltW) * (G.ending === 'win' ? 1.6 : 1);
  const cp = Math.cos(pitch);
  pos.set(tgt.x + Math.sin(C.yaw) * cp * dist, tgt.y - Math.sin(pitch) * dist, tgt.z + Math.cos(C.yaw) * cp * dist);
  const f = floorAt(pos.x, pos.z, pos.y + 0.3); if (f > -1e3) pos.y = Math.max(pos.y, f + 0.35);   // never under the ground
  camera.position.copy(pos);
  if (G.shake > 0) {
    const s = G.shake * (REDUCED ? 0.3 : 1); camera.position.x += (Math.random() - 0.5) * s; camera.position.y += (Math.random() - 0.5) * s;
    G.shake = Math.max(0, G.shake - dt * 2.5);
  }
  camera.lookAt(tgt);
  const fov = baseFov(); if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = fov; camera.updateProjectionMatrix(); }
  // 6. anything standing between the camera and the bunny turns see-through
  seeTo.set(P.pos.x, P.pos.y + 0.6, P.pos.z); fadeOccluders(dt, camera.position, seeTo, playing);
}

// the title screen: a slow circle around the island
export function titleCam(t) {
  const a = t * 0.08;
  camera.position.set(Math.sin(a) * 46, 22 + Math.sin(t * 0.3) * 3, Math.cos(a) * 46);
  camera.lookAt(0, 7, -2);
  const fov = baseFov(); if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = fov; camera.updateProjectionMatrix(); }
  fadeOccluders(1, camera.position, camera.position, false);
}
