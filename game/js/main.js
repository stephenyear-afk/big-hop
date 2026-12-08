// Big Hop, Phase 0: start-up, the flow between screens (title, playing, paused, end), and the main loop.
// The physics runs in fixed steps of 1/120 s (sim); drawing happens once per screen refresh (frame).
// Fixed steps make a jump the same height on every phone, and let the test bots replay runs exactly.
import { G, P, C, input } from './state.js';
import { CFG, loadTuning, saveTuning, jumpV } from './config.js';
import { renderer, scene, camera, dpr, setDpr, updateSky } from './render.js';
import { SOLIDS, PLATS, PADS, CARROTS, FLOWER, SPOTS, floorAt, resetWorld, setCarrotDone, bobPads, drawWorld, setColView, drawColView } from './world.js';
import { ENEMIES, TOK, resetEnemies, stepEnemies, drawEnemies, threatsAt, setEnemiesOff } from './enemies.js';
import { BUN, stepPlayer, drawPlayer, resetPlayerLook, predictLanding } from './player.js';
import { updateCamera, titleCam, resetCamera, baseFov } from './camera.js';
import { readInput, releaseAll, bindActions, TOUCH, stick } from './input.js';
import { initHUD, updateHUD, updateFT, updateToast, toast, floatText, setScreen, clearToasts, clearFT } from './hud.js';
import { initDev, openDev, closeDev, toggleDev, refreshDev, devOpen } from './dev.js';
import { AUD, audioInit, setMasterMuted, SFX, musicReset, musicTick, spb, nextBeat } from './audio.js';
import { drawParticles, sparks } from './particles.js';
import { $, clamp, fmt, store } from './util.js';

loadTuning();
const START = {x: 0, z: 24};

// ---------- carrots and the warp flower ----------
function stepCarrots() {
  const cx = P.pos.x, cy = P.pos.y + 0.6, cz = P.pos.z;
  for (const c of CARROTS) {
    if (c.done || (c.x - cx) ** 2 + (c.y - cy) ** 2 + (c.z - cz) ** 2 >= 1.5 * 1.5) continue;
    setCarrotDone(c, true); P.carrots += 1; P.hearts = Math.min(CFG.hearts, P.hearts + 1);
    sparks(c.x, c.y, c.z, 24, 0xffa040, 6.5); SFX.carrot();
    floatText(`${P.carrots}/4`, c.x, c.y + 0.8, c.z, 'up', 1.2, 1.4);
    if (P.carrots === 4) { G.open = true; SFX.open(); toast('All four! The warp flower at the far end is open. Hop in.', 4, true); }
    else toast(['One down, and a heart back. The radar shows the rest.', 'Two left. Look up: the carrots glow.', 'One more!'][P.carrots - 1], 2.6, true);
  }
  if (G.open && !G.ending && Math.hypot(P.pos.x - FLOWER.x, P.pos.z - FLOWER.z) < 1.8 && P.pos.y < 2.5) winStart();
}
function winStart() {
  G.ending = 'win'; G.endT = 1.8; SFX.win(); P.pos.set(FLOWER.x, P.pos.y, FLOWER.z);
  G.newBest = G.best === null || G.time < G.best; if (G.newBest) { G.best = G.time; store.set('bighop-p0-best', G.best); }
  for (let i = 0; i < 3; i++) sparks(P.pos.x, P.pos.y + 1, P.pos.z, 20, [0xff9ac6, 0xffd84d, 0xffffff][i], 7);
}

