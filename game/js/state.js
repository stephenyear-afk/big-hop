// The game's shared, changing state. Modules read and write these objects directly.
import * as THREE from 'three';

// game: what screen we're on, the clocks, and run statistics
export const G = {state: 'boot', clock: 0, simT: 0, time: 0, stomps: 0, falls: 0, hits: 0, dodged: 0, attacks: 0, hitBy: {}, ending: null, endT: 0,
  best: null, newBest: false, manual: false, open: false, hitStop: 0, shake: 0, slow: 1, invincible: false, colView: false, stats: false};

// player: position and speed in metres and metres per second; face is the way the bunny looks (radians)
export const P = {pos: new THREE.Vector3(0, 0, 24), vel: new THREE.Vector3(), face: Math.PI, grounded: true, on: null, floor: 0,
  jumps: 0, coyote: 0, buf: 0, hearts: 3, carrots: 0, invT: 0, stunT: 0, iframeT: 0, dodgeT: 0, dodgeCD: 0, airDodge: true,
  dodgeDir: new THREE.Vector3(0, 0, -1), safe: new THREE.Vector3(0, 0, 24), safeT: 0, fromY: 0, tiltT: 0,
  hop: 0, sq: 0, sqV: 0, ear: 0, earV: 0, spin: 0, tumble: 0};

// input after reading the controls: a wish direction in world space (length up to 1), button presses, camera drag
export const input = {wx: 0, wz: 0, jumpPressed: false, dodgePressed: false, lookDX: 0, lookDY: 0, bot: null, botJump: false, botDodge: false};

// camera: yaw and pitch of the orbit around the bunny (radians), time since the player last turned it
export const C = {yaw: 0, pitch: -0.3, idle: 9, tiltA: 0, tiltW: 0, ty: 0, tyV: 0};
