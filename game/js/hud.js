// What is drawn over the game: hearts, carrot count, timer, radar, jump pips, the dodge cooldown,
// toasts (short messages at the top) and floating words in the world ("Dodged!", "WHAM!").
import * as THREE from 'three';
import { G, P, C } from './state.js';
import { CFG } from './config.js';
import { camera } from './render.js';
import { CARROTS, FLOWER } from './world.js';
import { ENEMIES } from './enemies.js';
import { TOUCH } from './input.js';
import { $, fmt } from './util.js';

export function shake(a) { G.shake = Math.max(G.shake, a); }

// ---------- toasts ----------
const toastEl = $('toast'), toastQ = []; let toastT = 0, toastGap = 0;
export function toast(msg, dur, urgent) { if (urgent) { toastQ.length = 0; toastT = 0; toastGap = 0; } toastQ.push([msg, dur || 3]); }
export function clearToasts() { toastQ.length = 0; toastT = 0; toastGap = 0; toastEl.classList.remove('on'); }
export function updateToast(dt) {
  if (G.state !== 'playing') return;
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) { toastEl.classList.remove('on'); toastGap = 0.3; } return; }
  if (toastGap > 0) { toastGap -= dt; return; }
  if (toastQ.length) { const [m, d] = toastQ.shift(); toastEl.textContent = m; toastEl.classList.add('on'); toastT = d; }
}
// the first time each kind of warning appears, say what it means
const seen = new Set();
export function tipOnce(kind) {
  if (seen.has(kind)) return; seen.add(kind);
  const dodge = TOUCH ? 'the blue button' : 'Shift';
  toast({
    arc: `Red arc on the ground: a ninja kick is coming. Step out of it, hop over it, or dodge (${dodge}).`,
    line: 'Red line: the frog is aiming its tongue. Step off the line or jump over it.',
    circle: 'A red circle is chasing you: the grasshopper is about to land there. Keep moving, dodge out when it stops, then jump the ring.'
  }[kind], 4.5, true);
}

// ---------- words floating in the world ----------
const ftLayer = $('ft'), FT = [], _v = new THREE.Vector3();
export function floatText(text, x, y, z, cls, life, rise) {
  let f = FT.find(q => q.t <= 0);
  if (!f) { const el = document.createElement('div'); ftLayer.appendChild(el); f = {el, p: new THREE.Vector3(), t: 0, life: 1, rise: 1}; FT.push(f); }
  f.el.textContent = text; f.el.className = 'ft ' + (cls || ''); f.p.set(x, y, z); f.t = f.life = life || 1; f.rise = rise || 1.5;
}
export function clearFT() { for (const f of FT) { f.t = 0; f.el.style.display = 'none'; } }
export function updateFT(dt) {
  const W = innerWidth, H = innerHeight;
  for (const f of FT) {
    if (f.t <= 0) continue;
    f.t -= dt; f.p.y += f.rise * dt;
    _v.copy(f.p).project(camera);
    if (f.t <= 0 || G.state === 'title' || _v.z > 1) { if (f.t <= 0 || G.state === 'title') f.t = 0; f.el.style.display = 'none'; continue; }
    const x = (_v.x * 0.5 + 0.5) * W, y = (-_v.y * 0.5 + 0.5) * H, age = f.life - f.t;
    const s = age < 0.12 ? 0.6 + age / 0.12 * 0.6 : 1.2 - Math.min(0.2, (age - 0.12) * 1.5);
    f.el.style.display = 'block';
    f.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%) scale(${s.toFixed(2)})`;
    f.el.style.opacity = Math.min(1, f.t / 0.25).toFixed(2);
  }
}

// ---------- the HUD ----------
const hud = {hearts: -1, max: -1, carrots: -1, t: -1, jumps: -1, cd: -1};
const pipEls = [...$('pips').children], radarEl = $('radar'), dcd = $('dcd'), RDOTS = [];
let radarR = 0;
const ATTACKING = new Set(['windup', 'kick', 'aim', 'lash', 'crouch', 'leap', 'dazed']);
// built after every module has loaded (the enemy list lives in a module that imports this one)
export function initHUD() {
  for (const kind of ['c', 'c', 'c', 'c', 'f', ...ENEMIES.map(() => 'e')]) { const i = document.createElement('i'); i.className = kind; radarEl.appendChild(i); RDOTS.push(i); }
}
export function updateHUD() {
  if (hud.hearts !== P.hearts || hud.max !== CFG.hearts) {
    hud.hearts = P.hearts; hud.max = CFG.hearts;
    $('hearts').innerHTML = Array.from({length: CFG.hearts}, (_, i) => `<svg class="i ${i < P.hearts ? 'full' : 'lost'}"><use href="#i-heart"/></svg>`).join('');
  }
  if (hud.carrots !== P.carrots) { hud.carrots = P.carrots; $('cc').textContent = P.carrots; $('countChip').classList.toggle('done', P.carrots >= 4); }
  const ts = Math.floor(G.time); if (ts !== hud.t) { hud.t = ts; $('tm').textContent = fmt(G.time); }
  const left = P.grounded ? 3 : Math.max(0, 3 - P.jumps); if (left !== hud.jumps) { hud.jumps = left; pipEls.forEach((p, i) => p.classList.toggle('used', i >= left)); }
  // the dodge button darkens from the top while it recharges, and stays dark in the air once the air dodge is used
  const cd = !P.grounded && !P.airDodge && P.dodgeT <= 0 ? 1 : P.dodgeCD > 0 ? Math.min(1, P.dodgeCD / Math.max(0.01, CFG.dodgeCD)) : 0;
  const cdr = Math.round(cd * 50) / 50; if (cdr !== hud.cd) { hud.cd = cdr; dcd.style.height = (cdr * 100).toFixed(0) + '%'; }
  // radar: up is the way the camera looks
  if (G.state === 'title' || !RDOTS.length) return;
  if (!radarR) radarR = radarEl.clientWidth / 2;
  const rr = radarR, k = (rr - 6) / 40, cs = Math.cos(C.yaw), sn = Math.sin(C.yaw);
  const place = (el, x, z, show) => {
    if (!show) { if (el.style.display !== 'none') el.style.display = 'none'; return; }
    const dx = x - P.pos.x, dz = z - P.pos.z; let right = dx * cs - dz * sn, fwd = -dx * sn - dz * cs;
    const d = Math.hypot(right, fwd), lim = 40; if (d > lim) { right *= lim / d; fwd *= lim / d; }
    el.style.display = 'block'; el.style.transform = `translate(${(rr + right * k).toFixed(1)}px,${(rr - fwd * k).toFixed(1)}px)`;
  };
  CARROTS.forEach((c, i) => place(RDOTS[i], c.x, c.z, !c.done));
  place(RDOTS[4], FLOWER.x, FLOWER.z, G.open);
  ENEMIES.forEach((e, i) => {
    const el = RDOTS[5 + i]; place(el, e.x, e.z, e.alive && Math.hypot(e.x - P.pos.x, e.z - P.pos.z) < 30);
    const hot = e.alive && ATTACKING.has(e.state); if (el.classList.contains('hot') !== hot) el.classList.toggle('hot', hot);
  });
}

// ---------- screens ----------
export function setScreen(id) {
  for (const s of ['sTitle', 'sPause', 'sEnd']) $(s).classList.toggle('on', s === id);
  document.body.classList.toggle('playing', G.state === 'playing');
  document.body.classList.toggle('titlemode', G.state === 'title');
  radarR = 0;
}
