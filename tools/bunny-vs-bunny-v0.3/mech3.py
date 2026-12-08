import json
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))  # tools/, where harness.py lives
from harness import game_page
JS = r'''() => {
  const B = window.__bvb, {G, P, D, input, CFG, LIFT, CARROTS, NINJAS} = B, out = {};
  const step = (s, bot) => { const n = Math.round(s * 120); for (let i = 0; i < n; i++) { input.bot = typeof bot === 'function' ? bot(i / 120) : (bot || {}); B.sim(1 / 120); } };
  const fresh = (n, pos) => { B.startGame(); G.manual = true; D.next = 1e9; for (const c of CARROTS) if (c.id < n) { c.done = true; } P.carrots = n; B.setJump(B.JT(n)); if (n >= 3) G.cp = 'camp';
    if (pos) { P.pos.set(...pos); } P.vel.set(0, 0, 0); P.grounded = false; P.fromY = P.peakY = P.pos.y; step(0.5); D.t = 0; D.next = 1e9; };
  // 1. apex equals the jump stat, minus the fixed-step loss
  out.apex = [0, 3, 6, 9, 11].map(n => { fresh(n, [0, 0.2, 10]); const y0 = P.pos.y; let top = 0; step(3, () => ({jump: true})); top = G.topAlt; return {n, J: +P.J.toFixed(2), apex: +(top - y0).toFixed(2)}; });
  // 2. ground dodge distance and speed
  fresh(3, [0, 0.2, 10]); { const x0 = P.pos.x; step(1 / 120, {x: 1, z: 0, dodge: true}); step(0.25, {x: 1, z: 0}); out.dodgeDist = +(P.pos.x - x0).toFixed(2); }
  // 3. cooldown: a second press 0.5 s later does nothing, one at 1.0 s works
  fresh(3, [0, 0.2, 10]); step(1 / 120, {x: 1, dodge: true}); step(0.5, {}); { step(1 / 120, {x: -1, dodge: true}); out.cdBlocked = P.dodgeT <= 0; step(0.5, {}); step(1 / 120, {x: -1, dodge: true}); out.cdReady = P.dodgeT > 0; }
  // 4. one air dodge per jump, no height gain, recharged on landing
  fresh(9, [0, 0.2, 10]); { step(0.2, () => ({jump: true})); step(1 / 120, {x: 1, jump: true, dodge: true}); out.airDodge1 = P.dodgeT > 0; out.airDodgeApexBelowJ = G.topAlt <= P.J + 0.25; P.pos.set(18, 60, -18); P.vel.set(0, 0, 0); step(1.0, {}); step(1 / 120, {x: -1, dodge: true}); out.airDodge2Blocked = P.dodgeT <= 0 && !P.grounded; step(4, {}); out.rechargedOnLanding = P.grounded && P.airDodge; }
  // 5. a ground dodge stops at a ledge edge instead of throwing you off
  { fresh(3, null); const L = B.SOLIDS.find(p => p.tag === 'ledge'); const r = Math.hypot(L.x, L.z), ix = -L.x / r, iz = -L.z / r; P.pos.set(L.x + ix * 1.6, L.h + 0.1, L.z + iz * 1.6); P.vel.set(0, 0, 0); P.grounded = false; step(0.3, {}); step(1 / 120, {x: ix, z: iz, dodge: true}); step(0.5, {}); out.edgeBrake = {onLedge: Math.abs(P.pos.y - L.h) < 0.01 && P.grounded, y: +P.pos.y.toFixed(2)}; }
  // 6. landing on the plateau from above stays on the plateau (the old wall check pushed you into the canyon)
  fresh(6, [18, 20, -18]); step(1.5, {}); out.plateauLanding = {y: +P.pos.y.toFixed(2), r: +Math.hypot(P.pos.x, P.pos.z).toFixed(2)};
  // 7. the canyon wall holds from inside
  fresh(3, [0, 0.2, -18]); step(2, {x: 0, z: -1}); out.wall = {y: +P.pos.y.toFixed(2), r: +Math.hypot(P.pos.x, P.pos.z).toFixed(2)};
  // 8. big falls: a leap off the cliff into the canyon is not one, a fall from the top branches to the plateau is
  fresh(4, [0, 9.3, -27]); { const f0 = G.falls; P.pos.set(0, 9.05, -24.6); step(0.1, {}); step(2.5, t => ({z: 1, jump: t < 0.6})); out.cliffLeapCounted = G.falls - f0; }
  fresh(8, [20, 9.3, -40]); { const f0 = G.falls; P.pos.set(20, 53, -40); P.vel.set(0, 0, 0); P.grounded = false; P.fromY = 53; step(3, {}); out.bigFallCounted = G.falls - f0; out.bigFallLand = +P.pos.y.toFixed(1); }
  // 9. the tangled balloon: stepping on frees it and rides to the top; it comes back when you fall away
  fresh(9, null); { const L = LIFT.plat; P.pos.set(L.x, L.y + 1, L.z); P.vel.set(0, 0, 0); P.grounded = false; step(0.5, {}); out.liftFreed = LIFT.freed && LIFT.state === 'rising'; step(7, {}); out.liftTop = {state: LIFT.state, y: +P.pos.y.toFixed(1)};
    P.pos.set(20, 60, -40); P.vel.set(0, 0, 0); P.grounded = false; step(4, {}); out.liftReturns = LIFT.state; step(9, {}); out.liftDocked = {state: LIFT.state, y: +L.y.toFixed(1)}; }
  // 10. ninjas: none on branches, some on the dojo and the plateau
  { fresh(6, null); const b = B.BR.c1; P.pos.set((b.x1 + b.x2) / 2, b.h + 0.1, (b.z1 + b.z2) / 2); P.vel.set(0, 0, 0); P.grounded = false; step(0.3, {}); out.spawnOnBranch = B.spawnNinja(0.5); }
  { fresh(7, null); P.pos.set(B.DOJO.x + 3.5, B.DOJO.h + 0.1, B.DOJO.z); P.vel.set(0, 0, 0); P.grounded = false; step(0.3, {}); out.spawnOnDojo = B.spawnNinja(0.5); for (const n of NINJAS) n.state = 'off'; }
  // 11. a kick at the dojo's edge does not knock you off (the rail)
  { fresh(7, null); const X = B.DOJO.x, Z = B.DOJO.z, R = B.DOJO.r; P.pos.set(X + R - 0.7, B.DOJO.h + 0.1, Z); P.vel.set(0, 0, 0); P.grounded = false; step(0.3, {}); const h0 = P.hearts;
    B.spawnNinja(0.5, {x: X + R - 1.8, z: Z, y: B.DOJO.h, tele: 0.3, type: 'round'}); step(2, {}); out.dojoKick = {hit: P.hearts < h0, stillOnDeck: Math.abs(P.pos.y - B.DOJO.h) < 0.05, r: +Math.hypot(P.pos.x - X, P.pos.z - Z).toFixed(2)}; }
  // 12. dodge i-frames: a round kick timed onto you misses when you dodge just before it lands; without the dodge it hits
  for (const dodge of [false, true]) { fresh(3, [0, 0.2, 8]); const h0 = P.hearts; B.spawnNinja(0.5, {x: 0.9, z: 8, y: 0, tele: 0.4, type: 'round'}); step(0.4 - 0.08, {}); step(1 / 120, {dodge}); step(1, {}); out[dodge ? 'kickDodged' : 'kickNoDodge'] = {hit: P.hearts < h0, dodges: G.dodges}; }
  // 13. K.O. keeps carrots and respawns at the camp; the golden carrot wins
  { fresh(5, [0, 9.3, -27]); G.cp = 'camp'; P.pos.set(20, 0.2, 0); step(0.3, {}); P.hearts = 1; B.spawnNinja(0.5, {x: 20.9, z: 0, y: 0, tele: 0.3, type: 'round'}); step(3, {}); const ko = G.state === 'end' && G.ending === 'ko'; B.getBackUp(); G.manual = true; out.ko = {ko, carrots: P.carrots, J: +P.J.toFixed(2), at: P.pos.toArray().map(v => +v.toFixed(1)), hearts: P.hearts}; }
  { fresh(11, null); const c = B.CL.gold; P.pos.set(c.x, c.h + 0.7, c.z + 2); P.vel.set(0, 0, 0); P.grounded = false; step(0.4, {}); step(2, {x: 0, z: -0.6}); step(3, {}); out.win = {state: G.state, ending: G.ending}; }
  input.bot = null; G.manual = false;
  return out;
}'''
with game_page() as (page, ctx):
    r = page.evaluate(JS)
    for k, v in r.items(): print(f'{k:<22} {v}')
    print([l for l in page.logs if 'GPU stall' not in l][:5] or 'no console errors')
