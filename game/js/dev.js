// The tuning panel: every number in TUNE as a slider, test switches, and teleports to the places worth testing.
// Changes apply at once and are remembered on this device. "Copy settings" puts the changed numbers on the
// clipboard as a short line of text, so a tuning you like can be pasted into a message and made the default.
import { G, P, C } from './state.js';
import { CFG, TUNE, DEFAULTS, changedTuning, saveTuning, resetTuning, loadTuning } from './config.js';
import { SPOTS, setColView } from './world.js';
import { musicReset } from './audio.js';
import { ENEMIES, setEnemiesOff } from './enemies.js';
import { TOUCH } from './input.js';
import { $, DEG } from './util.js';

const el = $('dev'), rows = {};
let act = {}, note = null, box = null;
export const devOpen = () => el.classList.contains('on');
const digits = s => (s < 0.001 ? 4 : s < 0.01 ? 3 : s < 0.1 ? 2 : s < 1 ? 1 : 0);

function applied(key) {   // a few numbers need a nudge to show their effect at once
  if (key === 'bpm') musicReset();
  if (key === 'camPitch') C.pitch = CFG.camPitch * DEG;
}
function show(key) {
  const r = rows[key]; if (!r) return;
  r.input.value = CFG[key]; r.out.textContent = (+CFG[key]).toFixed(r.d);
  r.row.classList.toggle('changed', CFG[key] !== DEFAULTS[key]);
}
export function refreshDev() {
  for (const k in rows) show(k);
  $('dvCol').checked = !!G.colView; $('dvInv').checked = !!G.invincible; $('dvOff').checked = ENEMIES.every(e => e.off); $('dvSlow').checked = G.slow < 1;
  $('dvBeat').checked = !!CFG.beatSync; $('dvStats').checked = !!G.stats; $('dvTilt').value = String(CFG.tiltMode);
}
const tog = (id, label) => `<label class="tog"><input type="checkbox" id="${id}"> ${label}</label>`;

export function initDev(actions) {
  act = actions;
  let h = `<header><b>Tuning</b><span class="btnrow" style="margin:0"><button id="dvPlay" class="hot">Play</button><button id="dvClose">Close</button></span></header>
    <p>Changes apply at once and stay on this device. A dot marks a number you changed.</p>`;
  for (const [group, list] of TUNE) {
    h += `<h3>${group}</h3>`;
    for (const [key, label, min, max, step] of list) h += `<div class="row" data-k="${key}"><label for="dv_${key}">${label}</label><output></output><input type="range" id="dv_${key}" min="${min}" max="${max}" step="${step}"></div>`;
  }
  h += `<h3>Test switches</h3>${tog('dvCol', 'Show collision shapes')}${tog('dvInv', "Can't be hurt")}${tog('dvOff', 'Enemies off')}${tog('dvSlow', 'Slow motion (¼ speed)')}${tog('dvBeat', 'Attacks land on the beat')}${tog('dvStats', 'Show numbers (frame rate, attackers)')}
    <div class="row"><label for="dvTilt">Look-down camera</label><select id="dvTilt" style="grid-column:1/-1;font:inherit;padding:6px;border-radius:8px"><option value="0">Off</option><option value="1">Full</option><option value="2">Gentle</option></select></div>
    <h3>Teleport</h3><div class="btnrow">${Object.keys(SPOTS).map(n => `<button data-spot="${n}">${n}</button>`).join('')}</div>
    <h3>Share</h3><div class="btnrow"><button id="dvCopy">Copy settings</button><button id="dvPaste">Use pasted settings</button><button id="dvReset">Reset all</button></div>
    <p id="dvNote"></p><textarea id="dvBox" spellcheck="false" placeholder='Paste settings here, like {"jump3": 6}'></textarea>`;
  el.innerHTML = h;
  note = $('dvNote'); box = $('dvBox');
  for (const row of el.querySelectorAll('.row[data-k]')) {
    const key = row.dataset.k, input = row.querySelector('input'), out = row.querySelector('output'), d = digits(+input.step);
    rows[key] = {row, input, out, d};
    input.addEventListener('input', () => { CFG[key] = +input.value; show(key); applied(key); saveTuning(); });
  }
  $('dvCol').addEventListener('change', e => { G.colView = e.target.checked; setColView(G.colView); });
  $('dvInv').addEventListener('change', e => { G.invincible = e.target.checked; });
  $('dvOff').addEventListener('change', e => { setEnemiesOff(e.target.checked); });
  $('dvSlow').addEventListener('change', e => { G.slow = e.target.checked ? 0.25 : 1; });
  $('dvBeat').addEventListener('change', e => { CFG.beatSync = e.target.checked ? 1 : 0; saveTuning(); });
  $('dvStats').addEventListener('change', e => { G.stats = e.target.checked; $('statsChip').classList.toggle('on', G.stats); });
  $('dvTilt').addEventListener('change', e => { act.setTilt?.(+e.target.value); });
  for (const b of el.querySelectorAll('[data-spot]')) b.addEventListener('click', () => {
    const [x, y, z] = SPOTS[b.dataset.spot];
    P.pos.set(x, y + 0.05, z); P.vel.set(0, 0, 0); P.grounded = false; P.jumps = 1; P.dodgeT = 0; P.safe.set(x, y, z); C.ty = y;
    note.textContent = `Moved to ${b.dataset.spot}.`;
  });
  $('dvCopy').addEventListener('click', () => {
    const t = JSON.stringify(changedTuning());
    box.value = t; box.classList.add('on'); box.select();
    const done = ok => { note.textContent = t === '{}' ? 'Everything is at its default.' : ok ? 'Copied. Paste it into a message to Claude.' : 'Select the text below and copy it.'; };
    try { navigator.clipboard.writeText(t).then(() => done(true), () => done(false)); } catch (err) { done(false); }
  });
  $('dvPaste').addEventListener('click', () => {
    if (!box.classList.contains('on') || !box.value.trim()) { box.classList.add('on'); box.focus(); note.textContent = 'Paste the settings into the box, then press this again.'; return; }
    try { const o = JSON.parse(box.value); resetTuning(); loadTuning(o); saveTuning(); musicReset(); C.pitch = CFG.camPitch * DEG; refreshDev(); note.textContent = 'Settings applied.'; }
    catch (err) { note.textContent = "That isn't valid settings text."; }
  });
  $('dvReset').addEventListener('click', () => { resetTuning(); musicReset(); C.pitch = CFG.camPitch * DEG; refreshDev(); act.setTilt?.(CFG.tiltMode); note.textContent = 'Back to the defaults.'; });
  $('dvClose').addEventListener('click', () => closeDev());
  $('dvPlay').addEventListener('click', () => { closeDev(); act.resume?.(); });
  refreshDev();
}
export function openDev() {
  // on a touchscreen the panel would cover the buttons, so the game pauses while it is open; with a keyboard it keeps running
  if (TOUCH && G.state === 'playing') act.pause?.();
  refreshDev(); note.textContent = ''; el.classList.add('on');
}
export function closeDev() { el.classList.remove('on'); box.classList.remove('on'); if (document.activeElement && el.contains(document.activeElement)) document.activeElement.blur(); }
export function toggleDev() { if (devOpen()) closeDev(); else openDev(); }
