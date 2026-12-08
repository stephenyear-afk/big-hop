import json
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))  # tools/, where harness.py lives
from harness import game_page
SET = r'''
(o) => {
  const B = window.__bh, {P, G} = B;
  if (G.state !== 'playing') B.startGame();
  G.manual = true; B.resetIsland(); G.state = 'playing';
  P.pos.set(o.pos[0], o.pos[1], o.pos[2]); P.safe.copy(P.pos); P.yaw = o.yaw; P.look = o.look ?? -0.12;
  P.vel.set(...(o.vel || [0, 0, 0])); P.grounded = !o.air; P.jumps = o.jumps || 0; P.tiltT = (o.tilt || 0) * Math.PI / 180; P.lookIdle = 0;
  if (o.carrots) for (const i of o.carrots) { const c = B.CARROTS[i]; c.done = true; c.g.visible = false; c.beam.visible = false; }
  P.carrots = B.CARROTS.filter(c => c.done).length; G.open = P.carrots >= 4; G.time = o.time || 0;
  document.getElementById('toast').classList.remove('on');
  P.floor = B.floorAt(P.pos.x, P.pos.z, P.pos.y + 0.01);
  if (o.air) { for (let i = 0; i < 2; i++) {} }
  return true;
}
'''
def ang(fx, fz, tx, tz):
    import math
    return math.atan2(-(tx - fx), -(tz - fz))
shots = [
    ('p_jump3', (390, 844), dict(pos=[4, 11, 2], yaw=ang(4, 2, 6, -4), air=True, jumps=3, tilt=-62, vel=[0.8, 3, -2.5])),
    ('p_pads', (390, 844), dict(pos=[10, 10.5, -11], yaw=ang(10, -11, 6, -18.5), look=0.05)),
    ('l_lookout', (844, 390), dict(pos=[-14, 11.5, -3.5], yaw=ang(-15, -3, 0, -12), look=-0.12, carrots=[0, 1])),
    ('l_bridge', (844, 390), dict(pos=[14, 7.6, 2], yaw=ang(14, 2, 20, 2), look=-0.2, carrots=[0, 1])),
    ('l_tower', (844, 390), dict(pos=[0, 24, -13.5], yaw=ang(0, -13.5, 0, -28.5), look=-0.45, carrots=[0, 1, 2, 3])),
    ('l_jump2', (844, 390), dict(pos=[-6, 6.5, 10], yaw=ang(-6, 10, -11, 4), air=True, jumps=2, tilt=-45, vel=[-2.5, 2, -3])),
]
with game_page(viewport=(390, 844)) as (pg, ctx):
    pass
import sys
only = sys.argv[1].split(',') if len(sys.argv) > 1 else None
for name, vp, o in shots:
    if only and name not in only: continue
    with game_page(viewport=vp) as (pg, ctx):
        b = pg.evaluate("() => { const r = document.getElementById('btnPlay').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }"); pg.touchscreen.tap(b[0], b[1]); pg.wait_for_timeout(300)
        pg.evaluate(SET, o)
        pg.wait_for_timeout(1400)
        pg.screenshot(path=f'shots/{name}.png')
        print(name, pg.evaluate("() => ({pitch: +(__bh.camera.rotation.x * 57.3).toFixed(1), fov: +__bh.camera.fov.toFixed(1), calls: __bh.renderer.info.render.calls})"), [l for l in pg.logs if 'GPU stall' not in l])