// ---------- flow ----------
function resetGame() {
  P.pos.set(START.x, 0, START.z); P.vel.set(0, 0, 0); P.face = Math.PI;
  Object.assign(P, {grounded: true, on: null, floor: 0, jumps: 0, coyote: 0, buf: 0, hearts: CFG.hearts, carrots: 0, invT: 0, stunT: 0,
    iframeT: 0, dodgeT: 0, dodgeCD: 0, airDodge: true, safeT: 0, fromY: 0, tiltT: 0});
  P.safe.set(START.x, 0, START.z); resetPlayerLook();
  resetWorld(); resetEnemies();
  Object.assign(G, {simT: 0, time: 0, stomps: 0, falls: 0, hits: 0, dodged: 0, attacks: 0, hitBy: {}, ending: null, endT: 0, open: false, hitStop: 0, shake: 0, newBest: false});
  resetCamera(0); clearToasts(); clearFT();
  input.jumpPressed = input.dodgePressed = false; input.lookDX = input.lookDY = 0;
}
function showTitle() { resetGame(); G.state = 'title'; setScreen('sTitle'); }
let hintT = 0;
function startGame() {
  audioInit(); resetGame(); releaseAll();
  G.state = 'playing'; setScreen(null); acc = 0; last = performance.now(); musicReset();
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  toast(TOUCH ? 'Left thumb moves; drag on the right to turn the camera. Orange jumps (tap again at the top of each hop, three in all). Blue dodges.'
    : 'WASD moves; drag the mouse or Q/E to turn the camera. Space jumps (again at the top of each hop, three in all). Shift dodges.', 6);
  toast('Four carrots glow on this island. The radar points the way; red dots are enemies.', 4);
  hintT = TOUCH ? 9 : 0;
}
function pause() { if (G.state !== 'playing') return; G.state = 'paused'; releaseAll(); setScreen('sPause'); }
function resume() { if (G.state !== 'paused') return; audioInit(); G.state = 'playing'; setScreen(null); last = performance.now(); acc = 0; musicReset(); if (TOUCH && devOpen()) closeDev(); }
function pauseToggle() { if (G.state === 'playing') pause(); else if (G.state === 'paused') resume(); }
function showEnd() {
  if (G.state === 'end') return;
  const win = G.ending === 'win'; G.state = 'end';
  $('endTitle').textContent = win ? 'Island clear!' : 'Bonked!'; $('endTitle').classList.toggle('ko', !win);
  $('endSub').textContent = win ? (G.newBest ? 'New best time!' : 'The warp flower hums happily.') : 'Out of hearts. Each carrot gives one back; try again.';
  const rows = win ? [[fmt(G.time), 'Time'], [G.dodged, 'Attacks dodged'], [G.hits, 'Hits taken'], [G.stomps, 'Stomps']]
    : [[`${P.carrots}/4`, 'Carrots'], [G.dodged, 'Attacks dodged'], [G.hits, 'Hits taken'], [fmt(G.time), 'Time']];
  $('stats').innerHTML = rows.map(([v, l]) => `<div class="stat"><b>${v}</b><span>${l}</span></div>`).join('');
  $('btnAgain').textContent = win ? 'Play again' : 'Try again';
  $('endNote').textContent = win && G.best !== null ? `Best ${fmt(G.best)}.` : '';
  setScreen('sEnd');
}
function setMuted(m) {
  setMasterMuted(m); store.set('bighop-p0-muted', AUD.muted);
  $('btnMute').innerHTML = `<svg class="i"><use href="#${AUD.muted ? 'i-mute' : 'i-sound'}"/></svg>`;
  $('btnMute').setAttribute('aria-label', AUD.muted ? 'Sound off' : 'Sound on');
  $('btnSound').textContent = AUD.muted ? 'Sound: off' : 'Sound: on';
}
function setTilt(m) { CFG.tiltMode = m; saveTuning(); $('btnTilt').textContent = 'Look-down camera: ' + ['off', 'full', 'gentle'][m]; if (devOpen()) refreshDev(); }
function setHints() {
  document.body.classList.toggle('touchui', TOUCH);
  $('ctl').innerHTML = TOUCH ? 'Left thumb: move · Drag on the right: turn the camera<br>Orange: jump, twice more in the air · Blue: dodge'
    : 'WASD: move · Mouse drag or Q/E: camera<br>Space: jump, twice more in the air · Shift: dodge · P: pause · `: tuning';
}
bindActions({start: startGame, pauseToggle, dev: toggleDev, hints: setHints});
$('btnPlay').addEventListener('click', startGame);
$('btnPause').addEventListener('click', pauseToggle);
$('btnMute').addEventListener('click', () => { audioInit(); setMuted(!AUD.muted); });
$('btnResume').addEventListener('click', resume);
$('btnTune').addEventListener('click', openDev);
$('btnTilt').addEventListener('click', () => setTilt((CFG.tiltMode + 1) % 3));
$('btnRestart').addEventListener('click', startGame);
$('btnSound').addEventListener('click', () => { audioInit(); setMuted(!AUD.muted); });
$('btnAgain').addEventListener('click', startGame);
document.addEventListener('visibilitychange', () => { if (document.hidden && G.state === 'playing') pause(); });

