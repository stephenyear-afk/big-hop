import json, math
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))  # tools/, where harness.py lives
from harness import game_page
with game_page(viewport=(390, 844)) as (pg, ctx):
    b = pg.evaluate("() => { const r = document.getElementById('btnPlay').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }"); pg.touchscreen.tap(b[0], b[1]); pg.wait_for_timeout(600)
    cdp = ctx.new_cdp_session(pg)
    pg.evaluate("() => { for (const e of __bh.ENEMIES) e.alive = false; }")
    st = lambda: pg.evaluate("() => { const P = __bh.P; return {x: +P.pos.x.toFixed(2), y: +P.pos.y.toFixed(2), z: +P.pos.z.toFixed(2), yaw: +P.yaw.toFixed(3), look: +P.look.toFixed(3), jumps: P.jumps, grounded: P.grounded, state: __bh.G.state, stickTurn: __bh.stickTurn}; }")
    T = lambda pts, typ: cdp.send('Input.dispatchTouchEvent', {'type': typ, 'touchPoints': pts})
    out = {'start': st()}
    # 1. left stick up = walk forward (the way you face)
    T([{'x': 90, 'y': 700, 'id': 1}], 'touchStart')
    for i in range(1, 9): T([{'x': 90, 'y': 700 - i * 8, 'id': 1}], 'touchMove'); pg.wait_for_timeout(30)
    pg.wait_for_timeout(600); out['stickUp'] = st()
    T([], 'touchEnd'); pg.wait_for_timeout(300)
    s = out['start']; e = out['stickUp']; d = math.hypot(e['x'] - s['x'], e['z'] - s['z'])
    out['forwardCheck'] = {'moved': round(d, 2), 'dirDotForward': round(((e['x'] - s['x']) * -math.sin(s['yaw']) + (e['z'] - s['z']) * -math.cos(s['yaw'])) / max(d, 1e-6), 3)}
    # 2. left stick right = turn right (classic mode), no sideways motion
    y0 = st()
    T([{'x': 90, 'y': 700, 'id': 1}], 'touchStart')
    for i in range(1, 9): T([{'x': 90 + i * 8, 'y': 700, 'id': 1}], 'touchMove'); pg.wait_for_timeout(30)
    pg.wait_for_timeout(500); y1 = st(); T([], 'touchEnd'); pg.wait_for_timeout(200)
    out['stickRightTurns'] = {'dyaw': round(y1['yaw'] - y0['yaw'], 3), 'moved': round(math.hypot(y1['x'] - y0['x'], y1['z'] - y0['z']), 2)}
    # 3. drag on the right = look: right turns right, up looks up
    l0 = st()
    T([{'x': 300, 'y': 420, 'id': 2}], 'touchStart')
    for i in range(1, 11): T([{'x': 300 + i * 6, 'y': 420 - i * 5, 'id': 2}], 'touchMove'); pg.wait_for_timeout(20)
    T([], 'touchEnd'); pg.wait_for_timeout(200); l1 = st()
    out['lookDrag'] = {'dyaw': round(l1['yaw'] - l0['yaw'], 3), 'dlook': round(l1['look'] - l0['look'], 3)}
    # 4. jump button, then again at the top: two jumps
    r = pg.evaluate("() => { const b = document.getElementById('jbtn').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }")
    T([{'x': r[0], 'y': r[1], 'id': 3}], 'touchStart'); pg.wait_for_timeout(60); down = pg.evaluate("() => document.getElementById('jbtn').classList.contains('down')"); T([], 'touchEnd')
    j1 = st(); pg.wait_for_timeout(560)
    T([{'x': r[0], 'y': r[1], 'id': 4}], 'touchStart'); pg.wait_for_timeout(60); T([], 'touchEnd'); j2 = st()
    pips = pg.evaluate("() => [...document.querySelectorAll('#pips b')].map(b => b.classList.contains('used') ? 0 : 1)")
    pg.wait_for_timeout(2600); j3 = st()
    out['jumpButton'] = {'pressedLook': down, 'afterFirst': j1, 'afterSecond': j2, 'pipsLeft': pips, 'landed': j3}
    # 5. hold the stick and tap jump with the other thumb
    T([{'x': 90, 'y': 700, 'id': 5}], 'touchStart'); T([{'x': 90, 'y': 640, 'id': 5}], 'touchMove'); pg.wait_for_timeout(200)
    T([{'x': 90, 'y': 640, 'id': 5}, {'x': r[0], 'y': r[1], 'id': 6}], 'touchStart'); pg.wait_for_timeout(150); m = st()
    T([], 'touchEnd'); pg.wait_for_timeout(1500)
    out['stickPlusJump'] = {'airborne': not m['grounded'], 'jumps': m['jumps']}
    # 6. switch to sidestep in the pause menu
    pb = pg.evaluate("() => { const r = document.getElementById('btnPause').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }"); pg.touchscreen.tap(pb[0], pb[1]); pg.wait_for_timeout(300)
    vis = pg.evaluate("() => getComputedStyle(document.getElementById('btnStick')).display")
    sb = pg.evaluate("() => { const r = document.getElementById('btnStick').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }"); pg.touchscreen.tap(sb[0], sb[1]); pg.wait_for_timeout(100)
    label = pg.evaluate("() => document.getElementById('btnStick').textContent")
    pg.screenshot(path='shots/pause_portrait.png')
    rb = pg.evaluate("() => { const r = document.getElementById('btnResume').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }"); pg.touchscreen.tap(rb[0], rb[1]); pg.wait_for_timeout(300)
    a0 = st()
    T([{'x': 90, 'y': 700, 'id': 7}], 'touchStart')
    for i in range(1, 9): T([{'x': 90 + i * 8, 'y': 700, 'id': 7}], 'touchMove'); pg.wait_for_timeout(30)
    pg.wait_for_timeout(500); a1 = st(); T([], 'touchEnd')
    rx, rz = math.cos(a0['yaw']), -math.sin(a0['yaw'])
    out['sidestepMode'] = {'buttonShown': vis, 'label': label, 'dyaw': round(a1['yaw'] - a0['yaw'], 3), 'movedRight': round((a1['x'] - a0['x']) * rx + (a1['z'] - a0['z']) * rz, 2)}
    pg.evaluate("() => __bh.setStick(true)")
    out['errors'] = [l for l in pg.logs if 'GPU stall' not in l]
    print(json.dumps(out, indent=1))
