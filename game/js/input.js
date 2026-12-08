// Controls.
//   Touch: the left part of the screen is a floating stick (put your thumb down anywhere there), dragging on the right
//          turns the camera, the orange button jumps and the blue one dodges.
//   Keys:  WASD or arrows move, Q/E turn the camera, Space (or K, J) jumps, Shift (or L, X) dodges, P pauses,
//          ` opens the tuning panel. Dragging with the mouse turns the camera.
//   Bots:  tests write input.bot = {wx, wz} (a direction on the ground) or {mx, my} (stick, relative to the camera),
//          plus jump and dodge (true while held).
// Moving is always relative to the camera: pushing up on the stick runs away from it.
import { G, C, input } from './state.js';
import { $ } from './util.js';

export let TOUCH = matchMedia('(pointer: coarse)').matches;
const act = {};   // main.js hands over what to do on start, pause, the tuning key and a switch to touch
export function bindActions(a) { Object.assign(act, a); }

const keys = new Set(), JUMP = ['Space', 'KeyK', 'KeyJ'], DODGE = ['ShiftLeft', 'ShiftRight', 'KeyL', 'KeyX'];
const touchEl = $('touch'), stickEl = $('stick'), knobEl = $('knob'), jbtn = $('jbtn'), dbtn = $('dbtn');
export const stick = {id: null, ox: 0, oy: 0, x: 0, y: 0};
const look = {id: null, lx: 0, ly: 0}, jumpIds = new Set(), dodgeIds = new Set(), STICK_R = 54;
const OWN_KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Home', 'End', 'PageUp', 'PageDown'];

addEventListener('keydown', e => {
  const tag = e.target && e.target.tagName;
  if (tag === 'TEXTAREA') { if (e.code === 'Escape') e.target.blur(); return; }
  if (tag === 'INPUT' && OWN_KEYS.includes(e.code)) return;          // a focused slider keeps its arrow keys
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (e.code === 'Backquote') { act.dev?.(); return; }
  if (e.repeat) return;
  keys.add(e.code);
  if (G.state === 'playing') { if (JUMP.includes(e.code)) input.jumpPressed = true; if (DODGE.includes(e.code)) input.dodgePressed = true; }
  if (e.code === 'KeyP' || e.code === 'Escape') act.pauseToggle?.();
  if ((e.code === 'Enter' || e.code === 'Space') && G.state === 'title') act.start?.();
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('gesturestart', e => e.preventDefault());

// which on-screen button a touch lands on (the nearer one if it is near both)
function buttonAt(x, y) {
  let best = null, bd = 1;
  for (const [name, el] of [['jump', jbtn], ['dodge', dbtn]]) {
    const r = el.getBoundingClientRect(); if (r.width <= 0) continue;
    const d = Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2)) / (r.width * 0.62);
    if (d < bd) { bd = d; best = name; }
  }
  return best;
}
touchEl.addEventListener('pointerdown', e => {
  if (e.pointerType === 'touch' && !TOUCH) { TOUCH = true; act.hints?.(); }
  if (G.state !== 'playing') return;
  e.preventDefault();
  try { touchEl.setPointerCapture(e.pointerId); } catch (err) { /* capture is optional */ }
  if (e.pointerType === 'mouse') { if (look.id === null) { look.id = e.pointerId; look.lx = e.clientX; look.ly = e.clientY; } return; }
  const b = buttonAt(e.clientX, e.clientY);
  if (b === 'jump') { jumpIds.add(e.pointerId); input.jumpPressed = true; jbtn.classList.add('down'); return; }
  if (b === 'dodge') { dodgeIds.add(e.pointerId); input.dodgePressed = true; dbtn.classList.add('down'); return; }
  if (e.clientX < innerWidth * 0.45 && stick.id === null) {
    stick.id = e.pointerId; stick.ox = e.clientX; stick.oy = e.clientY; stick.x = stick.y = 0;
    stickEl.style.transform = `translate(${e.clientX}px,${e.clientY}px)`; knobEl.style.transform = 'translate(0px,0px)'; stickEl.classList.add('on');
  } else if (look.id === null) { look.id = e.pointerId; look.lx = e.clientX; look.ly = e.clientY; }
});
touchEl.addEventListener('pointermove', e => {
  if (e.pointerId === look.id) { input.lookDX += e.clientX - look.lx; input.lookDY += e.clientY - look.ly; look.lx = e.clientX; look.ly = e.clientY; return; }
  if (e.pointerId !== stick.id) return;
  let dx = e.clientX - stick.ox, dy = e.clientY - stick.oy; const m = Math.hypot(dx, dy);
  if (m > STICK_R) { stick.ox += dx / m * (m - STICK_R); stick.oy += dy / m * (m - STICK_R); dx = e.clientX - stick.ox; dy = e.clientY - stick.oy; }   // the stick follows a thumb that slides past its edge
  const mm = Math.hypot(dx, dy) / STICK_R, s = mm < 0.14 ? 0 : Math.min(1, (mm - 0.14) / 0.86) / mm;   // a small dead zone in the middle
  stick.x = dx / STICK_R * s; stick.y = dy / STICK_R * s;
  stickEl.style.transform = `translate(${stick.ox}px,${stick.oy}px)`; knobEl.style.transform = `translate(${dx}px,${dy}px)`;
});
const lift = e => {
  if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; stickEl.classList.remove('on'); }
  if (e.pointerId === look.id) look.id = null;
  if (jumpIds.delete(e.pointerId) && jumpIds.size === 0) jbtn.classList.remove('down');
  if (dodgeIds.delete(e.pointerId) && dodgeIds.size === 0) dbtn.classList.remove('down');
};
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) touchEl.addEventListener(ev, lift);

export function releaseAll() {
  stick.id = null; look.id = null; stick.x = stick.y = 0; jumpIds.clear(); dodgeIds.clear(); keys.clear();
  stickEl.classList.remove('on'); jbtn.classList.remove('down'); dbtn.classList.remove('down');
  input.jumpPressed = input.dodgePressed = false; input.lookDX = input.lookDY = 0;
}
// Q/E (and a bot's look) turn the camera: +1 turns the view left
export function keyTurn() { return input.bot ? (input.bot.turn || 0) : (keys.has('KeyQ') ? 1 : 0) - (keys.has('KeyE') ? 1 : 0); }

// once per physics step: turn the controls into a wish direction on the ground
export function readInput() {
  let mx = 0, my = 0;
  const B = input.bot;
  if (B) {
    if (B.jump && !input.botJump) input.jumpPressed = true; input.botJump = !!B.jump;
    if (B.dodge && !input.botDodge) input.dodgePressed = true; input.botDodge = !!B.dodge;
    if (B.wx !== undefined || B.wz !== undefined) {
      let wx = B.wx || 0, wz = B.wz || 0; const m = Math.hypot(wx, wz); if (m > 1) { wx /= m; wz /= m; }
      input.wx = wx; input.wz = wz; return;
    }
    mx = B.mx || 0; my = B.my || 0;
  } else {
    if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) my += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) my -= 1;
    if (stick.id !== null) { mx = stick.x; my = -stick.y; }
  }
  const m = Math.hypot(mx, my); if (m > 1) { mx /= m; my /= m; }
  // the camera looks along (-sin yaw, -cos yaw); its right is (cos yaw, -sin yaw)
  const s = Math.sin(C.yaw), c = Math.cos(C.yaw);
  input.wx = -s * my + c * mx; input.wz = -c * my - s * mx;
}
