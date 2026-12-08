import json
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))  # tools/, where harness.py lives
from harness import game_page
with game_page(viewport=(1280, 800), touch=False) as (pg, ctx):
    pg.click('#btnPlay'); pg.wait_for_timeout(400)
    pg.evaluate("() => { for (const e of __bh.ENEMIES) e.alive = false; }")
    st = lambda: pg.evaluate("() => { const P = __bh.P; return {x: +P.pos.x.toFixed(2), y: +P.pos.y.toFixed(2), z: +P.pos.z.toFixed(2), yaw: +P.yaw.toFixed(2), look: +P.look.toFixed(2), jumps: P.jumps, state: __bh.G.state}; }")
    a = st(); pg.keyboard.down('KeyW'); pg.wait_for_timeout(500); pg.keyboard.up('KeyW'); b = st()
    pg.keyboard.down('ArrowLeft'); pg.wait_for_timeout(300); pg.keyboard.up('ArrowLeft'); c = st()
    pg.mouse.move(640, 400); pg.mouse.down(); pg.mouse.move(700, 360, steps=6); pg.mouse.up(); pg.wait_for_timeout(100); d = st()
    pg.keyboard.press('Space'); pg.wait_for_timeout(560); pg.keyboard.press('Space'); pg.wait_for_timeout(560); pg.keyboard.press('Space'); pg.wait_for_timeout(200); e = st()
    pg.wait_for_timeout(3000); f = st()
    pg.keyboard.press('KeyP'); pg.wait_for_timeout(200); g = st()
    pg.screenshot(path='shots/desktop_pause.png')
    pg.keyboard.press('KeyP'); pg.wait_for_timeout(200); h = st()
    print(json.dumps({'start': a, 'afterW': b, 'afterLeftArrow': c, 'afterMouseDrag': d, 'tripleMid': e, 'landed': f, 'paused': g['state'], 'resumed': h['state'],
        'touchUI': pg.evaluate("() => document.body.classList.contains('touchui')"), 'ctl': pg.evaluate("() => document.getElementById('ctl').innerText"),
        'errors': [l for l in pg.logs if 'GPU stall' not in l]}, indent=1))
