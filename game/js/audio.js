// Sound, made live with the Web Audio API: no sound files. The music is locked to the game's own clock (G.simT),
// so an attack timed to land on a beat really lands on the beat you hear.
import { G } from './state.js';
import { CFG } from './config.js';

export const AUD = {ctx: null, master: null, noise: null, muted: false};
export const now = () => (AUD.ctx ? AUD.ctx.currentTime : 0);
export function audioInit() {
  if (AUD.ctx) { if (AUD.ctx.state === 'suspended') AUD.ctx.resume().catch(() => {}); return; }
  try {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = new AC(); AUD.ctx = c;
    AUD.master = c.createGain(); AUD.master.gain.value = AUD.muted ? 0 : 0.55; AUD.master.connect(c.destination);
    const b = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; AUD.noise = b;
    if (c.state === 'suspended') c.resume().catch(() => {});
  } catch (e) { AUD.ctx = null; }
}
export function setMasterMuted(m) { AUD.muted = !!m; if (AUD.master) AUD.master.gain.setValueAtTime(AUD.muted ? 0 : 0.55, now()); }
function env(g, t, peak, dur) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); }
export function tone(type, f0, f1, dur, vol, at) {
  const c = AUD.ctx; if (!c || AUD.muted) return; const t = Math.max(c.currentTime, at || 0);
  const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  env(g, t, vol, dur); o.connect(g); g.connect(AUD.master); o.start(t); o.stop(t + dur + 0.05);
}
export function hiss(dur, f0, f1, q, vol, type, at) {
  const c = AUD.ctx; if (!c || AUD.muted) return; const t = Math.max(c.currentTime, at || 0);
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = AUD.noise;
  f.type = type || 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  env(g, t, vol, dur); s.connect(f); f.connect(g); g.connect(AUD.master); s.start(t, Math.random() * 0.4); s.stop(t + dur + 0.05);
}
export const SFX = {
  jump: k => { tone('sine', 300 + 130 * k, 700 + 330 * k, 0.17 + 0.05 * k, 0.2); tone('triangle', 600 + 260 * k, 1400 + 500 * k, 0.1, 0.05); },
  land: k => hiss(0.08 + 0.08 * k, 520, 110, 0.7, 0.1 + 0.28 * k, 'lowpass'),
  dash: () => { hiss(0.16, 900, 3600, 1.2, 0.22, 'bandpass'); tone('triangle', 520, 990, 0.1, 0.06); },
  dodged: () => tone('triangle', 990, 1480, 0.11, 0.1),
  stomp: () => { tone('square', 620, 120, 0.16, 0.12); hiss(0.1, 1800, 400, 0.8, 0.25, 'bandpass'); tone('sine', 880, 1760, 0.18, 0.08, now() + 0.05); },
  carrot: () => { const t = now(); hiss(0.05, 3200, 2100, 1.4, 0.24, 'bandpass', t); [784, 988, 1319, 1568].forEach((f, i) => tone('triangle', f, f, 0.16, 0.13, t + 0.06 + i * 0.07)); },
  open: () => { const t = now(); [523, 659, 784, 1047, 1319].forEach((f, i) => tone('sine', f, f, 0.4, 0.09, t + i * 0.09)); hiss(0.6, 800, 5000, 1, 0.08, 'bandpass', t); },
  hit: () => { tone('square', 210, 52, 0.28, 0.2); hiss(0.14, 2200, 260, 0.7, 0.4, 'lowpass'); },
  fall: () => tone('sine', 900, 160, 0.9, 0.12),
  win: () => { const t = now(); [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone('triangle', f, f, 0.22, 0.16, t + i * 0.11)); },
  ko: () => { const t = now(); [523, 415, 349, 262].forEach((f, i) => tone('square', f, f * 0.97, 0.2, 0.1, t + i * 0.17)); },
  // the three warnings and their strikes
  warnArc: () => { tone('square', 1180, 1500, 0.08, 0.05); hiss(0.25, 3000, 6000, 2, 0.05, 'bandpass'); },
  kick: () => { hiss(0.18, 600, 3000, 1, 0.3, 'bandpass'); tone('square', 180, 90, 0.12, 0.1); },
  warnLine: () => { tone('sine', 220, 520, 0.35, 0.12); tone('sine', 330, 700, 0.35, 0.05, now() + 0.05); },
  tongue: () => { hiss(0.14, 1800, 600, 1.5, 0.3, 'bandpass'); tone('sine', 900, 260, 0.14, 0.12); },
  warnCircle: () => { tone('sine', 300, 900, 0.5, 0.08); hiss(0.5, 400, 2400, 1, 0.06, 'bandpass'); },
  whistle: () => tone('sine', 1600, 500, 0.6, 0.07),
  drop: () => { tone('sine', 120, 38, 0.45, 0.35); hiss(0.35, 900, 120, 0.7, 0.5, 'lowpass'); },
  shock: () => hiss(0.5, 300, 1600, 0.8, 0.18, 'bandpass')
};

// ---------- music on the game clock ----------
// eighth notes at CFG.bpm; step k sounds at game time k * spb/2
export const spb = () => 60 / CFG.bpm;
export const nextBeat = t => Math.ceil(t / spb() - 1e-6) * spb();
const NT = {C3: 130.81, F3: 174.61, G3: 196, A3: 220, C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880, C6: 1046.5};
const MEL = 'E5 - G5 - A5 - G5 E5 D5 - C5 - D5 E5 - - - - G5 - A5 - C6 A5 G5 E5 - D5 - E5 D5 C5 - - -'.split(' ');
const BASS = {0: 'C3', 8: 'A3', 16: 'F3', 24: 'G3'};
let lastStep = -1;
export function musicReset() { lastStep = Math.ceil(G.simT / (spb() / 2) - 1e-6) - 1; }   // the next step to play is the first at or after now
function playStep(k, t) {
  const s = ((k % 32) + 32) % 32, m = MEL[s], b = BASS[s];
  if (m !== '-') { tone('triangle', NT[m], NT[m], 0.26, 0.045, t); tone('sine', NT[m] * 2, NT[m] * 2, 0.1, 0.01, t); }
  if (b) tone('triangle', NT[b], NT[b], 0.9, 0.07, t);
  if (k % 2 === 0) tone('sine', 140, 50, 0.2, s % 8 === 0 ? 0.17 : 0.11, t);   // a kick drum on every beat
  else hiss(0.03, 7500, 6500, 1, 0.018, 'highpass', t);
}
export function musicTick() {
  const c = AUD.ctx; if (!c || AUD.muted || G.state !== 'playing') return;
  const half = spb() / 2;
  let k = lastStep + 1;
  if (k * half < G.simT - 0.05) k = Math.ceil(G.simT / half);   // fell behind (a pause or a slow frame): skip ahead
  while (k * half <= G.simT + 0.12) { playStep(k, c.currentTime + Math.max(0, (k * half - G.simT) / G.slow)); lastStep = k; k++; }
}
