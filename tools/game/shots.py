"""Screenshots of set-up moments in portrait and landscape: title, play, each warning, the ring, the look-down view,
pause and end screens. Look at them: the point is to see whether each warning reads at a glance on a phone."""
import sys, os
sys.path.insert(0, '..')
from harness import game_page

HERE = os.path.dirname(os.path.abspath(__file__))
LIB = open(os.path.join(HERE, 'lib.js')).read()
SCENES = {
    'arc': """T.fresh(); const e = T.kind('ninja')[0]; T.only(e); T.near(e, 1.7, e.face + 0.5); T.until(() => e.state === 'windup', 4);
      T.until(() => G.simT > e.t0 + 0.6 * (e.hitAt - e.t0), 3); aim(e.x, e.z, -30);""",
    'line': """T.fresh(); const e = T.kind('frog')[0]; T.only(e); T.near(e, 6.5); T.until(() => e.state === 'aim', 4);
      T.until(() => G.simT > e.t0 + 0.55 * (e.hitAt - e.t0), 3); aim(e.x, e.z, -26);""",
    'circle': """T.fresh(); const e = T.kind('hopper')[0]; T.only(e); T.put(e.home.x - 8, 0, e.home.z); T.until(() => e.state === 'leap', 6);
      T.move(0, 1); T.step(50); T.move(0, 0); aim(e.home.x, e.home.z, -38);""",
    'ring': """T.fresh(); G.invincible = true; const e = T.kind('hopper')[0]; T.only(e); T.put(e.home.x - 8, 0, e.home.z); T.until(() => e.state === 'leap', 6);
      T.until(() => G.simT >= e.hitAt - 0.4, 4); T.press('dodge', {wx: 0, wz: 0}); T.until(() => G.simT >= e.hitAt - 0.05, 3); T.press('jump');
      T.until(() => e.state === 'dazed', 3); T.step(26); aim(e.x, e.z, -32);""",
    'lookdown': """T.fresh(); T.only(); T.put(-2, 0, 20); C.yaw = 0; T.step(30, true); T.move(-0.3, -1);
      T.press('jump'); T.until(() => P.vel.y <= 0, 3, true); T.press('jump'); T.until(() => P.vel.y <= 0, 3, true); T.press('jump'); T.step(40, true); B.G.manual = true;""",
}
for name, vp in [('portrait', (390, 844)), ('landscape', (844, 390))]:
    with game_page(viewport=vp) as (pg, ctx):
        pg.wait_for_timeout(500); pg.screenshot(path=f'shots/{name}_title.png')
        pg.evaluate(LIB)
        pg.evaluate("""() => { window.aim = (x, z, pitchDeg) => { const {P, C} = __bh; C.yaw = Math.atan2(-(x - P.pos.x), -(z - P.pos.z)); C.pitch = pitchDeg * Math.PI / 180; C.idle = 0; C.ty = P.pos.y; }; }""")
        for scene, js in SCENES.items():
            pg.evaluate('() => { const {B} = T, P = B.P, G = B.G, C = B.C; ' + js + ' B.clearToasts(); for (let i = 0; i < 3; i++) B.draw(0, 0); }')
            pg.wait_for_timeout(350)
            pg.screenshot(path=f'shots/{name}_{scene}.png')
        pg.evaluate("() => { const B = T.B; B.G.invincible = false; B.setEnemiesOff(false); B.startGame(); B.clearToasts(); }")
        pg.wait_for_timeout(1200); pg.screenshot(path=f'shots/{name}_play.png')
        pg.evaluate("() => T.B.pause()"); pg.wait_for_timeout(250); pg.screenshot(path=f'shots/{name}_pause.png')
        pg.evaluate("() => { const B = T.B; B.resume(); B.G.manual = true; B.G.time = 214.3; B.G.dodged = 17; B.G.hits = 2; B.G.stomps = 3; B.G.ending = 'win'; B.showEnd(); }")
        pg.wait_for_timeout(250); pg.screenshot(path=f'shots/{name}_end.png')
        print(name, 'console:', pg.logs or 'clean')
