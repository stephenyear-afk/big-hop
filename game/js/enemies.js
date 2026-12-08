// Enemies and their attacks. Each kind teaches one dodge, announced by a shape on the ground:
//   ninja bunny   kick      an ARC in front of it          sidestep, or hop over (it only hits low)
//   frog          tongue    a LINE toward where you stood   step off the line, or hop over
//   grasshopper   drop      a CIRCLE that follows you, then locks; the landing sends out a ring you jump over
// Fairness rules: no hit without a warning first; at most CFG.tokens enemies attack at once (an attack needs a
// token, like DOOM 2016's demons); with beat sync on, every strike lands on a beat of the music.
import { G, P } from './state.js';
import { CFG } from './config.js';
import { scene, blob } from './render.js';
import { makeBunny, PAL_N, makeFrog, makeGrasshopper } from './models.js';
import { makeArc, makeLine, makeCircle, makeWave } from './warnings.js';
import { SOLIDS, BRIDGE, floorAt } from './world.js';
import { SFX, nextBeat } from './audio.js';
import { puff, sparks, dust, emit } from './particles.js';
import { clamp, lerp, smooth, rand, angLerp, angDiff, TAU, cubicOut, backOut } from './util.js';
import { hurtPlayer } from './player.js';
import { floatText, tipOnce, shake } from './hud.js';

export const ARC_R = 2.6, ARC_HALF = 1.75, LINE_W = 1.0, DROP_R = 2.6, WAVE_MAX = 10, WAVE_T = 0.8;
export const ENEMIES = [];
export const TOK = {used: 0};
function take(e) { if (e.token) return true; if (TOK.used >= CFG.tokens) return false; TOK.used++; e.token = true; G.attacks++; return true; }
function free(e) { if (e.token) { e.token = false; TOK.used = Math.max(0, TOK.used - 1); } }
// when the strike lands: at least `warn` seconds from now, then on the next beat if beat sync is on
function strikeAt(warn) { const t = G.simT + Math.max(CFG.warnMin, warn); return CFG.beatSync ? nextBeat(t) : t; }
const canHit = () => P.invT <= 0 && P.iframeT <= 0 && !G.invincible && !G.ending;
function dodgedIt(e) {
  G.dodged += 1; SFX.dodged();
  floatText(['Dodged!', 'Nope!', 'Too slow!', 'Missed me!'][G.dodged % 4], P.pos.x, P.pos.y + 1.5, P.pos.z, 'dodge', 0.8, 1.6);
}

// ---------- the cast ----------
const NINJA_AT = [[8, 4, 4], [-12, -11, 3.5], [6, -22, 3], [-19, 12, 4], [17, 2, 3.4, BRIDGE]];
const FROG_AT = [[-1.5, 0.5, Math.PI], [-25, -4, Math.PI / 2]];
const HOPPER_AT = [[24, -2]];
for (const [x, z, R, sup] of NINJA_AT) {
  const m = makeBunny(PAL_N, true); scene.add(m.root);
  ENEMIES.push({kind: 'ninja', m, home: {x, z}, R, sup: sup || null, patrol: !!sup, x, z, y: sup ? sup.y : 0, face: 0, leg: 1,
    state: sup ? 'patrol' : 'wander', t: 0, tx: x, tz: z, hop: 0, hopV: 0, legT: Math.random() * 9, alive: true, deadT: 0,
    shadow: blob(0.45), warn: makeArc(ARC_R, ARC_HALF), token: false});
}
for (const [x, z, face] of FROG_AT) {
  const m = makeFrog(); scene.add(m.root);
  ENEMIES.push({kind: 'frog', m, home: {x, z}, x, z, y: 0, face, homeFace: face, state: 'idle', t: 0, cd: 1, tl: 0, aim: face, len: 8, hop: 0, hopV: 0,
    alive: true, deadT: 0, shadow: blob(0.6), warn: makeLine(LINE_W), token: false});
}
for (const [x, z] of HOPPER_AT) {
  const m = makeGrasshopper(); scene.add(m.root);
  ENEMIES.push({kind: 'hopper', m, home: {x, z}, x, z, y: 0, base: 0, face: -Math.PI / 2, state: 'idle', t: 0, cd: 2, vx: 0, vz: 0, vy: 0, hopT: 1,
    alive: true, deadT: 0, shadow: blob(0.9), warn: makeCircle(DROP_R), wave: makeWave(), token: false});
}

