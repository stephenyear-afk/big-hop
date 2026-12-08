import json
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))  # tools/, where harness.py lives
from harness import game_page
JS = r'''
() => {
  const B = window.__bh, {P, G, CFG, JV, input, ENEMIES, CARROTS} = B, DT = 1 / 120, out = {};
  const run = (n) => { for (let i = 0; i < n; i++) B.sim(DT); };
  const place = (x, y, z) => { P.pos.set(x, y, z); P.vel.set(0, 0, 0); P.grounded = true; P.jumps = 0; P.on = null; P.safe.set(x, y, z); run(2); };
  B.startGame(); G.manual = true;
  for (const e of ENEMIES) e.alive = false;
  // 1. jump heights: press at each apex
  const jumpTest = (n, late) => {
    place(27, 0, 2); input.jumpPressed = true; let maxY = 0, used = 0, apex = [];
    for (let i = 0; i < 1200; i++) {
      const vy0 = P.vel.y; run(1); maxY = Math.max(maxY, P.pos.y);
      if (!P.grounded && vy0 > 0 && P.vel.y <= 0) { apex.push(+P.pos.y.toFixed(3)); if (P.jumps < n) { input.jumpPressed = true; } }
      if (P.grounded && i > 5) break;
    }
    return {n, maxY: +maxY.toFixed(3), apex, jumpsUsed: P.jumps};
  };
  out.single = jumpTest(1); out.double = jumpTest(2); out.triple = jumpTest(3);
  // 2. a 4th press does nothing in the air
  place(27, 0, 2); input.jumpPressed = true;
  let presses = 0, vyAfter = [];
  for (let i = 0; i < 1500 && presses < 4; i++) { const vy0 = P.vel.y; run(1); if (!P.grounded && vy0 > 0 && P.vel.y <= 0) { input.jumpPressed = true; presses++; run(1); vyAfter.push(+P.vel.y.toFixed(2)); } }
  out.fourth = {vyAfterPress: vyAfter, jumps: P.jumps};
  run(600);
  // 3. walking off a ledge leaves two air jumps
  place(LOOK.x, LOOK.h, LOOK.z); P.yaw = Math.PI / 2;   // face -x (west)
  input.bot = {mx: 0, my: 1, turn: 0}; let t = 0; while (P.grounded && t < 3) { run(1); t += DT; }
  run(Math.ceil(0.15 / DT)); input.bot = {mx: 0, my: 0, turn: 0};
  out.walkOff = {jumpsAfterCoyote: P.jumps, airJumpsLeft: 3 - P.jumps};
  input.jumpPressed = true; run(1); const v1 = P.vel.y; run(40); input.jumpPressed = true; run(1); const v2 = P.vel.y; run(40); input.jumpPressed = true; run(1); const v3 = P.vel.y;
  out.walkOff.vys = [+v1.toFixed(2), +v2.toFixed(2), +v3.toFixed(2)];
  input.bot = null; run(900);
  // 4. look-down tilt on the 2nd and 3rd jump
  place(27, 0, 2); P.look = -0.12; input.jumpPressed = true;
  const pitch = []; let phase = 0;
  for (let i = 0; i < 1400; i++) {
    const vy0 = P.vel.y; run(1); B.updateCamera(DT);
    if (!P.grounded && vy0 > 0 && P.vel.y <= 0 && P.jumps < 3) { input.jumpPressed = true; }
    if (i % 24 === 0) pitch.push([+(i * DT).toFixed(2), P.jumps, P.grounded ? 1 : 0, +(B.camera.rotation.x * 180 / Math.PI).toFixed(1)]);
    if (P.grounded && i > 10) { phase++; if (phase > 90) break; }
  }
  out.pitch = pitch;
  // 5. stomp
  const e0 = ENEMIES[0]; e0.alive = true; e0.x = 27; e0.z = 2; e0.home = {x: 27, z: 2}; e0.y = 0; e0.state = 'rest'; e0.t = 0;
  P.pos.set(27, 4, 2); P.vel.set(0, -2, 0); P.grounded = false; P.jumps = 3; P.invT = 0;
  let st = null; for (let i = 0; i < 240; i++) { run(1); if (!e0.alive && !st) st = {vy: +P.vel.y.toFixed(2), jumps: P.jumps, stomps: G.stomps}; }
  out.stomp = st;
  // 6. side hit
  run(400); const e1 = ENEMIES[1]; e1.alive = true; e1.home = {x: 27, z: -2}; e1.x = 27; e1.z = -2; e1.y = 0; e1.state = 'wander'; e1.t = 0;
  place(27, 0, 2); P.invT = 0; P.yaw = 0; const h0 = P.hearts;
  input.bot = {mx: 0, my: 1, turn: 0}; let hit = null; for (let i = 0; i < 600 && !hit; i++) { run(1); if (P.hearts < h0) hit = {hearts: P.hearts, vel: P.vel.toArray().map(v => +v.toFixed(2)), inv: +P.invT.toFixed(2)}; }
  input.bot = null; out.sideHit = hit; e1.alive = false; run(300);
  // 7. falling into the void
  P.hearts = 3; place(5, 0, 30); run(80); const safe = P.safe.toArray().map(v => +v.toFixed(2));
  P.pos.set(40, 2, 0); P.vel.set(0, 0, 0); P.grounded = false; P.jumps = 3; const f0 = G.falls;
  let fell = null; for (let i = 0; i < 1200 && !fell; i++) { run(1); if (G.falls > f0) fell = {pos: P.pos.toArray().map(v => +v.toFixed(2)), hearts: P.hearts, safeWas: safe}; }
  out.void = fell; run(200);
  // 8. the rim below the grass is a wall
  P.pos.set(34.3, -1.5, 0); P.vel.set(-6, 0, 0); P.grounded = false; P.jumps = 3; run(10);
  out.rim = {x: +P.pos.x.toFixed(2), vx: +P.vel.x.toFixed(2)};
  run(400);
  // 9. pads bob
  const p0 = B.PADS[0], ys = []; for (let i = 0; i < 4; i++) { run(120); ys.push(+p0.y.toFixed(3)); } out.padBob = ys;
  // 10. carrots open the flower, the flower wins
  P.hearts = 3; G.falls = 0;
  for (const c of CARROTS) { place(c.x, c.y - 1.1, c.z); run(5); }
  out.carrots = {count: P.carrots, open: G.open, hearts: P.hearts};
  place(B.FLOWER.x, 0.4, B.FLOWER.z + 1.0); run(5);
  out.win = {ending: G.ending};
  run(240); out.win.state = G.state; out.win.title = document.getElementById('endTitle').textContent;
  return out;
}
'''
with game_page(viewport=(844, 390)) as (page, ctx):
    page.evaluate('() => { window.LOOK = window.__bh.LOOKOUT; }')
    res = page.evaluate(JS)
    for k, v in res.items():
        print(k, json.dumps(v))
    print('logs:', [l for l in page.logs if 'GPU stall' not in l])