// ---------- the loop ----------
function resize() {
  const W = Math.max(1, innerWidth), H = Math.max(1, innerHeight);
  renderer.setSize(W, H, false); camera.aspect = W / H; camera.fov = baseFov(); camera.updateProjectionMatrix();
}
addEventListener('resize', resize); window.visualViewport?.addEventListener('resize', resize); resize();
const perf = {acc: 0, n: 0};
function adaptive(raw) {   // drop the pixel density a notch if the phone can't keep up
  perf.acc += raw; perf.n += 1; if (perf.acc < 3) return;
  const avg = perf.acc / perf.n; perf.acc = 0; perf.n = 0;
  if (avg > 1 / 42 && dpr > 1) { setDpr(Math.max(1, dpr - 0.25)); resize(); }
}
const STEP = 1 / 120;
let last = performance.now(), acc = 0, running = false;
function sim(dt) {
  G.simT += dt; bobPads(G.simT);
  readInput(); stepPlayer(dt); stepEnemies(dt);
  if (!G.ending) { stepCarrots(); G.time += dt; }
  else { G.endT -= dt; if (G.endT <= 0) showEnd(); }
}
function draw(raw, vdt) {
  drawWorld(vdt, G.clock, G.open); drawEnemies(vdt, G.clock); drawPlayer(vdt, G.state === 'playing'); drawParticles(vdt); drawColView();
  if (G.state === 'title') titleCam(G.clock); else updateCamera(G.state === 'paused' ? 0 : raw, G.state === 'playing');
  updateSky();
  renderer.render(scene, camera);
  updateFT(vdt); updateHUD();
}
function frame(tNow) {
  requestAnimationFrame(frame);
  const raw = Math.min(0.05, Math.max(0, (tNow - last) / 1000)); last = tNow; G.clock += raw;
  if (G.state === 'playing') {
    if (!G.manual) {
      if (G.hitStop > 0) G.hitStop -= raw;          // a hit freezes the action for a few frames so it lands
      else { acc += raw * G.slow; let n = 0; while (acc >= STEP && n < 12 && G.state === 'playing') { sim(STEP); acc -= STEP; n += 1; } if (n >= 12) acc = 0; }
    }
    adaptive(raw);
    if (hintT > 0) { hintT -= raw; $('lookhint').classList.toggle('on', hintT > 0 && hintT < 7 && C.idle > 3); }
  }
  if (G.state === 'title' || G.state === 'end') { G.simT += raw; bobPads(G.simT); }
  draw(raw, G.state === 'paused' ? 0 : raw * (G.state === 'playing' ? G.slow : 1));
  updateToast(raw); musicTick(); numbers(raw);
}
const st = {t: 0, n: 0, acc: 0}, chip = $('statsChip');
function numbers(raw) {   // the optional readout from the tuning panel
  if (!G.stats) return;
  st.acc += raw; st.n += 1; st.t += raw; if (st.t < 0.25) return;
  const beat = (G.simT / spb()) % 1;
  chip.textContent = `${(st.n / Math.max(1e-3, st.acc)).toFixed(0)} fps · ${(1000 * st.acc / st.n).toFixed(1)} ms · dpr ${dpr}\n` +
    `attacking ${TOK.used}/${CFG.tokens} · beat ${beat.toFixed(2)}\n` +
    `${renderer.info.render.calls} draws · at ${P.pos.x.toFixed(1)} ${P.pos.y.toFixed(1)} ${P.pos.z.toFixed(1)}`;
  st.t = st.n = st.acc = 0;
}

// ---------- start-up (keeps a run going across a republish) ----------
const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => ({
  muted: AUD.muted, best: G.best,
  run: (G.state === 'playing' || G.state === 'paused') && !G.ending ? {v: 1, carrots: CARROTS.filter(c => c.done).map(c => c.id),
    hearts: P.hearts, time: G.time, stomps: G.stomps, falls: G.falls, hits: G.hits, dodged: G.dodged, safe: [P.safe.x, P.safe.y, P.safe.z], yaw: C.yaw} : null
}));
function boot(data) {
  data = data || {};
  G.best = data.best ?? store.get('bighop-p0-best', null);
  initHUD(); initDev({pause, resume, setTilt}); setHints();
  setMuted(data.muted ?? store.get('bighop-p0-muted', false)); setTilt(CFG.tiltMode);
  const run = data.run;
  if (run && run.v === 1 && Array.isArray(run.carrots)) {
    resetGame();
    for (const id of run.carrots) { const c = CARROTS[id]; if (c) setCarrotDone(c, true); }
    P.carrots = CARROTS.filter(c => c.done).length; G.open = P.carrots >= 4;
    P.hearts = clamp(run.hearts | 0, 1, CFG.hearts); G.time = +run.time || 0;
    G.stomps = run.stomps | 0; G.falls = run.falls | 0; G.hits = run.hits | 0; G.dodged = run.dodged | 0;
    if (Array.isArray(run.safe) && run.safe.every(Number.isFinite)) { P.pos.set(run.safe[0], run.safe[1], run.safe[2]); P.safe.copy(P.pos); }
    resetCamera(+run.yaw || 0); P.grounded = false; P.jumps = 1;
    G.state = 'paused'; setScreen('sPause');
  } else showTitle();
  $('loading')?.remove(); window.__bhReady = true;
  if (!running) { running = true; requestAnimationFrame(t => { last = t; requestAnimationFrame(frame); }); }
}
// the debug hooks the test bots use: G.manual stops the game's clock, sim(dt) advances it, input.bot steers
window.__bh = {G, P, C, CFG, input, stick, ENEMIES, TOK, SOLIDS, PLATS, PADS, CARROTS, FLOWER, SPOTS, BUN, sim, draw, startGame, resetGame, pause, resume,
  showEnd, floorAt, threatsAt, predictLanding, updateCamera, camera, renderer, scene, setColView, spb, nextBeat, jumpV, openDev, closeDev, refreshDev, setTilt, setEnemiesOff, clearToasts};
if (hot && hot.ready) hot.ready(boot); else boot(hot && hot.data);