export function resetEnemies() {
  TOK.used = 0;
  for (const e of ENEMIES) {
    Object.assign(e, {x: e.home.x, z: e.home.z, alive: true, deadT: 0, t: 0, token: false, hop: 0, hopV: 0});
    e.warn.hide();
    if (e.kind === 'ninja') { e.state = e.patrol ? 'patrol' : 'wander'; e.y = e.sup ? e.sup.y : 0; e.tx = e.x; e.tz = e.z; e.leg = 1; }
    if (e.kind === 'frog') { e.state = 'idle'; e.cd = 1; e.tl = 0; e.face = e.homeFace; e.y = 0; }
    if (e.kind === 'hopper') { e.state = 'idle'; e.cd = 2; e.y = 0; e.vx = e.vz = e.vy = 0; e.hopT = 1; e.wave.hide(); }
  }
}

// ---------- who is in danger: used for the hit tests and by the dodge button's aim assist ----------
export function inArc(e, x, z, y) {
  const dx = x - e.x, dz = z - e.z, d = Math.hypot(dx, dz), dy = y - e.y;
  if (d > ARC_R + CFG.R || dy > 1.0 || dy < -0.6) return false;
  return d < 0.4 || Math.abs(angDiff(e.face, Math.atan2(dx, dz))) <= ARC_HALF + CFG.R / Math.max(d, 0.5);
}
export function inLine(e, x, z, y, L) {
  const ux = Math.sin(e.aim), uz = Math.cos(e.aim), px = x - (e.x + ux * 0.5), pz = z - (e.z + uz * 0.5);
  const along = px * ux + pz * uz, side = Math.abs(px * uz - pz * ux), dy = y - e.y;
  return along > -0.3 && along < L + CFG.R && side < LINE_W / 2 + CFG.R && dy > -0.6 && dy < 1.4;
}
const inCircle = (e, x, z, y) => Math.hypot(x - e.cx, z - e.cz) < DROP_R + CFG.R && y < floorAt(e.cx, e.cz, 0.5) + 1.4;
// the warnings now on the ground that cover (x, z, y), soonest first
export function threatsAt(x, z, y) {
  const out = [];
  for (const e of ENEMIES) {
    if (!e.alive || e.off) continue;
    if (e.kind === 'ninja' && e.state === 'windup' && inArc(e, x, z, y)) out.push({e, t: e.hitAt - G.simT, cx: e.x, cz: e.z});
    if (e.kind === 'frog' && e.state === 'aim' && inLine(e, x, z, y, e.len)) out.push({e, t: e.hitAt - G.simT, line: true, ux: Math.sin(e.aim), uz: Math.cos(e.aim), cx: e.x, cz: e.z});
    if (e.kind === 'hopper' && (e.state === 'crouch' || e.state === 'leap') && inCircle(e, x, z, y)) out.push({e, t: e.hitAt - G.simT, cx: e.cx, cz: e.cz});
  }
  return out.sort((a, b) => a.t - b.t);
}
// a dodge direction (unit x, z) that ends outside every warning covering the player and stays on solid ground
export function escapeDir(reach, onFloor) {
  const th = threatsAt(P.pos.x, P.pos.z, P.pos.y); if (!th.length) return null;
  const w = th[0];
  let ax, az;
  if (w.line) { const s = (P.pos.x - w.cx) * w.uz - (P.pos.z - w.cz) * w.ux >= 0 ? 1 : -1; ax = w.uz * s; az = -w.ux * s; }   // sideways off the line
  else { ax = P.pos.x - w.cx; az = P.pos.z - w.cz; const d = Math.hypot(ax, az); if (d > 0.05) { ax /= d; az /= d; } else { ax = Math.sin(P.face); az = Math.cos(P.face); } }
  let best = null;
  for (const a of [0, 0.5, -0.5, 1.0, -1.0, 1.57, -1.57, 2.2, -2.2, 3.14]) {
    const c = Math.cos(a), s = Math.sin(a), ux = ax * c - az * s, uz = ax * s + az * c, ex = P.pos.x + ux * reach, ez = P.pos.z + uz * reach;
    if (!onFloor(ux, uz)) continue;
    if (!threatsAt(ex, ez, P.pos.y).length) return [ux, uz];
    if (!best) best = [ux, uz];
  }
  return best || [ax, az];
}

