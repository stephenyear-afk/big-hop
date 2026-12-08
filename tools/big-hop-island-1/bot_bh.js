// Route bot for Big Hop. Hops platform to platform using the game's own physics (B.sim),
// with human-like noise: jump timing error around each apex, and depth misjudgement that shrinks as the target gets closer.
window.BOT = (() => {
  const B = window.__bh, {P, G, CFG, JV, input, PLATS} = B, DT = 1 / 120;
  let rng = 1;
  const rnd = () => (rng = (rng * 16807) % 2147483647) / 2147483647;
  const gauss = () => { let u = 0; while (u === 0) u = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rnd()); };
  // st: s.d. of jump-press timing around the apex (s); sd: relative depth error; react: seconds of delay before mid-air corrections
  const TIERS = {perfect: {st: 0, sd: 0, react: 0}, ace: {st: 0.05, sd: 0.06, react: 0.15}, regular: {st: 0.10, sd: 0.12, react: 0.22}, casual: {st: 0.16, sd: 0.2, react: 0.3}};
  const find = (x, z, y) => PLATS.find(p => Math.abs(p.x - x) < 0.01 && Math.abs(p.z - z) < 0.01 && Math.abs(p.h - y) < 0.01);
  const airtime = (n, dy) => { let t = 0, a = 0; for (let k = 0; k < n; k++) { t += JV[k] / CFG.g; a += CFG.jumps[k]; } const fall = a - dy; return fall < 0 ? null : t + Math.sqrt(2 * fall / (CFG.g * CFG.fallMul)); };
  const setW = (wx, wz) => { const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw); input.bot.my = wx * fx + wz * fz; input.bot.mx = wx * rx + wz * rz; };
  // a ninja close by on the same level: jump and come down on it
  const threat = () => B.ENEMIES.find(e => e.alive && Math.hypot(e.x - P.pos.x, e.z - P.pos.z) < 3.0 && Math.abs(e.y - P.pos.y) < 0.8);
  function hop(T, n, tier, opts) {
    opts = opts || {}; const sk = TIERS[tier]; input.bot = {mx: 0, my: 0, turn: 0, jump: false};
    const dErr = gauss() * sk.sd, press = [0, gauss() * sk.st, gauss() * sk.st];
    let t = 0, airborne = false, lag = [], foe = null;
    while (t < 20) {
      let tx = T.x, tz = T.z;
      if (foe && !foe.alive) foe = null;
      if (foe) { tx = foe.x; tz = foe.z; }
      const dx = tx - P.pos.x, dz = tz - P.pos.z, d = Math.hypot(dx, dz);
      // what the player believes: the target is a bit nearer or farther than it is, by a share of the distance
      const pd = Math.max(0, d * (1 + dErr)), ux = d > 1e-3 ? dx / d : 0, uz = d > 1e-3 ? dz / d : 0;
      if (P.grounded) {
        if (airborne) { airborne = false; lag = []; if (foe) foe = null; else break; }     // landed (after a stomp try, carry on)
        if (opts.fight && !foe && P.stunT <= 0) { const e = threat(); if (e) { foe = e; P.yaw = Math.atan2(-(e.x - P.pos.x), -(e.z - P.pos.z)); input.jumpPressed = true; B.sim(DT); t += DT; continue; } }
        P.yaw = Math.atan2(-dx, -dz);
        let go = false;
        if (n > 0) {
          const at = airtime(n, T.y - P.pos.y), reach = at ? at * CFG.run * 0.72 : 0;
          if (pd <= reach || pd < 0.4) go = true;
          if (B.floorAt(P.pos.x + ux * 0.45, P.pos.z + uz * 0.45, P.pos.y + 0.01) < P.pos.y - 0.3) go = true;   // at the edge
        }
        if (go) input.jumpPressed = true;
        setW(ux, uz);
      } else {
        airborne = true;
        // mid-air steering, acted on with a reaction lag
        lag.push([ux, uz, pd]); const [lx, lz, lpd] = lag.length > sk.react / DT ? lag.shift() : lag[0];
        const vdes = Math.min(CFG.run, lpd * 2.2) / CFG.run; setW(lx * vdes, lz * vdes);
        if (!foe && P.jumps >= 1 && P.jumps < n) {
          // e < 0: pressed |e| seconds before the top of the hop; e > 0: pressed e seconds after it
          const e = press[P.jumps], tTo = P.vel.y > 0 ? P.vel.y / CFG.g : P.vel.y / (CFG.g * CFG.fallMul);
          if (e <= 0 ? tTo <= -e : -tTo >= e) input.jumpPressed = true;
        }
      }
      B.sim(DT); t += DT;
      if (G.state !== 'playing' || G.ending) break;
    }
    input.bot = {mx: 0, my: 0, turn: 0, jump: false};
    for (let i = 0; i < 30; i++) B.sim(DT);
    const on = P.on, ok = G.ending === 'win' || (P.grounded && Math.abs(P.pos.y - T.y) < 0.35 && (T.p ? on === T.p : on === null));
    // a carrot sits in the middle of this platform: walk over to it
    if (ok && opts.carrot && !opts.carrot.done) walkTo(opts.carrot.x, opts.carrot.z, opts);
    return {ok, t: +t.toFixed(2), at: P.pos.toArray().map(v => +v.toFixed(1)), on: on ? on.tag : 'ground'};
  }
  function walkTo(x, z, opts) {
    for (let i = 0; i < 600; i++) {
      const dx = x - P.pos.x, dz = z - P.pos.z, d = Math.hypot(dx, dz);
      if (d < 0.3 || (opts.carrot && opts.carrot.done)) break;
      if (opts.fight && P.grounded) { const e = threat(); if (e) break; }
      P.yaw = Math.atan2(-dx, -dz); input.bot = {mx: 0, my: Math.min(1, d * 1.5), turn: 0, jump: false};
      B.sim(DT);
    }
    input.bot = {mx: 0, my: 0, turn: 0, jump: false}; for (let i = 0; i < 10; i++) B.sim(DT);
  }
  function legs() {
    const S1 = find(-5, 16, 1.6), S2 = find(-9, 12.5, 3.2), M3 = find(-11, 4, 4), LK = find(-15, -3, 11.5), M1 = find(5, 15, 3.5), M2 = find(9, 9.5, 6.8), BR = B.BRIDGE, F = B.PADS, TW = find(0, -12, 24), FL = find(0, -28.5, 0.4);
    const T = (p, dx, dz) => ({x: p.x + (dx || 0), z: p.z + (dz || 0), y: p.h, p});
    return [
      {name: 'start→step (carrot 1)', from: {x: 0, y: 0, z: 24}, T: T(S1), n: 1, carrot: B.CARROTS[0]},
      {name: 'step→high step', from: T(S1), T: T(S2), n: 1},
      {name: 'high step→orange mushroom', from: T(S2), T: T(M3), n: 2},
      {name: 'mushroom→lookout (carrot 2)', from: T(M3), T: T(LK), n: 3, carrot: B.CARROTS[1]},
      {name: 'lookout→ground', from: T(LK), T: {x: -8, z: -3, y: 0, p: null}, n: 0},
      {name: 'ground→red mushroom', from: {x: -8, y: 0, z: -3}, T: T(M1), n: 2},
      {name: 'red→purple mushroom', from: T(M1), T: T(M2), n: 2},
      {name: 'purple→cloud bridge (carrot 3)', from: T(M2), T: T(BR), n: 2, carrot: B.CARROTS[2]},
      {name: 'bridge→pad 1', from: T(BR), T: T(F[0]), n: 2},
      {name: 'pad 1→pad 2', from: T(F[0]), T: T(F[1]), n: 2},
      {name: 'pad 2→pad 3', from: T(F[1]), T: T(F[2]), n: 2},
      {name: 'pad 3→pad 4', from: T(F[2]), T: T(F[3]), n: 2},
      {name: 'pad 4→tower (carrot 4)', from: T(F[3]), T: T(TW), n: 2, carrot: B.CARROTS[3]},
      {name: 'tower→warp flower', from: T(TW), T: T(FL), n: 3},
    ];
  }
  function place(f) { P.pos.set(f.x, f.y, f.z); P.vel.set(0, 0, 0); P.grounded = true; P.jumps = 0; P.on = null; P.invT = 9; for (let i = 0; i < 4; i++) B.sim(DT); }
  // each leg is tried from its start `tries` times; returns successes per leg
  function legStats(tier, tries, seed) {
    rng = seed; B.startGame(); G.manual = true; for (const e of B.ENEMIES) e.alive = false;
    const L = legs(), res = [];
    for (const leg of L) {
      let ok = 0; const fails = [];
      for (let i = 0; i < tries; i++) { P.hearts = 3; G.ending = null; G.endT = 0; G.state = 'playing'; place(leg.from); const r = hop(leg.T, leg.n, tier); if (r.ok) ok++; else if (fails.length < 3) fails.push(r); }
      res.push({leg: leg.name, ok, tries, fails});
    }
    return res;
  }
  // one full run, in order, with the real consequences: a miss puts you where you land, and the bot re-plans from there
  function fullRun(tier, seed, enemies, fight) {
    rng = seed; B.startGame(); G.manual = true; if (!enemies) for (const e of B.ENEMIES) e.alive = false;
    const L = legs(); let i = 0, hops = 0, misses = 0;
    while (i < L.length && hops < 90 && G.state === 'playing' && !G.ending) {
      const leg = L[i]; const r = hop(leg.T, leg.n, tier, {fight, carrot: leg.carrot}); hops++;
      if (r.ok) { i++; continue; }
      misses++;
      if (G.ending) break;
      // missed: wherever we are now, pick the leg that starts from here (ground legs restart the climb that was in progress)
      if (P.on === null && Math.abs(P.pos.y) < 0.2) i = (i <= 4) ? (B.CARROTS[0].done ? 1 : 0) : 5;
      else { const k = L.findIndex(l => l.T.p && P.on === l.T.p); if (k >= 0) i = k + 1; }
      if (i === 1) { const S1 = L[0].T; walkTo(S1.x + 3.2, S1.z, {}); i = 0; }
    }
    for (let k = 0; k < 400 && G.state === 'playing'; k++) B.sim(DT);
    return {won: G.state === 'end' && G.ending === 'win', time: +G.time.toFixed(1), hops, misses, falls: G.falls, hits: G.hits, stomps: G.stomps, hearts: P.hearts, carrots: P.carrots, state: G.state, ending: G.ending};
  }
  return {hop, legs, legStats, fullRun, TIERS};
})();
