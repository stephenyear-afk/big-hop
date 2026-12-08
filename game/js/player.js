// The bunny: running, the triple jump, the dodge, landing, getting hit, falling off, and how it looks doing it.
import * as THREE from 'three';
import { G, P, input } from './state.js';
import { CFG, jumpV } from './config.js';
import { scene, blob, GEO, decal, add } from './render.js';
import { makeBunny, PAL_P } from './models.js';
import { floorAt, pushOut, lastSup } from './world.js';
import { SFX } from './audio.js';
import { emit, dust, sparks } from './particles.js';
import { clamp, lerp, smooth, rand, angLerp, TAU, DEG, REDUCED } from './util.js';
import { contacts, defeat, escapeDir } from './enemies.js';
import { floatText, shake } from './hud.js';

export const BUN = makeBunny(PAL_P, false); scene.add(BUN.root);
const pShadow = blob(0.5);
const reticle = add(scene, GEO.ring, decal(0xffffff, 0.6), null, [0.55, 0.55, 1], 0, [-Math.PI / 2, 0, 0]); reticle.visible = false;
export let landCache = null;

function approach(v, wx, wz, step) { const dx = wx - v.x, dz = wz - v.z, d = Math.hypot(dx, dz); if (d <= step) { v.x = wx; v.z = wz; } else { v.x += dx / d * step; v.z += dz / d * step; } }

