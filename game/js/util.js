// Small helpers shared by every module.
export const TAU = Math.PI * 2, DEG = Math.PI / 180;
export const $ = id => document.getElementById(id);
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const rand = (a, b) => a + Math.random() * (b - a);
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const cubicOut = t => 1 - (1 - t) ** 3;
export const backOut = t => { const s = 1.7; t -= 1; return t * t * ((s + 1) * t + s) + 1; };
// seeded random, so the scenery comes out the same every time
let seed = 7;
export const srand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
// the shortest signed turn from angle a to angle b
export const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
export const angLerp = (a, b, t) => a + angDiff(a, b) * t;
export const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
// localStorage can be missing or full; the game must never break over it
export const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } }
};