// ---------- the ninja: wanders, chases, and kicks in an arc ----------
function stepNinja(e, dt) {
  const dx = P.pos.x - e.x, dz = P.pos.z - e.z, dp = Math.hypot(dx, dz), dy = P.pos.y - e.y;
  e.t += dt;
  if (e.state === 'windup') {
    if (inArc(e, P.pos.x, P.pos.z, P.pos.y)) e.threat = true;
    if (G.simT >= e.hitAt) { e.state = 'kick'; e.t = 0; e.hitDone = false; SFX.kick(); }
    return;
  }
  if (e.state === 'kick') {
    if (!e.hitDone && canHit() && inArc(e, P.pos.x, P.pos.z, P.pos.y)) { e.hitDone = true; hurtPlayer(e.x, e.z, 'kick'); }
    if (e.t >= 0.24) { e.state = 'recover'; e.t = 0; e.warn.hide(); if (e.threat && !e.hitDone) dodgedIt(e); }
    return;
  }
  if (e.state === 'recover') { if (e.t >= 0.45) { free(e); e.state = 'rest'; e.t = 0; } return; }
  let speed = 0;
  if (e.patrol) {                                   // paces the ledge end to end
    const p = e.sup; e.tx = p.x + e.leg * (p.hw - 0.6); e.tz = p.z; speed = 1.9;
    if (Math.abs(e.x - e.tx) < 0.15) e.leg = -e.leg;
  } else if (e.state === 'chase') {
    e.tx = P.pos.x; e.tz = P.pos.z; speed = 3.3;
    if (e.t > 4 || dp > 10 || Math.abs(dy) > 3 || P.invT > 0) { e.state = 'rest'; e.t = 0; }
  } else if (e.state === 'rest') { if (e.t > 1.4) { e.state = 'wander'; e.t = 9; } }
  else {
    if (dp < 7 && Math.abs(dy) < 2.2 && !G.ending && P.invT <= 0) { e.state = 'chase'; e.t = 0; floatText('!', e.x, e.y + 1.6, e.z, 'alert', 0.7, 1.4); }
    else if (e.t > 2.5) { const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * e.R; e.tx = e.home.x + Math.sin(a) * r; e.tz = e.home.z + Math.cos(a) * r; e.t = 0; if (Math.random() < 0.4) e.hopV = 4.5; }
    speed = 1.5;
  }
  const tx = e.tx - e.x, tz = e.tz - e.z, td = Math.hypot(tx, tz);
  if (speed > 0 && td > 0.25) { const st = Math.min(td - 0.2, speed * dt); e.x += tx / td * st; e.z += tz / td * st; e.face = angLerp(e.face, Math.atan2(tx, tz), 1 - Math.exp(-dt * 10)); e.legT += dt * speed * 3; }
  keepHome(e, e.R * 1.6);
  if (e.sup) { const p = e.sup; e.x = clamp(e.x, p.x - p.hw + 0.5, p.x + p.hw - 0.5); e.z = clamp(e.z, p.z - p.hd + 0.5, p.z + p.hd - 0.5); }
  avoidSolids(e, e.sup ? e.sup.y : 0, 0.4);
  e.hop += e.hopV * dt; e.hopV -= 22 * dt; if (e.hop <= 0) { e.hop = 0; e.hopV = 0; }
  e.y = (e.sup ? e.sup.y : 0) + e.hop;
  // close enough: start a kick, if no more than CFG.tokens others are attacking
  if (e.state !== 'rest' && dp < ARC_R - 0.3 && dy > -0.5 && dy < 1.0 && !G.ending && P.invT <= 0 && take(e)) {
    e.state = 'windup'; e.t = 0; e.t0 = G.simT; e.hitAt = strikeAt(CFG.warnMin); e.face = Math.atan2(dx, dz); e.threat = false; e.hop = e.hopV = 0;
    e.warn.show(e.x, e.y, e.z, e.face); SFX.warnArc(); tipOnce('arc');
  }
}
function keepHome(e, lim) { const hx = e.x - e.home.x, hz = e.z - e.home.z, hd = Math.hypot(hx, hz); if (hd > lim) { e.x = e.home.x + hx / hd * lim; e.z = e.home.z + hz / hd * lim; } }
function avoidSolids(e, base, rad) {
  for (const s of SOLIDS) {
    if (s.h <= base + 0.4 || (e.sup && s === e.sup.solid)) continue;
    if (s.kind === 'cyl') { const ox = e.x - s.x, oz = e.z - s.z, od = Math.hypot(ox, oz), mm = s.r + rad; if (od < mm && od > 1e-4) { e.x = s.x + ox / od * mm; e.z = s.z + oz / od * mm; } }
    else { const ox = e.x - s.x, oz = e.z - s.z; if (Math.abs(ox) < s.hw + rad && Math.abs(oz) < s.hd + rad) { if (s.hw + rad - Math.abs(ox) < s.hd + rad - Math.abs(oz)) e.x = s.x + Math.sign(ox || 1) * (s.hw + rad); else e.z = s.z + Math.sign(oz || 1) * (s.hd + rad); } }
  }
}