export function stepPlayer(dt) {
  if (G.ending === 'win') {     // the warp flower lifts you up and away
    P.vel.set(0, 5 + (1.8 - G.endT) * 9, 0); P.pos.addScaledVector(P.vel, dt); P.face += dt * 2.4; P.grounded = false; P.tiltT = -60 * DEG; return;
  }
  P.coyote -= dt; P.buf -= dt; P.invT -= dt; P.stunT -= dt; P.iframeT -= dt; P.dodgeCD -= dt;
  const ctrl = P.stunT <= 0 && !G.ending;
  if (input.jumpPressed) { P.buf = CFG.buffer; input.jumpPressed = false; }
  if (input.dodgePressed) { input.dodgePressed = false; if (ctrl && P.dodgeCD <= 0 && (P.grounded || P.airDodge)) startDodge(); }
  const wx = ctrl ? input.wx : 0, wz = ctrl ? input.wz : 0, m = Math.hypot(wx, wz);
  if (P.dodgeT > 0) {
    P.dodgeT -= dt; P.vel.x = P.dodgeDir.x * CFG.dodgeSpeed; P.vel.z = P.dodgeDir.z * CFG.dodgeSpeed;
    if (P.dodgeT <= 0) { const s = CFG.run * 1.05; P.vel.x = P.dodgeDir.x * s; P.vel.z = P.dodgeDir.z * s; }
  } else if (P.grounded) approach(P.vel, wx * CFG.run, wz * CFG.run, (m > 0.05 ? CFG.gAcc : CFG.gDec) * dt);
  else if (m > 0.05) approach(P.vel, wx * CFG.run, wz * CFG.run, CFG.aAcc * dt);
  if (!P.grounded && P.coyote <= 0 && P.jumps === 0) P.jumps = 1;     // walked off an edge: the ground jump is spent
  if (ctrl && P.buf > 0) { const k = P.grounded || P.coyote > 0 ? 0 : P.jumps < 3 ? P.jumps : -1; if (k >= 0) doJump(k); }
  const vy0 = P.vel.y;
  if (!P.grounded) {
    if (P.dodgeT > 0) P.vel.y = Math.max(P.vel.y, 0) * 0.85;          // an air dodge hangs for a moment
    else P.vel.y = Math.max(P.vel.y - CFG.g * (P.vel.y < 0 ? CFG.fallMul : 1) * dt, -CFG.maxFall);
  }
  const prevY = P.pos.y, prevX = P.pos.x, prevZ = P.pos.z;
  // height moves by the average of the old and new vertical speed: exact under steady gravity, so a 4 m jump peaks at 4 m
  P.pos.x += P.vel.x * dt; P.pos.z += P.vel.z * dt; P.pos.y += (vy0 + P.vel.y) / 2 * dt;
  if (P.dodgeT > 0 && P.grounded && floorAt(P.pos.x, P.pos.z, P.pos.y + CFG.step) < P.pos.y - 0.35) {
    P.pos.x = prevX; P.pos.z = prevZ; P.vel.x = P.vel.z = 0; P.dodgeT = 0;   // a ground dodge stops at the edge instead of throwing you off
  }
  pushOut(P, prevY, P.grounded, CFG.R);
  contacts(stomp);
  if (P.grounded) {
    const f = floorAt(P.pos.x, P.pos.z, P.pos.y + CFG.step);
    if (f < P.pos.y - 0.35) { P.grounded = false; P.coyote = CFG.coyote; P.on = null; P.fromY = P.pos.y; }
    else { P.pos.y = f; P.vel.y = 0; P.on = lastSup; }
  } else if (P.vel.y <= 0) {
    const f = floorAt(P.pos.x, P.pos.z, prevY + 0.01);
    if (P.pos.y <= f) { P.on = lastSup; land(f); }
  }
  P.floor = floorAt(P.pos.x, P.pos.z, P.pos.y + 0.01);
  if (P.grounded && !(P.on && P.on.bob)) {          // remember a safe spot to come back to after a fall
    P.safeT += dt;
    if (P.safeT > 0.4) {
      const p = P.on, cx = p ? p.x : 0, cz = p ? p.z : 0, inset = p ? 0.6 : 1.6, d = Math.hypot(P.pos.x - cx, P.pos.z - cz);
      const lim = p ? (p.kind === 'disc' ? p.r : Math.min(p.hw, p.hd)) - inset : CFG.islandR - inset, k = d > lim && d > 0 ? lim / d : 1;
      P.safe.set(cx + (P.pos.x - cx) * k, P.pos.y, cz + (P.pos.z - cz) * k);
    }
  } else P.safeT = 0;
  if (P.pos.y < CFG.voidY) fellOff();
}
export function doJump(k) {
  if (P.dodgeT > 0) { P.dodgeT = 0; const s = Math.hypot(P.vel.x, P.vel.z), cap = CFG.run * 1.25; if (s > cap) { P.vel.x *= cap / s; P.vel.z *= cap / s; } }
  P.vel.y = jumpV(k); P.jumps = k + 1; if (k === 0) P.fromY = P.pos.y;
  P.grounded = false; P.coyote = 0; P.buf = 0; P.on = null; P.sqV += 7;
  P.tiltT = k === 1 ? CFG.tilt2 * DEG : k === 2 ? CFG.tilt3 * DEG : 0;
  SFX.jump(k);
  if (k === 0) dust(P.pos.x, P.pos.y, P.pos.z, 6, 1.6);
  else for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; emit(P.pos.x, P.pos.y - 0.1, P.pos.z, Math.cos(a) * 3, -2, Math.sin(a) * 3, 0.4, 0.16, 0xffffff, -1, 3, 0); }
}
function land(f) {
  const impact = -P.vel.y, k = clamp(impact / 25, 0.1, 1);
  P.pos.y = f; P.vel.y = 0; P.grounded = true; P.jumps = 0; P.tiltT = 0; P.airDodge = true; P.sqV -= 4 + 9 * k;
  SFX.land(k); if (impact > 12) dust(P.pos.x, f, P.pos.z, 10 + Math.round(8 * k), 2 + 3 * k);
}
// no stick held: the dodge slips out of the most urgent warning, or steps back
function dodgeAim() {
  const reach = CFG.dodgeSpeed * CFG.dodgeTime;
  const onFloor = (ux, uz) => !P.grounded || [0.35, 0.7, 1].every(f => floorAt(P.pos.x + ux * reach * f, P.pos.z + uz * reach * f, P.pos.y + CFG.step) >= P.pos.y - 0.35);
  return escapeDir(reach, onFloor) || [-Math.sin(P.face), -Math.cos(P.face)];
}
export function startDodge() {
  const m = Math.hypot(input.wx, input.wz);
  let [dx, dz] = m > 0.2 ? [input.wx, input.wz] : dodgeAim();
  const n = Math.hypot(dx, dz) || 1; P.dodgeDir.set(dx / n, 0, dz / n);
  P.dodgeT = CFG.dodgeTime; P.dodgeCD = CFG.dodgeCD; P.iframeT = CFG.iframes; P.spin = 1;
  if (!P.grounded) { P.airDodge = false; P.vel.y = Math.max(0, P.vel.y * 0.3); }
  SFX.dash();
  for (let i = 0; i < 6; i++) emit(P.pos.x, P.pos.y + 0.45, P.pos.z, -P.dodgeDir.x * rand(2, 5), rand(0, 1), -P.dodgeDir.z * rand(2, 5), 0.35, rand(0.12, 0.2), 0xdff4ff, 0, 4, 0);
}
function stomp(e) {
  G.stomps += 1; defeat(e);
  P.vel.y = Math.sqrt(2 * CFG.g * CFG.stompBounce); P.jumps = 1; P.tiltT = 0; P.pos.y = Math.max(P.pos.y, e.y + 0.9); P.airDodge = true;
  SFX.stomp(); floatText(['Boing!', 'Squish!', 'Stomp!'][G.stomps % 3], e.x, e.y + 1.4, e.z, 'stomp', 0.8, 1.4);
}
// a warned attack connected: lose a heart, get knocked away from (x, z)
export function hurtPlayer(x, z, kind) {
  P.hearts -= 1; G.hits += 1; G.hitBy[kind] = (G.hitBy[kind] || 0) + 1; P.invT = CFG.inv; P.stunT = CFG.stun; P.dodgeT = 0;
  let dx = P.pos.x - x, dz = P.pos.z - z, d = Math.hypot(dx, dz);
  if (d < 0.05) { const a = Math.random() * TAU; dx = Math.cos(a); dz = Math.sin(a); d = 1; }
  const push = kind === 'wave' ? 6 : 8;
  P.vel.set(dx / d * push, Math.max(P.vel.y, 0) * 0.3 + Math.sqrt(2 * CFG.g * 1.4), dz / d * push); P.grounded = false; P.jumps = 1; P.on = null; P.fromY = P.pos.y;
  G.hitStop = 0.08; shake(0.5);
  sparks(P.pos.x, P.pos.y + 0.5, P.pos.z, 16, 0xffe14d, 6);
  floatText({kick: 'WHAM!', tongue: 'SLURP!', drop: 'THUD!', wave: 'BOOM!'}[kind] || 'Ouch!', P.pos.x, P.pos.y + 1.4, P.pos.z, 'hit', 0.9, 1.2);
  SFX.hit(); try { navigator.vibrate?.(60); } catch (err) { /* no vibration here */ }
  if (P.hearts <= 0) { G.ending = 'ko'; G.endT = 1.2; SFX.ko(); }
}
function fellOff() {
  G.falls += 1; SFX.fall();
  P.pos.copy(P.safe); P.vel.set(0, 0, 0); P.grounded = false; P.jumps = 1; P.tiltT = 0;
  if (!G.invincible) P.hearts -= 1; P.invT = 1.5;
  floatText('Whoops!', P.pos.x, P.pos.y + 1.6, P.pos.z, 'hit', 0.9, 1.2);
  if (P.hearts <= 0) { G.ending = 'ko'; G.endT = 1.2; SFX.ko(); }
}
export function predictLanding() {
  let x = P.pos.x, y = P.pos.y, z = P.pos.z, vy = P.vel.y; const vx = P.vel.x, vz = P.vel.z, dt = 1 / 30;
  for (let t = dt; t < 6; t += dt) {
    const py = y, v0 = vy; vy = Math.max(vy - CFG.g * (vy < 0 ? CFG.fallMul : 1) * dt, -CFG.maxFall); x += vx * dt; y += (v0 + vy) / 2 * dt; z += vz * dt;
    if (vy <= 0) { const f = floorAt(x, z, py + 0.01); if (y <= f) return {x, y: f, z, t}; }
    if (y < CFG.voidY) return null;
  }
  return null;
}
export function resetPlayerLook() { P.sq = P.sqV = P.ear = P.earV = P.spin = P.tumble = P.hop = 0; landCache = null; }

