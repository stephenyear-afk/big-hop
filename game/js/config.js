// Every tuning number in one place. The tuning panel edits these live and remembers changes on this device.
import { store } from './util.js';

export const CFG = {
  // moving
  run: 6.2, gAcc: 42, gDec: 36, aAcc: 20,
  // jumping: three jumps per airtime; press at the top of each hop for full height
  jump1: 4.0, jump2: 4.0, jump3: 5.0, g: 24, fallMul: 1.2, maxFall: 28, coyote: 0.1, buffer: 0.12,
  R: 0.35, step: 0.45,
  // dodging (values from Bunny vs Bunny v0.3)
  dodgeSpeed: 19, dodgeTime: 0.19, dodgeCD: 0.9, iframes: 0.16,
  // health
  hearts: 3, inv: 1.4, stun: 0.4, stompBounce: 3.0,
  // camera (angles in degrees)
  camDist: 7, camHeight: 1.1, camPitch: -17, camLazy: 1.2, camSens: 0.006,
  tilt2: -48, tilt3: -64, tiltFall: -40, tiltMode: 1,
  // attacks
  tokens: 2, warnMin: 0.6, beatSync: 1, bpm: 124,
  // world
  islandR: 34, voidY: -30
};
export const DEFAULTS = { ...CFG };

// The tuning panel's sliders: key, label, min, max, step
export const TUNE = [
  ['Jump', [['jump1', 'Jump 1 height (m)', 1, 8, 0.1], ['jump2', 'Jump 2 height (m)', 0, 8, 0.1], ['jump3', 'Jump 3 height (m)', 0, 10, 0.1],
    ['g', 'Gravity (m/s²)', 8, 50, 1], ['fallMul', 'Falls faster than rises (×)', 1, 2.5, 0.05], ['run', 'Run speed (m/s)', 3, 12, 0.1], ['aAcc', 'Steering in the air', 0, 60, 1]]],
  ['Dodge', [['dodgeSpeed', 'Dodge speed (m/s)', 6, 40, 0.5], ['dodgeTime', 'Dodge length (s)', 0.06, 0.5, 0.01], ['dodgeCD', 'Dodge cooldown (s)', 0, 3, 0.05], ['iframes', 'Untouchable during dodge (s)', 0, 0.5, 0.01]]],
  ['Camera', [['camDist', 'Distance (m)', 3, 16, 0.1], ['camHeight', 'Aim height (m)', 0, 3, 0.05], ['camPitch', 'Resting angle (°)', -60, 10, 1], ['camLazy', 'Swings behind you after (s)', 0.2, 6, 0.1], ['camSens', 'Drag sensitivity', 0.002, 0.015, 0.0005],
    ['tilt2', 'Look-down on jump 2 (°)', -85, 0, 1], ['tilt3', 'Look-down on jump 3 (°)', -85, 0, 1], ['tiltFall', 'Look-down on long falls (°)', -85, 0, 1]]],
  ['Attacks', [['tokens', 'Attackers at once', 1, 6, 1], ['warnMin', 'Shortest warning (s)', 0.2, 2, 0.05], ['bpm', 'Music tempo (beats/min)', 70, 180, 1]]]
];

export const jumpH = k => [CFG.jump1, CFG.jump2, CFG.jump3][k];
export const jumpV = k => Math.sqrt(2 * CFG.g * jumpH(k));

const KEY = 'bighop-p0-tuning';
export function loadTuning(saved) {
  const t = saved || store.get(KEY, null);
  if (t && typeof t === 'object') for (const k in t) if (k in CFG && typeof t[k] === 'number' && Number.isFinite(t[k])) CFG[k] = t[k];
}
export function changedTuning() { const o = {}; for (const k in CFG) if (CFG[k] !== DEFAULTS[k]) o[k] = CFG[k]; return o; }
export function saveTuning() { store.set(KEY, changedTuning()); }
export function resetTuning() { Object.assign(CFG, DEFAULTS); saveTuning(); }
