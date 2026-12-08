"""Keyboard and mouse: WASD moves relative to the camera, Q/E and mouse drags turn it, Space jumps, Shift dodges,
` opens the tuning panel without pausing, P pauses and resumes."""
import sys, json, math
sys.path.insert(0, '..')
from harness import game_page

results = []


def check(name, ok, info):
    results.append(bool(ok))
    print(('PASS ' if ok else 'FAIL ') + name + '  ' + json.dumps(info, default=str))


with game_page(viewport=(1280, 760), touch=False) as (pg, ctx):
    st = lambda: pg.evaluate("() => { const {P, C, G} = __bh; return {x: P.pos.x, z: P.pos.z, yaw: C.yaw, jumps: P.jumps, grounded: P.grounded, state: G.state}; }")
    wait = lambda js, ms=4000: pg.wait_for_function('() => { const {P, C, G} = __bh; return ' + js + '; }', timeout=ms)
    pg.click('#btnPlay'); wait("G.state === 'playing'")
    pg.evaluate('() => __bh.setEnemiesOff(true)')
    check('mouse-and-keyboard layout (no touch buttons)', pg.evaluate("() => !document.body.classList.contains('touchui')"), {'ctl': pg.evaluate("() => document.getElementById('ctl').innerText")})

    a = st(); pg.keyboard.down('KeyW'); pg.wait_for_timeout(600); pg.keyboard.up('KeyW'); b = st()
    d = math.hypot(b['x'] - a['x'], b['z'] - a['z']); fwd = ((b['x'] - a['x']) * -math.sin(a['yaw']) + (b['z'] - a['z']) * -math.cos(a['yaw'])) / max(d, 1e-6)
    check('W runs away from the camera', d > 1 and fwd > 0.95, {'moved': round(d, 2), 'alongForward': round(fwd, 3)})

    a = st(); pg.keyboard.down('KeyQ'); pg.wait_for_timeout(300); pg.keyboard.up('KeyQ'); b = st()
    check('Q turns the view left', b['yaw'] > a['yaw'] + 0.1, {'yawChange': round(b['yaw'] - a['yaw'], 3)})

    a = st(); pg.mouse.move(640, 380); pg.mouse.down(); pg.mouse.move(720, 380, steps=8); pg.mouse.up(); pg.wait_for_timeout(150); b = st()
    check('dragging the mouse right turns the view right', b['yaw'] < a['yaw'] - 0.2, {'yawChange': round(b['yaw'] - a['yaw'], 3)})

    pg.keyboard.press('Space'); wait('P.jumps === 1'); wait('P.vel.y <= 0')
    pg.keyboard.press('Space'); wait('P.jumps === 2'); wait('P.vel.y <= 0')
    pg.keyboard.press('Space'); wait('P.jumps === 3'); j = st(); wait('P.grounded', 8000)
    check('Space jumps three times in the air', j['jumps'] == 3, j)

    pg.wait_for_timeout(200); pg.keyboard.press('ShiftLeft'); wait('P.dodgeCD > 0', 1500)
    check('Shift dodges', True, {})

    pg.keyboard.press('Backquote'); pg.wait_for_timeout(200)
    s = pg.evaluate("() => ({open: document.getElementById('dev').classList.contains('on'), state: __bh.G.state})")
    pg.screenshot(path='shots/desktop_dev.png')
    pg.keyboard.press('Backquote'); pg.wait_for_timeout(150)
    closed = pg.evaluate("() => !document.getElementById('dev').classList.contains('on')")
    check('` opens the tuning panel while you keep playing, and closes it', s['open'] and s['state'] == 'playing' and closed, s)

    pg.keyboard.press('KeyP'); pg.wait_for_timeout(150); p1 = st()['state']
    pg.screenshot(path='shots/desktop_pause.png')
    pg.keyboard.press('KeyP'); pg.wait_for_timeout(150); p2 = st()['state']
    check('P pauses and resumes', p1 == 'paused' and p2 == 'playing', {'after1': p1, 'after2': p2})
    check('no console errors', not pg.logs, pg.logs)

print(f'{sum(results)}/{len(results)} passed')
print('PASS' if all(results) else 'FAIL')