// ---------- the frog: sits still, swells, and lashes its tongue along a line ----------
function stepFrog(e, dt) {
  const dx = P.pos.x - e.x, dz = P.pos.z - e.z, dp = Math.hypot(dx, dz), dy = P.pos.y - e.y;
  e.t += dt; e.cd -= dt;
  e.hop += e.hopV * dt; e.hopV -= 22 * dt; if (e.hop <= 0) { e.hop = 0; e.hopV = 0; }
  if (e.state === 'idle') {
    if (dp < 18) e.face = angLerp(e.face, Math.atan2(dx, dz), 1 - Math.exp(-dt * 2.5));
    if (e.t > 3 && Math.random() < dt * 0.4) { e.hopV = 3.5; e.t = 0; }
    if (e.cd <= 0 && dp < 12 && dp > 1.4 && dy > -0.8 && dy < 2.0 && !G.ending && P.invT <= 0 && take(e)) {
      e.state = 'aim'; e.t = 0; e.t0 = G.simT; e.hitAt = strikeAt(CFG.warnMin + 0.15); e.aim = Math.atan2(dx, dz); e.face = e.aim;
      e.len = Math.min(13, dp + 2.5); e.threat = false; e.hop = e.hopV = 0;
      e.warn.show(e.x + Math.sin(e.aim) * 0.5, e.y, e.z + Math.cos(e.aim) * 0.5, e.aim, e.len); SFX.warnLine(); tipOnce('line');
    }
  } else if (e.state === 'aim') {
    if (inLine(e, P.pos.x, P.pos.z, P.pos.y, e.len)) e.threat = true;
    if (G.simT >= e.hitAt) { e.state = 'lash'; e.t = 0; e.hitDone = false; SFX.tongue(); }
  } else if (e.state === 'lash') {
    e.tl = e.t < 0.3 ? clamp(e.t / 0.1, 0, 1) * e.len : Math.max(0, e.len * (1 - (e.t - 0.3) / 0.2));
    if (!e.hitDone && canHit() && e.t < 0.3 && inLine(e, P.pos.x, P.pos.z, P.pos.y, e.tl)) { e.hitDone = true; hurtPlayer(e.x, e.z, 'tongue'); }
    if (e.t >= 0.5) { e.state = 'recover'; e.t = 0; e.tl = 0; e.warn.hide(); if (e.threat && !e.hitDone) dodgedIt(e); }
  } else if (e.state === 'recover' && e.t >= 0.9) { free(e); e.state = 'idle'; e.t = 0; e.cd = 1.6; }
  e.y = e.hop;
}

