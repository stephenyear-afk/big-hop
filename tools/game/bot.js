// Route bot for the Phase 0 game: hops platform to platform along the island route, using the game's own physics
// (B.sim). Human-like noise: jump timing error around each apex, and misjudged distance that shrinks as the
// target gets closer. New here: it reacts to attack warnings like a person would, after a reaction time,
// sometimes not at all, by dodging, stepping clear of a chasing circle, or jumping a ring.
// The reaction numbers are guesses, not measurements: treat results as a comparison between settings, not as a forecast.
window.BOT = (() => {
  const B = window.__bh, {P, G, CFG, input, PLATS} = B, DT = 1 / 120;
  let rng = 1;
  const rnd = () => (rng = (rng * 16807) % 2147483647) / 2147483647;
  const gauss = () => { let u = 0; while (u === 0) u = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rnd()); };
  // st: s.d. of jump timing around the apex (s); sd: relative distance error; react: delay of mid-air corrections (s)
  // rt + |N| x rtSd: seconds from a warning appearing to acting on it; miss: chance of not reacting at all
  const TIERS = {
    perfect: {st: 0, sd: 0, react: 0, rt: 0.15, rtSd: 0, miss: 0},
    ace: {st: 0.05, sd: 0.06, react: 0.15, rt: 0.30, rtSd: 0.08, miss: 0.03},
    regular: {st: 0.10, sd: 0.12, react: 0.22, rt: 0.40, rtSd: 0.12, miss: 0.08},
    casual: {st: 0.16, sd: 0.2, react: 0.3, rt: 0.50, rtSd: 0.18, miss: 0.15}
  };
  const H = () => [CFG.jump1, CFG.jump2, CFG.jump3];
  const find = (x, z, y) => PLATS.find(p => Math.abs(p.x - x) < 0.01 && Math.abs(p.z - z) < 0.01 && Math.abs(p.h - y) < 0.01);
  const airtime = (n, dy) => { let t = 0, a = 0; for (let k = 0; k < n; k++) { t += B.jumpV(k) / CFG.g; a += H()[k]; } const fall = a - dy; return fall < 0 ? null : t + Math.sqrt(2 * fall / (CFG.g * CFG.fallMul)); };
  const stick = (wx, wz) => { input.bot.wx = wx; input.bot.wz = wz; };

  // ---------- reacting to attacks ----------
  let dodging = true, seen = new Map(), log = {attacks: 0, reacted: 0};
  // call every step; returns a stick override [wx, wz] while stepping clear of a chasing circle, else null
  function guard(sk) {
    if (!dodging) return null;
    let over = null;
    for (const e of B.ENEMIES) {
      if (!e.alive || e.off) continue;
      const warned = (e.kind === 'ninja' && e.state === 'windup') || (e.kind === 'frog' && e.state === 'aim') || (e.kind === 'hopper' && (e.state === 'crouch' || e.state === 'leap'));
      const ring = e.kind === 'hopper' && e.state === 'dazed' && e.t < 0.8;
      if (!warned && !ring) continue;
      const key = e.kind + e.home.x + ':' + e.hitAt + (ring ? 'r' : '');
      if (!seen.has(key)) { seen.set(key, {t: G.simT, rt: sk.rt + Math.abs(gauss()) * sk.rtSd, miss: rnd() < sk.miss, done: false, lead: 0.08 + rnd() * 0.25 + gauss() * sk.st}); log.attacks += !ring; }
      const s = seen.get(key);
      if (s.miss || G.simT - s.t < s.rt) continue;
      const inIt = B.threatsAt(P.pos.x, P.pos.z, P.pos.y).some(w => w.e === e);
      if (ring) {                                       // the ring: jump when it is about to reach you
        const r = 2.6 + 7.4 * Math.min(1, e.t / 0.8), d = Math.hypot(P.pos.x - e.x, P.pos.z - e.z);
        if (!s.done && P.grounded && d > r - 0.2 && d - r < 2.2) { input.jumpPressed = true; s.done = true; log.reacted++; }
        continue;
      }
      // the grasshopper lands on the beat: a player who has watched the circle jumps just before it lands,
      // which clears the ring too (a human anticipates this; a purely reactive one could not)
      if (e.kind === 'hopper' && !s.jumped && P.grounded && Math.hypot(P.pos.x - e.cx, P.pos.z - e.cz) < 10 && e.hitAt - G.simT <= s.lead && e.hitAt - G.simT > 0.02 && !inIt) {
        input.jumpPressed = true; s.jumped = true; log.reacted++; continue;
      }
      if (!inIt) continue;
      if (s.done) {                                     // already reacted but still (or again) inside: keep out of it
        if (e.kind === 'frog') { const sd = (P.pos.x - e.x) * Math.cos(e.aim) - (P.pos.z - e.z) * Math.sin(e.aim) >= 0 ? 1 : -1; over = [Math.cos(e.aim) * sd, -Math.sin(e.aim) * sd]; }
        else { const cx = e.kind === 'hopper' ? e.cx : e.x, cz = e.kind === 'hopper' ? e.cz : e.z, dx = P.pos.x - cx, dz = P.pos.z - cz, d = Math.hypot(dx, dz) || 1; over = [dx / d, dz / d]; }
        continue;
      }
      if (e.kind === 'hopper' && e.hitAt - G.simT > 0.45) {   // the circle still follows: run away from its centre
        const dx = P.pos.x - e.cx, dz = P.pos.z - e.cz, d = Math.hypot(dx, dz) || 1; over = [dx / d, dz / d]; continue;
      }
      if (P.grounded && P.dodgeCD <= 0) { const keep = Object.assign({}, input.bot); input.bot.wx = 0; input.bot.wz = 0; input.dodgePressed = true; B.sim(DT); Object.assign(input.bot, keep); s.done = true; log.reacted++; }
      else if (P.grounded && e.hitAt - G.simT <= 0.25) { input.jumpPressed = true; s.done = true; log.reacted++; }   // no dodge left: hop over it, late enough to still be up when it strikes
    }
    return over;
  }

  // ---------- one hop of the route ----------
  function hop(T, n, tier, opts) {
    opts = opts || {}; const sk = TIERS[tier]; input.bot = {wx: 0, wz: 0};
    const dErr = gauss() * sk.sd, press = [0, gauss() * sk.st, gauss() * sk.st];
    let t = 0, airborne = false, lag = [];
    while (t < 25) {
      const dx = T.x - P.pos.x, dz = T.z - P.pos.z, d = Math.hypot(dx, dz);
      const pd = Math.max(0, d * (1 + dErr)), ux = d > 1e-3 ? dx / d : 0, uz = d > 1e-3 ? dz / d : 0;
      const over = guard(sk);
      if (P.grounded) {
        if (airborne) { airborne = false; lag = []; break; }
        let go = false;
        if (n > 0 && !over) {
          const at = airtime(n, T.y - P.pos.y), reach = at ? at * CFG.run * 0.72 : 0;
          if (pd <= reach || pd < 0.4) go = true;
          if (B.floorAt(P.pos.x + ux * 0.45, P.pos.z + uz * 0.45, P.pos.y + 0.01) < P.pos.y - 0.3) go = true;   // at the edge
        }
        if (go && P.stunT <= 0) input.jumpPressed = true;
        if (over) stick(over[0], over[1]); else stick(ux, uz);
      } else {
        airborne = true;
        lag.push([ux, uz, pd]); const [lx, lz, lpd] = lag.length > sk.react / DT ? lag.shift() : lag[0];
        const vdes = Math.min(CFG.run, lpd * 2.2) / CFG.run; stick(lx * vdes, lz * vdes);
        if (P.jumps >= 1 && P.jumps < n) {
          const e = press[P.jumps], tTo = P.vel.y > 0 ? P.vel.y / CFG.g : P.vel.y / (CFG.g * CFG.fallMul);
          if (e <= 0 ? tTo <= -e : -tTo >= e) input.jumpPressed = true;
        }
      }
      B.sim(DT); t += DT;
      if (G.state !== 'playing' || G.ending) break;
    }
    input.bot = {wx: 0, wz: 0};
    for (let i = 0; i < 30 && G.state === 'playing'; i++) { guard(sk); B.sim(DT); }
    const on = P.on, ok = G.ending === 'win' || (P.grounded && Math.abs(P.pos.y - T.y) < 0.35 && (T.p ? on === T.p : on === null));
    if (ok && opts.carrot && !opts.carrot.done) walkTo(opts.carrot.x, opts.carrot.z, sk, opts);
    return {ok, t: +t.toFixed(2), at: P.pos.toArray().map(v => +v.toFixed(1)), on: on ? on.tag : 'ground'};
  }
  function walkTo(x, z, sk, opts) {
    for (let i = 0; i < 900 && G.state === 'playing'; i++) {
      const dx = x - P.pos.x, dz = z - P.pos.z, d = Math.hypot(dx, dz);
      if (d < 0.3 || (opts.carrot && opts.carrot.done)) break;
      const over = guard(sk), s = Math.min(1, d * 1.5);
      if (over) stick(over[0], over[1]); else stick(dx / d * s, dz / d * s);
      B.sim(DT);
    }
    input.bot = {wx: 0, wz: 0}; for (let i = 0; i < 10; i++) B.sim(DT);
  }
  function legs() {
    const S1 = find(-5, 16, 1.6), S2 = find(-9, 12.5, 3.2), M3 = find(-11, 4, 4), LK = find(-15, -3, 11.5), M1 = find(5, 15, 3.5), M2 = find(9, 9.5, 6.8), BR = B.BRIDGE || PLATS.find(p => p.tag === 'cloud'), F = B.PADS, TW = find(0, -12, 24), FL = find(0, -28.5, 0.4);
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
  // one full run, in order, with real consequences: a miss leaves you where you land, and the bot re-plans from there
  function fullRun(tier, seed, enemies, dodge) {
    rng = seed; dodging = !!dodge; seen = new Map(); log = {attacks: 0, reacted: 0};
    B.startGame(); G.manual = true; B.setEnemiesOff(!enemies); B.resetGame(); G.state = 'playing';
    const L = legs(); let i = 0, hops = 0, misses = 0;
    while (i < L.length && hops < 90 && G.state === 'playing' && !G.ending) {
      const leg = L[i]; const r = hop(leg.T, leg.n, tier, {carrot: leg.carrot}); hops++;
      if (r.ok) { i++; continue; }
      misses++;
      if (G.ending) break;
      if (P.on === null && Math.abs(P.pos.y) < 0.2) i = (i <= 4) ? (B.CARROTS[0].done ? 1 : 0) : 5;
      else { const k = L.findIndex(l => l.T.p && P.on === l.T.p); if (k >= 0) i = k + 1; }
      if (i === 1) { const S1 = L[0].T; walkTo(S1.x + 3.2, S1.z, TIERS[tier], {}); i = 0; }
    }
    for (let k = 0; k < 400 && G.state === 'playing'; k++) B.sim(DT);
    return {won: G.state === 'end' && G.ending === 'win', time: +G.time.toFixed(1), hops, misses, falls: G.falls, hits: G.hits, hitBy: G.hitBy, dodged: G.dodged,
      attacks: G.attacks, reacted: log.reacted, stomps: G.stomps, hearts: P.hearts, carrots: P.carrots, ending: G.ending};
  }
  // wander the ground among the enemies for `seconds`, walking between random spots; hearts never run out
  function arena(tier, seed, seconds, dodge) {
    rng = seed; dodging = !!dodge; seen = new Map(); log = {attacks: 0, reacted: 0};
    B.startGame(); G.manual = true; B.setEnemiesOff(false); B.resetGame(); G.state = 'playing';
    const sk = TIERS[tier], keepH = CFG.hearts; CFG.hearts = 999; P.hearts = 999; P.pos.set(4, 0, 6); input.bot = {wx: 0, wz: 0};
    let wx = 0, wz = 0, wt = 0;
    for (let k = 0; k < seconds * 120 && G.state === 'playing'; k++) {
      if (wt <= 0 || Math.hypot(wx - P.pos.x, wz - P.pos.z) < 0.6) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 15; wx = 2 + Math.sin(a) * r; wz = -2 + Math.cos(a) * r; wt = 4; }
      wt -= DT;
      const over = guard(sk), dx = wx - P.pos.x, dz = wz - P.pos.z, d = Math.hypot(dx, dz) || 1;
      if (over) stick(over[0], over[1]); else stick(dx / d, dz / d);
      B.sim(DT);
      if (P.pos.y < -2) P.pos.set(4, 0, 6);
    }
    CFG.hearts = keepH;
    return {attacks: G.attacks, hits: G.hits, hitBy: G.hitBy, dodged: G.dodged, reacted: log.reacted, minutes: seconds / 60};
  }
  return {hop, legs, fullRun, arena, TIERS};
})();