// ---------- how the bunny looks ----------
export function drawPlayer(dt, playing) {
  const R = BUN, sp = Math.hypot(P.vel.x, P.vel.z);
  landCache = playing && !P.grounded ? predictLanding() : null;
  R.root.position.copy(P.pos);
  let bob = 0;
  if (P.grounded && sp > 0.6 && P.dodgeT <= 0) { P.hop += dt * (7 + sp * 1.2); bob = Math.abs(Math.sin(P.hop)) * 0.14 * Math.min(1, sp / 4); } else P.hop = 0;
  if (sp > 0.4 && P.stunT <= 0 && P.dodgeT <= 0 && G.ending !== 'win') P.face = angLerp(P.face, Math.atan2(P.vel.x, P.vel.z), 1 - Math.exp(-dt * 14));
  if (P.dodgeT > 0) P.face = Math.atan2(P.dodgeDir.x, P.dodgeDir.z);
  P.spin = Math.max(0, P.spin - dt / Math.max(0.05, CFG.dodgeTime));
  R.root.rotation.y = P.face + (P.spin > 0 ? (1 - P.spin) * TAU : 0);
  P.sqV += (-P.sq * 260 - P.sqV * 15) * dt; P.sq += P.sqV * dt;
  const s = clamp(P.sq, -0.42, 0.42);
  R.body.scale.set(1 - s * 0.45, 1 + s, 1 - s * 0.45);
  R.body.position.y = 0.4 * (1 + s) + bob;
  const tgt = P.grounded ? (sp > 0.6 ? -0.3 - Math.abs(Math.sin(P.hop)) * 0.3 : 0.06) : clamp(-P.vel.y * 0.03, -1.1, 0.75);
  P.earV += ((tgt - P.ear) * 150 - P.earV * 9) * dt; P.ear += P.earV * dt;
  R.ears[0].rotation.x = R.ears[1].rotation.x = P.ear;
  if (P.stunT > 0) { P.tumble += dt * 15; R.body.rotation.x = P.tumble; }
  else { P.tumble = 0; R.body.rotation.x = P.grounded ? Math.min(sp / CFG.run, 1) * 0.18 : clamp(P.vel.y * -0.006, -0.25, 0.25); }
  R.root.visible = !(P.invT > 0 && playing && Math.floor(P.invT * 14) % 2 === 0);
  const h = P.pos.y - P.floor, ss = lerp(0.55, 0.3, smooth(0, 12, h));
  pShadow.visible = P.floor > -1e3; pShadow.position.set(P.pos.x, P.floor + 0.025, P.pos.z); pShadow.scale.set(ss, ss, 1);
  reticle.visible = !!(landCache && h > 1.5);
  if (reticle.visible) reticle.position.set(landCache.x, landCache.y + 0.03, landCache.z);
}