// ---------- the grasshopper: leaps out of sight, its shadow hunts you, then it drops and sends out a ring ----------
function clampIsland(e) { const r = Math.hypot(e.cx, e.cz), lim = CFG.islandR - DROP_R - 0.5; if (r > lim) { e.cx *= lim / r; e.cz *= lim / r; } }
function stepHopper(e, dt) {
  const dx = P.pos.x - e.x, dz = P.pos.z - e.z, dp = Math.hypot(dx, dz);
  e.t += dt; e.cd -= dt;
  if (e.state === 'idle' || e.state === 'recover') {
    if (e.state === 'recover' && e.t > 0.6) { free(e); e.state = 'idle'; e.t = 0; e.cd = 3.5; }
    // small hops about its home, facing you when you're near
    e.hopT -= dt;
    if (e.y <= 0.001 && e.hopT <= 0) {
      const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * 5, tx = e.home.x + Math.sin(a) * r, tz = e.home.z + Math.cos(a) * r;
      e.vx = (tx - e.x) / 0.7; e.vz = (tz - e.z) / 0.7; e.vy = 7; e.face = Math.atan2(tx - e.x, tz - e.z); e.hopT = rand(1.4, 2.6);
    }
    if (e.y > 0 || e.vy > 0) { e.x += e.vx * dt; e.z += e.vz * dt; e.vy -= 20 * dt; e.y = Math.max(0, e.y + e.vy * dt); if (e.y === 0) { e.vy = 0; e.vx = e.vz = 0; } }
    else if (dp < 16) e.face = angLerp(e.face, Math.atan2(dx, dz), 1 - Math.exp(-dt * 3));
    avoidSolids(e, 0, 0.8);
    const youOnGround = P.floor <= 0.01 && P.pos.y < 2.5;
    if (e.state === 'idle' && e.y === 0 && e.cd <= 0 && dp < 16 && youOnGround && !G.ending && P.invT <= 0 && take(e)) {
      e.state = 'crouch'; e.t = 0; e.t0 = G.simT; e.hitAt = strikeAt(CFG.warnMin + 0.9); e.cx = P.pos.x; e.cz = P.pos.z; clampIsland(e); e.threat = false; e.waveHit = false; e.waveSeen = false;
      e.face = Math.atan2(dx, dz); e.warn.show(e.cx, 0, e.cz); SFX.warnCircle(); tipOnce('circle');
    }
  } else if (e.state === 'crouch') {
    if (e.t >= 0.25) { e.state = 'leap'; e.t = 0; e.lx = e.x; e.lz = e.z; e.tl0 = G.simT; SFX.whistle(); dust(e.x, 0, e.z, 10, 3); }
  } else if (e.state === 'leap') {
    const lock = e.hitAt - 0.45;                    // the circle follows you, slower than you run, then locks
    if (G.simT < lock) { const fx = P.pos.x - e.cx, fz = P.pos.z - e.cz, fd = Math.hypot(fx, fz), st = Math.min(fd, 3 * dt); if (fd > 0.01) { e.cx += fx / fd * st; e.cz += fz / fd * st; } clampIsland(e); e.warn.move(e.cx, e.cz); }
    if (G.simT > e.hitAt - 0.5 && inCircle(e, P.pos.x, P.pos.z, P.pos.y)) e.threat = true;
    const T = Math.max(0.2, e.hitAt - e.tl0), s = clamp((G.simT - e.tl0) / T, 0, 1);
    e.x = lerp(e.lx, e.cx, s); e.z = lerp(e.lz, e.cz, s); e.y = 22 * Math.sin(Math.PI * s);
    if (G.simT >= e.hitAt) {
      e.x = e.cx; e.z = e.cz; e.y = 0; e.state = 'dazed'; e.t = 0; e.hitDone = false;
      SFX.drop(); SFX.shock(); dust(e.x, 0, e.z, 22, 6); shake(0.45);
      if (canHit() && inCircle(e, P.pos.x, P.pos.z, P.pos.y)) { e.hitDone = true; hurtPlayer(e.x, e.z, 'drop'); }
      e.wave.show(e.x, 0, e.z);
    }
  } else if (e.state === 'dazed') {
    const r = lerp(DROP_R, WAVE_MAX, clamp(e.t / WAVE_T, 0, 1)), d = Math.hypot(P.pos.x - e.x, P.pos.z - e.z), low = P.pos.y - Math.max(0, P.floor) < 0.35 && P.floor <= 0.01;
    if (e.t < WAVE_T) {
      if (Math.abs(d - r) < 0.5 + CFG.R) { if (low && !e.hitDone && !e.waveHit && canHit()) { e.waveHit = true; hurtPlayer(e.x, e.z, 'wave'); } else if (!low && P.floor <= 0.01) e.waveSeen = true; }
      e.wave.set(r, 0.85 * (1 - e.t / WAVE_T) + 0.1);
    } else e.wave.hide();
    if (e.t >= 2.2) { e.state = 'recover'; e.t = 0; e.warn.hide(); e.wave.hide(); if ((e.threat || e.waveSeen) && !e.hitDone && !e.waveHit) dodgedIt(e); }
  }
}

