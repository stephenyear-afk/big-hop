(opts) => {
  // A route-planning bot for the canyon level. It plans hops between surfaces with Dijkstra, walks to a takeoff point,
  // jumps with human-like noise, steers in the air, recovers from fumbles by steering for the highest platform it can
  // still reach, and deals with ninja rings by walking out, hopping over, or dodging.
  const B = window.__bvb, {G, P, D, input, CARROTS, NINJAS, PLATS, SOLIDS, TRUNKS, KICK, CFG, LIFT} = B;
  const R0 = CFG.R0, CH = CFG.cliffH, R1 = CFG.R1, dt = 1 / 120, rnd = Math.random, hyp = Math.hypot;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const gauss = () => { let u = 0, v = 0; while (!u) u = rnd(); while (!v) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.2832 * v); };
  const norm = (x, z) => { const m = hyp(x, z) || 1; return {x: x / m, z: z / m}; };
  const rot = (v, a) => ({x: v.x * Math.cos(a) - v.z * Math.sin(a), z: v.x * Math.sin(a) + v.z * Math.cos(a)});
  const jit = s => (rnd() * 2 - 1) * s;
  if (opts.cfg) Object.assign(CFG, opts.cfg);
  if (opts.kick) for (const k in opts.kick) Object.assign(KICK[k], opts.kick[k]);
  B.startGame(); G.manual = true;
  const S = Object.assign({react: 0.3, jitter: 0.08, miss: 0.05, sigR: 0.2, sigT: 0.07, lapse: 0.05, lapseT: 0.5, dirErr: 0.2, margin: 0.35,
    dodge: true, dodgeLead: 0.24, panic: 0, air: 0.9, aimDir: 0.06, depth: 0.5, botch: 0.06, freeze: 0, dash: 0.8, reactAir: 0.3,
    hes: [0.15, 0.5], orient: [0.8, 2], move: 0.92, takeoff: 0.2, ninjas: true}, opts.skill || {});
  const LI = PLATS.indexOf(LIFT.plat);
  const isPlat = n => typeof n === 'number';
  const liftDocked = () => LIFT.state === 'tangled' || LIFT.state === 'docked';

  // ---- optional mid-level start (for focused experiments) ----
  if (opts.start) {
    const n = opts.start.carrots || 0;
    for (const c of CARROTS) if (c.id < n) { c.done = true; c.rig.g.visible = false; if (c.beam) c.beam.visible = false; if (c.mark) c.mark.visible = false; }
    P.carrots = n; B.setJump(B.JT(n)); if (n >= 3) G.cp = 'camp';
    if (opts.start.lift === 'top') { LIFT.freed = true; LIFT.state = 'aloft'; const p = LIFT.plat; p.x = LIFT.top.x; p.z = LIFT.top.z; p.h = p.y = LIFT.top.y; }
    if (opts.start.pos) { const [x, y, z] = opts.start.pos; P.pos.set(x, y, z); P.vel.set(0, 0, 0); P.grounded = false; P.fromY = P.peakY = y; }
  }
  if (opts.pre) eval(opts.pre);    // experiments: reshape the level before the run
  const noNinjas = () => { if (!S.ninjas) { D.t = 0; D.next = 1e9; } };

  // ---- geometry of a node (floor 'F', plateau 'Q', or a platform index); the docked lift is planned as if already at the top ----
  function geo(n, role) {
    if (n === 'F') return {kind: 'F', y: 0, bob: 0};
    if (n === 'Q') return {kind: 'Q', y: CH, bob: 0};
    const p = PLATS[n];
    if (n === LI && role === 'out' && liftDocked()) return {kind: 'disc', x: LIFT.top.x, z: LIFT.top.z, r: p.r, y: LIFT.top.y, bob: 0, lift: true};
    return {kind: p.kind, x: p.x, z: p.z, r: p.r, rx: p.rx, rz: p.rz, x1: p.x1, z1: p.z1, x2: p.x2, z2: p.z2, w: p.w, y: p.y, bob: p.bob || 0, tag: p.tag};
  }
  function pushOut(x, z, cx, cz, rr) { const dx = x - cx, dz = z - cz, d = hyp(dx, dz); if (d >= rr) return [x, z]; const k = rr / (d || 1e-3); return [cx + (d ? dx : 1) * k, cz + (d ? dz : 0) * k]; }
  function nearestIn(g, x, z, inset) {
    if (g.kind === 'F') {
      const r = hyp(x, z), m = R0 - 0.35 - inset; if (r > m) { x *= m / r; z *= m / r; }
      for (const p of SOLIDS) [x, z] = pushOut(x, z, p.x, p.z, p.r + 0.4 + inset);
      return [x, z];
    }
    if (g.kind === 'Q') {
      const r = hyp(x, z) || 1e-3, lo = R0 + 0.05 + inset, hi = R1 - 1.5;
      if (r < lo) { x *= lo / r; z *= lo / r; } else if (r > hi) { x *= hi / r; z *= hi / r; }
      for (const t of TRUNKS) [x, z] = pushOut(x, z, t.x, t.z, B.trunkR(t, CH + 0.1) + 0.45 + inset * 0.5);
      return [x, z];
    }
    if (g.kind === 'disc') {
      let dx = x - g.x, dz = z - g.z; const d = hyp(dx, dz), m = Math.max(0, g.r - inset); if (d > m) { dx *= m / d; dz *= m / d; }
      x = g.x + dx; z = g.z + dz;
      for (const t of TRUNKS) if (g.y > t.y0 && g.y < t.y1) [x, z] = pushOut(x, z, t.x, t.z, B.trunkR(t, g.y) + 0.5);
      if (g.y < CH) { const r = hyp(x, z), m = R0 - 0.4 - inset; if (r > m) { x *= m / r; z *= m / r; } }   // ledges are half inside the canyon wall
      return [x, z];
    }
    if (g.kind === 'ell') {
      const u = (x - g.x) / g.rx, v = (z - g.z) / g.rz, d = hyp(u, v), m = Math.max(0, 1 - inset / Math.min(g.rx, g.rz)), k = d > m ? m / d : 1;
      return [g.x + u * k * g.rx, g.z + v * k * g.rz];
    }
    const vx = g.x2 - g.x1, vz = g.z2 - g.z1, L = hyp(vx, vz), ux = vx / L, uz = vz / L;
    const s = clamp((x - g.x1) * ux + (z - g.z1) * uz, 0.85, L - Math.max(0.2, inset)), om = Math.max(0, g.w - inset);
    const o = clamp(-(x - g.x1) * uz + (z - g.z1) * ux, -om, om);
    return [g.x1 + ux * s - uz * o, g.z1 + uz * s + ux * o];
  }
  const phys = J => { const T = 0.9 * (J / 3) ** 0.36, g = 8 * J / (T * T); return {g, v0: Math.sqrt(2 * g * J)}; };
  const standReach = t => (t <= 0.32 ? 13 * t * t : 1.33 + 8.36 * (t - 0.32));
  function trunkBlocks(ax, az, bx, bz, y0, y1) {
    for (const t of TRUNKS) {
      if (y1 < t.y0 - 0.5 || y0 > t.y1) continue;
      const rr = B.trunkR(t, clamp((y0 + y1) / 2, t.y0 + 3, t.y1)) + 0.3, vx = bx - ax, vz = bz - az, L2 = vx * vx + vz * vz;
      const s = L2 > 1e-6 ? clamp(((t.x - ax) * vx + (t.z - az) * vz) / L2, 0, 1) : 0;
      if (hyp(ax + vx * s - t.x, az + vz * s - t.z) < rr) return true;
    }
    return false;
  }
  function ringCut(ax, az, bx, bz) { const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz, s = clamp(-(ax * dx + az * dz) / (L2 || 1), 0, 1); return hyp(ax + dx * s, az + dz * s) < R0 + 1.2; }
  function walkDist(node, ax, az, bx, bz) {
    if (node !== 'Q' || !ringCut(ax, az, bx, bz)) return hyp(bx - ax, bz - az);
    let da = Math.atan2(bx, bz) - Math.atan2(ax, az); while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    const rr = R0 + 3.5; return rr * Math.abs(da) + Math.abs(hyp(ax, az) - rr) + Math.abs(hyp(bx, bz) - rr);
  }
  const insideArena = (g, x, z) => g.kind === 'F' || (g.y < CH && hyp(x, z) < R0);

  // ---- one hop: takeoff point on A, landing point on B, whether it needs a run-up ----
  function hopPlan(A, Bn, J, entry) {
    if (A === Bn) return null;
    if (Bn === LI && !liftDocked() && LIFT.state !== 'aloft') return null;
    const ga = geo(A, 'out'), gb = geo(Bn, 'in');
    if (gb.tag === 'lift' && !liftDocked() && LIFT.state === 'aloft' && ga.y < 95) return null;
    const {g, v0} = phys(J), Je = J - v0 / 240 - ga.bob - gb.bob, dy = gb.y - ga.y;
    if (dy > Je - 0.2) return null;
    if (gb.kind === 'F' && ga.kind === 'F') return null;
    let ax, az, bx, bz;
    [ax, az] = entry && !ga.lift ? nearestIn(ga, entry[0], entry[1], 0.35) : nearestIn(ga, ga.x ?? 0, ga.z ?? 0, 0.35);
    for (let k = 0; k < 4; k++) { [bx, bz] = nearestIn(gb, ax, az, 0.55); [ax, az] = nearestIn(ga, bx, bz, 0.35); }
    [bx, bz] = nearestIn(gb, ax, az, 0.55);
    const d = hyp(bx - ax, bz - az), tStar = v0 / g + Math.sqrt(2 * Math.max(0, Je - dy) / (g * CFG.fallMul));
    if (Math.abs(dy) < 0.05 && d < 0.3) { const walk = entry ? walkDist(A, entry[0], entry[1], bx, bz) : 0; return {A, B: Bn, ax: bx, az: bz, bx, bz, d: 0, run: false, rx: bx, rz: bz, yb: gb.y, walk: true, cost: 0.1 + walk / 6}; }
    if (insideArena(ga, ax, az) && !insideArena(gb, bx, bz) && gb.y >= CH - 0.1) {
      if (Je < CH - ga.y + 0.3) return null;
      const t9 = (v0 - Math.sqrt(Math.max(0, v0 * v0 - 2 * g * (CH - ga.y + 0.2)))) / g;
      if (hyp(bx, bz) - R0 + 0.4 > 0.8 * 8.3 * (tStar - t9)) return null;
    }
    let run = d > 0.8 * standReach(tStar) - 0.1;
    const reach = run ? 0.85 * 8.2 * tStar : 0.8 * standReach(tStar);
    if (d > reach) return null;
    if (trunkBlocks(ax, az, bx, bz, Math.min(ga.y, gb.y), Math.max(ga.y, gb.y) + 1)) return null;
    let rx = ax, rz = az;
    if (run) { const u = norm(bx - ax, bz - az); [rx, rz] = nearestIn(ga, ax - u.x * 3, az - u.z * 3, 0.35); if (hyp(rx - ax, rz - az) < 1.2) return null; }
    const walk = entry ? walkDist(A, entry[0], entry[1], run ? rx : ax, run ? rz : az) : 0;
    return {A, B: Bn, ax, az, bx, bz, d, run, rx, rz, yb: gb.y, cost: 1.2 + d / 7 + walk / 6 + (gb.kind === 'F' ? 2 : 0)};
  }
  function collectPlan(X, c, J, entry) {
    const gx = geo(X, 'out'), {g, v0} = phys(J), Je = J - v0 / 240 - gx.bob;
    const dy = c.y - (c.gold ? 1.3 : 0.95) - 0.45 + 0.25 - gx.y;
    if (dy > Je) return null;
    const tStar = v0 / g + Math.sqrt(2 * Math.max(0, Je - dy) / (g * CFG.fallMul));
    const [ax, az] = nearestIn(gx, c.x, c.z, 0.35), d = hyp(ax - c.x, az - c.z);
    const run = d > 0.8 * standReach(tStar) + 0.3, reach = (run ? 0.85 * 8.2 * tStar : 0.8 * standReach(tStar)) + 0.5;
    if (d > reach) return null;
    let rx = ax, rz = az;
    if (run) { const u = norm(c.x - ax, c.z - az); [rx, rz] = nearestIn(gx, ax - u.x * 3, az - u.z * 3, 0.35); if (hyp(rx - ax, rz - az) < 1.2) return null; }
    return {A: X, B: 'carrot', c, ax, az, bx: c.x, bz: c.z, d, run, rx, rz, yb: c.y - 1.4, cost: 1 + d / 7 + (entry ? walkDist(X, entry[0], entry[1], run ? rx : ax, run ? rz : az) / 6 : 0)};
  }
  function inside(n, x, z) { if (n === null || n === undefined) return false; const g = geo(n, 'in'); if (Math.abs(P.pos.y - g.y) > 0.12) return false; const [qx, qz] = nearestIn(g, x, z, 0); return hyp(qx - x, qz - z) < 0.06; }
  function here() { if (!P.grounded) return null; if (P.on) { const i = PLATS.indexOf(P.on); return i >= 0 ? i : null; } return P.pos.y < CH - 1 ? 'F' : 'Q'; }
  const NODES = ['F', 'Q', ...PLATS.keys()];
  const banned = new Map();                     // hop -> time it may be tried again
  function plan() {
    const start = here(); if (start === null) return null;
    const c = CARROTS.find(q => !q.done); if (!c) return null;
    const J = P.J, dist = new Map([[start, 0]]), prev = new Map(), entryOf = new Map([[start, [P.pos.x, P.pos.z]]]), done = new Set();
    let cn = c.plat ? PLATS.indexOf(c.plat) : null;   // a carrot resting on a branch tip: walk out to it
    if (cn === null) for (let i = 0; i < PLATS.length; i++) { const p = PLATS[i]; if (p.tag !== 'lift' && c.y - p.y > 0.3 && c.y - p.y < 1.0 && nearestIn(geo(i, 'in'), c.x, c.z, 0).every((v, k) => Math.abs(v - [c.x, c.z][k]) < 0.05)) { cn = i; break; } }
    let best = null;
    for (;;) {
      let u = null, du = Infinity; for (const [n, v] of dist) if (!done.has(n) && v < du) { du = v; u = n; }
      if (u === null || (best && du > best.tot)) break;
      done.add(u);
      const entry = entryOf.get(u);
      let fin = null;
      if (cn !== null) { if (u === cn) fin = {type: 'walk', node: cn, x: c.x, z: c.z, cost: hyp(c.x - entry[0], c.z - entry[1]) / 6}; }
      else { const h = collectPlan(u, c, J, entry); if (h) fin = Object.assign(h, {type: 'collect'}); }
      if (fin && (!best || du + fin.cost < best.tot)) best = {tot: du + fin.cost, node: u, fin};
      if (u === LI && liftDocked() && here() !== LI) continue;   // stepping on the docked lift starts the ride; plan on from the top next time
      for (const v of NODES) {
        if (done.has(v) || (banned.get(u + '>' + v) || 0) > st.t) continue;
        const h = hopPlan(u, v, J, entry); if (!h) continue;
        const nd = du + h.cost;
        if (nd < (dist.get(v) ?? Infinity)) { dist.set(v, nd); prev.set(v, {u, h}); entryOf.set(v, [h.bx, h.bz]); }
      }
    }
    let target = best, viaLift = false;
    if (!best && dist.has(LI) && liftDocked()) { target = {node: LI, fin: {type: 'ride', cost: 0}}; viaLift = true; }
    if (!target) return null;
    const hops = []; let n = target.node; while (n !== start) { const pr = prev.get(n); hops.unshift(pr.h); n = pr.u; }
    return {hops, fin: target.fin, goal: c.id, viaLift};
  }

  // ---- state ----
  const st = {t: 0, plan: null, hi: 0, phase: 'idle', readyAt: 0, holdJump: false, cutAt: Infinity, hop: null, err: null, jumpT: 0, apexT: 0,
    recover: null, missAt: 0, lastPos: [0, 0], stuckT: 0, replanAt: 0, goalKey: -1, orientUntil: 0, lastAir: false, fromY: 0, dashed: false, dodgeT: -9};
  const seen = new Map(), perc = new Map();
  const stats = {cam: {}, carrotT: [], hops: [], hits: 0, hitWhere: {}, kosWhere: {}, dodgePress: 0, dodgeSaved: 0, timeout: false, stuck: 0, rideT: 0, replans: 0};
  const hes = () => S.hes[0] + rnd() * (S.hes[1] - S.hes[0]);

  // ---- ninjas ----
  const jumpWindow = H => { if (P.J <= H) return null; const v0 = P.v0, g = P.g, gm = g * CFG.fallMul; return [(v0 - Math.sqrt(v0 * v0 - 2 * g * H)) / g, v0 / g + Math.sqrt(2 * (P.J - H) / gm)]; };
  const hold = () => st.holdJump && P.vel.y > 0 && !P.grounded && st.t < st.cutAt;
  function safeDodgeDir(n, away) {
    const R = KICK[n.type].R + 0.4, reach = CFG.dodgeSpeed * CFG.dodgeTime;
    for (const a of [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8]) {
      const u = rot(away, a); let ok = true;
      for (const f of [0.35, 0.7, 1]) { const x = P.pos.x + u.x * reach * f, z = P.pos.z + u.z * reach * f; if (P.grounded && B.floorAt(x, z, P.pos.y + 0.55) < P.pos.y - 0.35) { ok = false; break; } }
      if (ok && hyp(P.pos.x + u.x * reach - n.x, P.pos.z + u.z * reach - n.z) > R) return u;
    }
    return away;
  }
  function threat(cmd) {
    const now = st.t, me = P.pos, known = [];
    for (const n of NINJAS) {
      if (n.state === 'off' || n.state === 'vanish') continue;
      if (!seen.has(n.sid)) { seen.set(n.sid, now + S.react + Math.abs(jit(S.jitter)) + (rnd() < S.miss ? 0.35 : 0) + (rnd() < S.lapse ? S.lapseT * (0.7 + rnd() * 0.6) : 0)); perc.set(n.sid, {dR: gauss() * S.sigR, dT: gauss() * S.sigT, dir: gauss() * S.dirErr, panic: rnd() < S.panic}); }
      if (now >= seen.get(n.sid)) known.push(n);
    }
    const L = P.grounded ? null : B.predictLanding();
    let th = null;
    for (const n of known) {
      if (n.state === 'recover') continue;
      const k = KICK[n.type], e = perc.get(n.sid), ts = (n.state === 'tele' ? n.tele - n.t : -n.t) + e.dT, Rp = Math.max(0.5, k.R + e.dR);
      if (ts > 2.2) continue;
      let px = me.x, pz = me.z, py = me.y, landing = false;
      if (!P.grounded) {
        if (L && L.t < ts + k.strike + 0.15) { px = L.x; pz = L.z; py = L.y; landing = true; }
        else if (!(hyp(me.x - n.x, me.z - n.z) < Rp + 0.3 + S.margin && me.y - n.y < k.H + 0.3)) continue;
      }
      const d = hyp(px - n.x, pz - n.z), rel = py - n.y;
      if (d < Rp + 0.3 + S.margin && rel > -0.6 && rel < k.H + 0.3 && (!th || ts < th.ts)) th = {n, k, ts, d, landing, Rp, e};
    }
    if (!th) return false;
    const {n, k, ts, d, Rp, e} = th, ox = th.landing ? L.x : me.x, oz = th.landing ? L.z : me.z;
    const away = rot(norm(ox - n.x + jit(0.05), oz - n.z + jit(0.05)), e.dir);
    const canDodge = S.dodge && P.dodgeCD <= 0 && P.stunT <= 0 && (P.grounded || P.airDodge);
    const press = dir => { cmd.dodge = true; cmd.x = dir.x; cmd.z = dir.z; stats.dodgePress++; st.dodgeT = st.t; st.dodgeFor = n.sid; };
    if (!P.grounded) {
      if (canDodge && th.landing && ts < S.dodgeLead + 0.15 + jit(0.05)) { press(away); return true; }
      cmd.x = away.x * S.air; cmd.z = away.z * S.air; cmd.jump = hold(); return true;
    }
    if (canDodge && (e.panic || ts <= S.dodgeLead + jit(S.jitter * 0.5))) { press(safeDodgeDir(n, away)); return true; }
    if (canDodge && ts < 1.0) { cmd.x = away.x * 0.35; cmd.z = away.z * 0.35; return true; }   // wait for the tell, edging away
    const exitT = (Rp + 0.6 - d) / (CFG.run * S.move) + 0.1, win = jumpWindow(k.H + 0.1), clearable = win && win[1] - win[0] > k.strike + 0.06;
    if (ts > exitT + 0.12 + Math.abs(jit(S.jitter))) { cmd.x = away.x * S.move; cmd.z = away.z * S.move; return true; }
    if (clearable && ts > -0.05) {
      if (ts - win[0] - 0.06 <= 0.03 + jit(S.jitter) * 0.5) { cmd.jump = true; st.holdJump = true; st.cutAt = Infinity; }
      cmd.x = away.x * 0.4; cmd.z = away.z * 0.4; return true;
    }
    cmd.x = away.x; cmd.z = away.z; if (clearable) { cmd.jump = true; st.holdJump = true; st.cutAt = Infinity; } return true;
  }

  // ---- movement ----
  function walkTo(cmd, tx, tz, node, tol) {
    const dx = tx - P.pos.x, dz = tz - P.pos.z, d = hyp(dx, dz);
    if (d < (tol || 0.3) && hyp(P.vel.x, P.vel.z) < 1.6) return true;
    let wx = tx, wz = tz;
    if (node === 'Q' && ringCut(P.pos.x, P.pos.z, tx, tz)) {     // follow the ring around the canyon instead of cutting across it
      const aa = Math.atan2(P.pos.x, P.pos.z); let da = Math.atan2(tx, tz) - aa; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
      const rr = R0 + 3.5, step = clamp(da, -0.45, 0.45); wx = Math.sin(aa + step) * rr; wz = Math.cos(aa + step) * rr;
    }
    for (const t of TRUNKS) {     // slide around trunks instead of pushing into them
      if (P.pos.y < t.y0 - 0.5 || P.pos.y > t.y1) continue;
      if (trunkBlocks(P.pos.x, P.pos.z, wx, wz, P.pos.y, P.pos.y + 0.5)) {
        const ox = P.pos.x - t.x, oz = P.pos.z - t.z, tg = norm(-oz, ox), sgn = (tg.x * (wx - P.pos.x) + tg.z * (wz - P.pos.z)) >= 0 ? 1 : -1;
        const out = norm(ox, oz); wx = P.pos.x + (tg.x * sgn + out.x * 0.4) * 2; wz = P.pos.z + (tg.z * sgn + out.z * 0.4) * 2;
      }
    }
    const u = norm(wx - P.pos.x, wz - P.pos.z), narrow = isPlat(node) && PLATS[node].kind !== 'disc' || isPlat(node) && PLATS[node].r < 3;
    const s = clamp(d / (narrow ? 1.6 : 1.1), narrow ? 0.12 : 0.2, 1) * S.move;
    cmd.x = u.x * s; cmd.z = u.z * s;
    return false;
  }
  function tRem(yTarget) {     // seconds until the feet come down through yTarget (Infinity if they never get that high)
    const y = P.pos.y, vy = P.vel.y, g = P.g, gm = g * CFG.fallMul;
    if (vy > 0) { const apex = y + vy * vy / (2 * g), tu = vy / g; if (apex < yTarget) return -1; return tu + Math.sqrt(2 * (apex - yTarget) / gm); }
    if (y < yTarget) return -1;
    return (vy + Math.sqrt(vy * vy + 2 * gm * (y - yTarget))) / gm;
  }
  function steerTo(cmd, tx, tz, t) {
    const dx = tx - P.pos.x, dz = tz - P.pos.z, vmax = CFG.run * 1.1;
    let vx = dx / Math.max(0.12, t), vz = dz / Math.max(0.12, t); const m = hyp(vx, vz);
    if (m > vmax) { vx *= vmax / m; vz *= vmax / m; }
    const u = rot({x: vx / vmax, z: vz / vmax}, st.err ? st.err.dir : 0);
    cmd.x = u.x; cmd.z = u.z;
    return m;
  }
  // after a miss: the highest surface still reachable on the way down
  function pickRecovery() {
    let best = null;
    const cands = [...PLATS.keys()].filter(i => PLATS[i].y < P.pos.y - 0.2 && PLATS[i].tag !== 'lift' || (i === LI && PLATS[i].y < P.pos.y - 0.2));
    const dashOK = P.airDodge && P.dodgeCD <= 0 && rnd() < S.dash;
    for (const i of cands) {
      const g = geo(i, 'in'), t = tRem(g.y + g.bob + 0.05); if (t <= 0.05) continue;
      const px = P.pos.x + P.vel.x * Math.min(t, 0.3), pz = P.pos.z + P.vel.z * Math.min(t, 0.3);
      const [bx, bz] = nearestIn(g, px, pz, 0.45), need = hyp(bx - P.pos.x, bz - P.pos.z), can = 0.85 * CFG.run * 1.1 * Math.max(0, t - S.reactAir * 0.5) + (dashOK ? 3.2 : 0);
      if (need <= can && (!best || g.y > best.y + 0.5 || (Math.abs(g.y - best.y) <= 0.5 && need < best.need))) best = {i, y: g.y, bx, bz, need, t, dash: dashOK && need > can - 3.2};
    }
    return best;
  }
  function airControl(cmd) {
    const h = st.err ? st.hop : null;      // a hop only counts once its jump has actually been made
    cmd.jump = hold();
    if (st.recover === 'freeze') return;
    if (!h && !st.recover && P.vel.y < -1) { if (!st.missAt) st.missAt = st.t; if (st.t - st.missAt > S.reactAir) st.recover = rnd() < S.freeze ? 'freeze' : 'pick'; }
    if (!st.recover && h) {
      const missing = (P.vel.y <= 0 && P.pos.y < h.yb - 0.2) || (P.vel.y <= 0 && h.B !== 'carrot' && !overTarget(h) && tRem(h.yb) >= 0 && hyp(h.bx - P.pos.x, h.bz - P.pos.z) > CFG.run * 1.1 * tRem(h.yb) + (P.airDodge && P.dodgeCD <= 0 ? 3.4 : 0) + 0.4);
      if (missing && !st.missAt) st.missAt = st.t;
      if (st.missAt && st.t - st.missAt > S.reactAir) { st.recover = rnd() < S.freeze ? 'freeze' : 'pick'; }
    }
    if (st.recover === 'pick') {
      if (!st.recTarget || st.t > st.recUntil) { st.recTarget = pickRecovery(); st.recUntil = st.t + 0.25; }
      const r = st.recTarget; if (!r) return;
      const t = tRem(r.y + 0.05);
      const m = steerTo(cmd, r.bx, r.bz, t > 0 ? t : 0.2);
      if (r.dash && P.airDodge && P.dodgeCD <= 0 && P.vel.y <= 1 && m > CFG.run * 1.1 * 0.98) { cmd.dodge = true; st.dashed = true; const u = norm(r.bx - P.pos.x, r.bz - P.pos.z); cmd.x = u.x; cmd.z = u.z; }
      return;
    }
    if (!h) return;
    const ascending = P.vel.y > 0, perceived = ascending || st.t < st.apexT + S.reactAir;
    const tx = h.bx + (perceived ? st.err.dx : 0), tz = h.bz + (perceived ? st.err.dz : 0);
    if (h.B === 'carrot') {
      const t = P.vel.y > 0 ? Math.max(0.12, P.vel.y / P.g) : 0.15;
      steerTo(cmd, tx, tz, t);
      return;
    }
    const t = tRem(h.yb + 0.05);
    const m = steerTo(cmd, tx, tz, t > 0 ? t : 0.15);
    // a dash saves a short jump: near the apex, if steering alone can't get there
    if (!ascending && P.airDodge && P.dodgeCD <= 0 && t > 0 && m > CFG.run * 1.1 * 1.02 && !st.dashDecided) {
      st.dashDecided = true;
      if (rnd() < S.dash) { cmd.dodge = true; st.dashed = true; const u = norm(tx - P.pos.x, tz - P.pos.z); cmd.x = u.x; cmd.z = u.z; }
    }
  }
  function overTarget(h) {
    if (h.B === 'carrot') return false;
    const g = geo(h.B, 'in');
    if (g.kind === 'F') return hyp(P.pos.x, P.pos.z) < R0;
    if (g.kind === 'Q') return hyp(P.pos.x, P.pos.z) >= R0;
    const [x, z] = nearestIn(g, P.pos.x, P.pos.z, 0); return hyp(x - P.pos.x, z - P.pos.z) < 0.15;
  }
  function jumpNow(cmd, h) {
    cmd.jump = true; st.holdJump = true; st.phase = 'air'; st.jumpT = st.t; st.apexT = st.t + P.v0 / P.g;
    st.cutAt = rnd() < S.botch ? st.t + (0.25 + rnd() * 0.55) * P.v0 / P.g : Infinity;
    // misjudged depth grows with the distance to the target; a carrot's floor marker makes it easy to stand under
    const dist = hyp(h.bx - P.pos.x, h.bz - P.pos.z), sz = S.depth * (0.1 + 0.1 * dist) * (h.B === 'carrot' && h.c.float ? 0.4 : 1);
    st.err = {dir: gauss() * S.aimDir, dx: gauss() * sz * 0.45, dz: gauss() * sz};
    st.forced = '';
    if (S.forceFumble && h.B !== 'carrot' && P.pos.y > 17 && rnd() < S.forceFumble) {   // experiment: inject a fumble of a known kind
      const k = rnd(), sg = () => (rnd() < 0.5 ? -1 : 1);
      if (k < 0.34) { st.cutAt = st.t + (0.3 + rnd() * 0.4) * P.v0 / P.g; st.forced = 'short'; }
      else if (k < 0.67) { st.err.dz += sg() * (2 + rnd() * 1.5); st.err.dx += sg() * (1 + rnd()); st.forced = 'depth'; }
      else { st.err.dir += sg() * (0.5 + rnd() * 0.4); st.forced = 'dir'; }
    }
    st.recover = null; st.recTarget = null; st.missAt = 0; st.dashed = false; st.dashDecided = false;
    st.fromY = P.pos.y; st.hopRec = {from: h.A, to: h.B, fromY: +P.pos.y.toFixed(1), toY: +h.yb.toFixed(1), J: +P.J.toFixed(2), botch: st.cutAt < Infinity, goal: st.plan.goal};
  }
  function landed(h) {
    const n = here(), y = P.pos.y, rec = st.hopRec || {};
    let ok;
    if (h && h.B === 'carrot') ok = h.c.done;
    else ok = n === h.B || inside(h.B, P.pos.x, P.pos.z) || (n !== null && n !== 'F' && n !== 'Q' && y >= h.yb - 0.4 && Math.abs(y - h.yb) < 0.6);
    rec.ok = ok; rec.land = n === null ? '?' : n === 'F' || n === 'Q' ? n : (PLATS[n].tag + '@' + PLATS[n].h.toFixed(0)); rec.landY = +y.toFixed(1);
    rec.dash = st.dashed; rec.rec = st.recover || ''; rec.forced = st.forced || '';
    stats.hops.push(rec); st.hopRec = null;
    if (!ok && rec.fromY - y > 0.6) st.pending.push({rec, t0: G.time, y0: rec.fromY});   // time until the bot is back up at the height it fell from
    if (!ok && h && h.B !== 'carrot') { const key = h.A + '>' + h.B, k = (st.fails.get(key) || 0) + 1; st.fails.set(key, k); if (k >= 3) { banned.set(key, st.t + 60); st.fails.set(key, 0); } }
    st.hop = null; st.err = null; st.recover = null;
    if (ok && h.B !== 'carrot' && st.plan && st.plan.hops[st.hi] === h) { st.hi++; st.phase = 'goto'; }
    else { st.plan = null; st.phase = 'idle'; }
  }
  st.fails = new Map(); st.pending = []; st.camN = 0; if (opts.camAudit) B.camReset();

  function decide() {
    const cmd = {x: 0, z: 0, jump: false, dodge: false};
    noNinjas();
    if (P.grounded) st.holdJump = false;
    // airborne: in the middle of a hop or a fall
    if (!P.grounded) {
      if (S.ninjas && threat(cmd)) { if (!cmd.dodge && st.hop) airControl(cmd); return cmd; }
      airControl(cmd); return cmd;
    }
    if (st.phase === 'air') {
      if (st.hop && here() === st.hop.A && st.t - st.jumpT < 0.25 && Math.abs(P.pos.y - st.fromY) < 0.05) { st.phase = 'ready'; st.readyAt = st.t + 0.1; st.hopRec = null; }   // the jump never happened
      else landed(st.hop);
    }
    st.recover = null; st.missAt = 0; st.recTarget = null;
    if (S.ninjas && threat(cmd)) return cmd;
    const node = here();
    if (node === LI && (LIFT.state === 'rising' || LIFT.state === 'returning')) { stats.rideT += 1 / 30; st.plan = null; return cmd; }
    const goal = CARROTS.find(c => !c.done); if (!goal) return cmd;
    if (st.goalKey !== goal.id) { st.goalKey = goal.id; st.orientUntil = st.t + S.orient[0] + rnd() * (S.orient[1] - S.orient[0]); st.plan = null; }
    if (st.t < st.orientUntil) return cmd;
    if (!st.plan || st.plan.goal !== goal.id) {
      if (st.t < st.replanAt) return cmd;
      st.plan = plan(); st.hi = 0; st.phase = 'goto'; stats.replans++;
      if (!st.plan) { st.replanAt = st.t + 0.5; return cmd; }
    }
    const h = st.plan.hops[st.hi];
    if (!h) {   // final action
      const f = st.plan.fin;
      if (f.type === 'walk') { if (here() !== f.node && !inside(f.node, P.pos.x, P.pos.z)) { st.plan = null; return cmd; } walkTo(cmd, f.x, f.z, node, 0.2); return cmd; }
      if (f.type === 'ride') { st.plan = null; return cmd; }
      return doHop(cmd, f, node);
    }
    return doHop(cmd, h, node);
  }
  function doHop(cmd, h, node) {
    if (node !== h.A && !inside(h.A, P.pos.x, P.pos.z)) { st.plan = null; st.phase = 'idle'; return cmd; }
    if (h.walk) { if (inside(h.B, P.pos.x, P.pos.z)) { st.hi++; st.phase = 'goto'; return cmd; } walkTo(cmd, h.bx, h.bz, node, 0.05); return cmd; }
    if (st.phase === 'goto') {
      const tx = h.run ? h.rx : h.ax, tz = h.run ? h.rz : h.az;
      if (walkTo(cmd, tx, tz, node, h.run ? 0.5 : 0.3)) { st.phase = 'ready'; st.readyAt = st.t + hes(); }
      return cmd;
    }
    if (st.phase === 'ready') {
      if (st.t < st.readyAt) return cmd;
      st.hop = h;
      if (h.run) { st.phase = 'runup'; st.runStart = st.t; }
      else { jumpNow(cmd, h); const u = norm(h.bx - P.pos.x, h.bz - P.pos.z); cmd.x = u.x * S.air; cmd.z = u.z * S.air; return cmd; }
    }
    if (st.phase === 'runup') {
      const u = norm(h.bx - h.rx, h.bz - h.rz), along = (P.pos.x - h.ax) * u.x + (P.pos.z - h.az) * u.z;
      const nx = P.pos.x + P.vel.x * 0.05, nz = P.pos.z + P.vel.z * 0.05, edge = B.floorAt(nx, nz, P.pos.y + 0.55) < P.pos.y - 0.35;
      cmd.x = u.x; cmd.z = u.z;
      if (st.takeoffAt === undefined) st.takeoffAt = -0.25 + gauss() * S.takeoff;
      const blocked = st.t - st.runStart > 0.35 && hyp(P.vel.x, P.vel.z) < 2.5;    // ran into a rail or a trunk: jump from here
      if (along > st.takeoffAt || (edge && rnd() < 0.5) || blocked || st.t - st.runStart > 2) { st.takeoffAt = undefined; jumpNow(cmd, h); }
      return cmd;
    }
    return cmd;
  }

  // ---- run ----
  const maxT = opts.maxT || 1500;
  let last = {x: 0, z: 0, jump: false, dodge: false}, tick = 0, lastC = P.carrots, lastH = 0, lastK = 0, lastProgress = 0, wasAir = false;
  const where = () => P.pos.y < 1 ? 'floor' : P.on && P.on.tag === 'dojo' ? 'dojo' : P.pos.y < CH + 1 ? 'plateau' : 'other';
  while (true) {
    if (G.state === 'end') { if (G.ending === 'ko') { B.getBackUp(); G.manual = true; seen.clear(); st.plan = null; st.phase = 'idle'; st.hop = null; st.orientUntil = st.t + S.orient[1]; } else break; }
    if (G.state !== 'playing') break;
    if (G.time > maxT || G.time - lastProgress > 300) { stats.timeout = true; break; }
    if (opts.stopAfterHops && stats.hops.length >= opts.stopAfterHops && P.grounded) break;
    if (opts.stopBelow && P.grounded && P.pos.y > opts.stopBelow + 3) st.wasHigh = true;
    if (opts.stopBelow && P.grounded && st.wasHigh && P.pos.y < opts.stopBelow) { stats.exitY = +P.pos.y.toFixed(1); st.exitDummy = 0; stats.exitOn = P.on ? P.on.tag : (P.pos.y < 1 ? 'floor' : 'plateau'); stats.exitXZ = [+P.pos.x.toFixed(1), +P.pos.z.toFixed(1)]; stats.exitDash = st.dashed; stats.exitForced = st.forced || ""; stats.exitRec = st.recover || ""; stats.exitFrom = st.hopRec ? [st.hopRec.from, st.hopRec.fromY] : null; break; }
    tick -= dt;
    if (tick <= 0) {
      tick = 1 / 30;
      const cmd = decide();
      if (cmd.jump && last.jump && P.grounded) cmd.jump = false;
      if (cmd.dodge && last.dodge) cmd.dodge = false;
      last = cmd;
    }
    input.bot = last; B.sim(dt); st.t += dt;
    if (opts.camAudit) {             // what a player would see: is the current goal inside the clear part of the screen?
      B.camTick(dt);
      if (++st.camN % 4 === 0) { const o = B.objective(); if (o) { const v = new B.camera.position.constructor(o.x, o.y, o.z).project(B.camera);
        const vis = v.z < 1 && Math.abs(v.x) <= 0.88 && v.y <= 0.55 && v.y >= -0.75; const key = o.id; (stats.cam[key] = stats.cam[key] || []).push([+G.time.toFixed(2), vis ? 1 : 0, +v.x.toFixed(2), +v.y.toFixed(2), +v.z.toFixed(3), +P.pos.y.toFixed(1), P.grounded ? 1 : 0]); } }
    }
    if (P.carrots !== lastC || CARROTS[11].done) { if (P.carrots !== lastC) { lastC = P.carrots; stats.carrotT.push(+G.time.toFixed(1)); } lastProgress = G.time; }
    if (G.hits !== lastH) { stats.hits += G.hits - lastH; lastH = G.hits; const w = where(); stats.hitWhere[w] = (stats.hitWhere[w] || 0) + 1; }
    if (G.kos !== lastK) { lastK = G.kos; const w = where(); stats.kosWhere[w] = (stats.kosWhere[w] || 0) + 1; }
    // stuck: grounded, trying to move, not moving
    if (P.grounded && hyp(last.x, last.z) > 0.3) { if (hyp(P.pos.x - st.lastPos[0], P.pos.z - st.lastPos[1]) < 0.002) { st.stuckT += dt; if (st.stuckT > 1.5) { stats.stuck++; st.stuckT = 0; st.plan = null; st.phase = 'idle'; last = {x: rnd() * 2 - 1, z: rnd() * 2 - 1, jump: true, dodge: false}; } } else st.stuckT = 0; }
    st.lastPos = [P.pos.x, P.pos.z];
    if (st.pending.length && P.grounded) st.pending = st.pending.filter(q => { if (P.pos.y >= q.y0 - 0.6) { q.rec.regain = +(G.time - q.t0).toFixed(1); return false; } return true; });
  }
  input.bot = null; G.manual = false;
  return Object.assign(stats, {win: G.ending === 'win', time: +G.time.toFixed(1), kos: G.kos, hitsG: G.hits, dodges: G.dodges, falls: G.falls, carrots: P.carrots, topAlt: +G.topAlt.toFixed(0), pos: P.pos.toArray().map(v => +v.toFixed(1))});
}
