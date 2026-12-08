import json
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))  # tools/, where harness.py lives
from harness import game_page
with game_page() as (pg, ctx):
    b = pg.evaluate("() => { const r = document.getElementById('btnPlay').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }"); pg.touchscreen.tap(b[0], b[1]); pg.wait_for_timeout(600)
    cdp = ctx.new_cdp_session(pg)
    st = lambda: pg.evaluate("() => { const P = __bvb.P; return {x: +P.pos.x.toFixed(2), y: +P.pos.y.toFixed(2), z: +P.pos.z.toFixed(2), cd: +P.dodgeCD.toFixed(2), state: __bvb.G.state}; }")
    T = lambda pts, typ: cdp.send('Input.dispatchTouchEvent', {'type': typ, 'touchPoints': pts})
    s0 = st()
    T([{'x': 90, 'y': 650, 'id': 1}], 'touchStart')
    for i in range(1, 9): T([{'x': 90, 'y': 650 - i * 8, 'id': 1}], 'touchMove'); pg.wait_for_timeout(40)
    pg.wait_for_timeout(1200); s1 = st()
    # dodge button while the stick is held: the dash goes the way the stick points
    r = pg.evaluate("() => { const b = document.getElementById('dbtn').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }")
    T([{'x': 90, 'y': 586, 'id': 1}, {'x': r[0], 'y': r[1], 'id': 3}], 'touchStart'); pg.wait_for_timeout(60)
    dodgeDown = pg.evaluate("() => document.getElementById('dbtn').classList.contains('down')"); s2 = st()
    T([{'x': 90, 'y': 586, 'id': 1}], 'touchEnd'); pg.wait_for_timeout(300)
    ready = pg.evaluate("() => document.getElementById('dbtn').classList.contains('ready')")
    pg.wait_for_timeout(900); readyAgain = pg.evaluate("() => document.getElementById('dbtn').classList.contains('ready')")
    # jump with the right thumb anywhere else
    T([{'x': 90, 'y': 586, 'id': 1}, {'x': 300, 'y': 500, 'id': 2}], 'touchStart'); pg.wait_for_timeout(250); s3 = st()
    T([], 'touchEnd'); pg.wait_for_timeout(1200); s4 = st()
    print(json.dumps({'start': s0, 'afterDrag': s1, 'dodgeButtonDown': dodgeDown, 'rightAfterDodge': s2, 'cooldownShowsNotReady': not ready, 'readyAfterCooldown': readyAgain, 'midJump': s3, 'landed': s4,
                      'errors': [l for l in pg.logs if 'GPU stall' not in l]}, indent=1))