// ---------- every step: move enemies, stomp checks, respawns ----------
export function stepEnemies(dt) {
  for (const e of ENEMIES) {
    if (e.off) continue;                             // switched off from the tuning panel or by a test
    if (!e.alive) {
      e.deadT += dt;                                 // the test island refills: back after 15 s, when you're away from home
      if (e.deadT > 15 && Math.hypot(P.pos.x - e.home.x, P.pos.z - e.home.z) > 10) { resetOne(e); puff(e.x, e.y + 0.5, e.z, 12, 0x9a92c0, 2); }
      continue;
    }
    if (e.kind === 'ninja') stepNinja(e, dt);
    else if (e.kind === 'frog') stepFrog(e, dt);
    else stepHopper(e, dt);
  }
}
function resetOne(e) {
  free(e); e.warn.hide(); if (e.wave) e.wave.hide();
  Object.assign(e, {x: e.home.x, z: e.home.z, alive: true, deadT: 0, t: 0, hop: 0, hopV: 0});
  if (e.kind === 'ninja') { e.state = e.patrol ? 'patrol' : 'wander'; e.y = e.sup ? e.sup.y : 0; e.tx = e.x; e.tz = e.z; }
  else if (e.kind === 'frog') { e.state = 'idle'; e.cd = 2; e.y = 0; }
  else { e.state = 'idle'; e.cd = 3; e.y = 0; e.vx = e.vz = e.vy = 0; }
}
// landing on an enemy defeats it; walking into one just bumps you aside (only warned attacks hurt)
export function contacts(stomp) {
  for (const e of ENEMIES) {
    if (!e.alive || e.off) continue;
    const dx = P.pos.x - e.x, dz = P.pos.z - e.z, d = Math.hypot(dx, dz), rel = P.pos.y - e.y;
    const air = e.kind === 'hopper' && (e.state === 'leap' || e.state === 'crouch');
    const top = e.kind === 'hopper' ? [0.5, 1.9, 1.4] : e.kind === 'frog' ? [0.2, 1.3, 1.0] : [0.3, 1.5, 1.0];
    if (!air && d < top[2] && P.vel.y < 0 && rel > top[0] && rel < top[1]) { stomp(e); continue; }
    const body = e.kind === 'hopper' ? 1.0 : 0.65;
    if (!air && d < body && rel > -1.0 && rel < top[0]) { const k = (body - d) / Math.max(d, 1e-3); P.pos.x += dx * k; P.pos.z += dz * k; }
  }
}
// switch enemies off (and back on) for testing movement in peace
export function setEnemiesOff(off, which) {
  for (const e of ENEMIES) if (!which || which.includes(e)) {
    e.off = !!off; free(e); e.warn.hide(); if (e.wave) e.wave.hide(); if (e.m.tongue) e.m.tongue.visible = false;
    if (!off) resetOne(e);
  }
}
export function defeat(e) {
  e.alive = false; e.deadT = 0; free(e); e.warn.hide(); if (e.wave) e.wave.hide(); if (e.m.tongue) e.m.tongue.visible = false;
  puff(e.x, e.y + 0.5, e.z, 14, e.kind === 'ninja' ? 0x9a92c0 : 0x8fd14f, 2.6); sparks(e.x, e.y + 0.8, e.z, 14, 0xffe35a, 5);
}

// ---------- drawing ----------
export function drawEnemies(dt, time) {
  for (const e of ENEMIES) {
    const M = e.m;
    if (e.off) { M.root.visible = false; e.shadow.visible = false; continue; }
    if (!e.alive) {
      const k = Math.max(0, 1 - e.deadT / 0.2); M.root.visible = k > 0; e.shadow.visible = k > 0;
      if (k > 0) M.root.scale.set(1 + (1 - k) * 0.8, k * 0.5 + 0.05, 1 + (1 - k) * 0.8);
      continue;
    }
    M.root.visible = true; e.shadow.visible = true;
    if (e.kind === 'ninja') drawNinja(e, time);
    else if (e.kind === 'frog') drawFrog(e, time);
    else drawHopper(e, time);
  }
}
function drawNinja(e, time) {
  const R = e.m; let yaw = e.face, sq = 0, legZ = 0.15, stretch = 1, lift = 0;
  R.root.scale.setScalar(1);
  if (e.state === 'windup') {
    const p = clamp((G.simT - e.t0) / Math.max(0.01, e.hitAt - e.t0), 0, 1), w = smooth(0, 1, p);
    yaw = e.face - 0.9 * w; sq = -0.16 * w; legZ = lerp(0.15, 1.0, smooth(0.25, 1, p));
    if (p > 0.72) yaw += Math.sin(time * 70) * 0.05;
    e.warn.set(p, time, false);
  } else if (e.state === 'kick') {
    const s = clamp(e.t / 0.24, 0, 1);
    yaw = e.face - 0.9 + cubicOut(s) * 1.2 * TAU; legZ = 1.75; stretch = lerp(1, 3.6, Math.min(1, s * 5)); sq = 0.08;
    e.warn.set(1, time, true);
  } else if (e.state === 'recover') {
    const s = clamp(e.t / 0.45, 0, 1); yaw = e.face - 0.9 + 1.2 * TAU; legZ = lerp(1.75, 0.15, s); stretch = lerp(3.6, 1, Math.min(1, s * 3));
  }
  const run = e.state === 'chase', sw = Math.sin(e.legT);
  R.root.position.set(e.x, e.y + lift, e.z); R.root.rotation.y = yaw;
  R.body.scale.set(1 - sq * 0.45, 1 + sq, 1 - sq * 0.45);
  R.body.position.y = 0.4 * (1 + sq) + (e.state === 'chase' || e.state === 'wander' || e.state === 'patrol' ? Math.abs(sw) * (run ? 0.06 : 0.02) : 0);
  R.body.rotation.x = run ? 0.25 : 0;
  R.legPiv.rotation.z = e.state === 'windup' || e.state === 'kick' || e.state === 'recover' ? legZ : (run ? 0.4 + sw * 0.3 : 0.15); R.legIn.scale.y = stretch;
  R.ears[0].rotation.x = R.ears[1].rotation.x = (e.state === 'kick' ? -0.9 : run ? -0.8 : 0) + Math.sin(time * 9 + e.home.x) * 0.05;
  R.rib.rotation.x = e.state === 'kick' || run ? 0.2 : -0.85 + Math.sin(time * 6 + e.home.z) * 0.15;
  const ss = 0.45 * (1 - Math.min(0.4, e.hop * 0.3)); e.shadow.position.set(e.x, (e.sup ? e.sup.y : 0) + 0.022, e.z); e.shadow.scale.set(ss, ss, 1);
}
function drawFrog(e, time) {
  const M = e.m; let swell = 0;
  M.root.scale.setScalar(1); M.root.position.set(e.x, e.y, e.z); M.root.rotation.y = e.face;
  if (e.state === 'aim') { const p = clamp((G.simT - e.t0) / Math.max(0.01, e.hitAt - e.t0), 0, 1); swell = p; e.warn.set(p, time, false); M.body.rotation.x = -0.12 * p; }
  else if (e.state === 'lash') { swell = 0.3; e.warn.set(1, time, true); M.body.rotation.x = 0.1; }
  else { M.body.rotation.x = 0; swell = Math.max(0, Math.sin(time * 3 + e.home.x)) * 0.15; }
  M.sac.scale.set(0.22 + 0.22 * swell, 0.17 + 0.17 * swell, 0.16 + 0.2 * swell);
  M.body.scale.set(1, 1 - 0.1 * (e.hopV > 0 ? 0 : swell * 0.4), 1);
  const showT = e.state === 'lash' && e.tl > 0.05;
  M.tongue.visible = showT;
  if (showT) { M.tube.scale.y = e.tl; M.tube.position.z = e.tl / 2; M.tip.position.z = e.tl; M.tongue.rotation.y = 0; }
  const ss = 0.6 * (1 - Math.min(0.4, e.hop * 0.3)); e.shadow.position.set(e.x, 0.03, e.z); e.shadow.scale.set(ss, ss, 1);
}
function drawHopper(e, time) {
  const M = e.m; let crouch = 0, tilt = 0;
  M.root.position.set(e.x, e.y, e.z); M.root.rotation.y = e.face; M.root.scale.setScalar(1);
  if (e.state === 'crouch') { crouch = clamp(e.t / 0.25, 0, 1); }
  if (e.state === 'crouch' || e.state === 'leap') { const p = clamp((G.simT - e.t0) / Math.max(0.01, e.hitAt - e.t0), 0, 1); e.warn.set(p, time, false); }
  if (e.state === 'leap') { const s = clamp((G.simT - e.tl0) / Math.max(0.2, e.hitAt - e.tl0), 0, 1); tilt = s < 0.5 ? -0.5 : 0.9; }
  if (e.state === 'dazed') { if (e.t < 0.15) e.warn.set(1, time, true); else e.warn.hide(); tilt = 0; if (Math.random() < 0.1) emit(e.x + rand(-0.4, 0.4), e.y + 1.6, e.z + rand(-0.4, 0.4), 0, 1, 0, 0.5, 0.1, 0xffe35a, -1, 1, 1); }
  if (e.state === 'idle' && e.y > 0) tilt = e.vy > 0 ? -0.3 : 0.3;
  M.body.position.y = -0.25 * crouch; M.body.rotation.x = tilt;
  for (const L of M.legs) { L.hip.rotation.x = e.state === 'leap' || (e.state === 'idle' && e.y > 0) ? -0.9 : crouch * 0.5; }
  M.head.rotation.y = e.state === 'dazed' ? Math.sin(time * 8) * 0.5 : 0;
  const lift = e.y, ss = 0.9 * lerp(1, 0.4, smooth(0, 10, lift)); e.shadow.position.set(e.x, 0.03, e.z); e.shadow.scale.set(ss, ss, 1);
  e.shadow.material.opacity = 1 - smooth(4, 16, lift);
}
