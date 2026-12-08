"""Touch controls through real touch events (the game runs on its own clock here, as on a phone):
the stick moves relative to the camera, a drag on the right turns the camera, the jump and dodge buttons work,
two thumbs at once work, and the tuning panel opens from the pause menu and changes a number."""
import sys, json, math
sys.path.insert(0, '..')
from harness import game_page

results = []


def check(name, ok, info):
    results.append(bool(ok))
    print(('PASS ' if ok else 'FAIL ') + name + '  ' + json.dumps(info, default=str))


for name, vp in [('portrait', (390, 844)), ('landscape', (844, 390))]:
    W, H = vp
    with game_page(viewport=vp) as (pg, ctx):
        cdp = ctx.new_cdp_session(pg)
        T = lambda pts, typ: cdp.send('Input.dispatchTouchEvent', {'type': typ, 'touchPoints': pts})
        center = lambda sel: pg.evaluate(f"() => {{ const r = document.querySelector('{sel}').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }}")
        st = lambda: pg.evaluate("""() => { const {P, C, G} = __bh; return {x: P.pos.x, y: P.pos.y, z: P.pos.z, yaw: C.yaw, pitch: C.pitch, jumps: P.jumps,
            grounded: P.grounded, dodgeT: P.dodgeT, dodgeCD: P.dodgeCD, state: G.state}; }""")
        wait = lambda js, ms=4000: pg.wait_for_function('() => { const {P, C, G} = __bh; return ' + js + '; }', timeout=ms)
        b = center('#btnPlay'); pg.touchscreen.tap(*b); wait("G.state === 'playing'")
        pg.evaluate('() => __bh.setEnemiesOff(true)')
        check(f'{name}: play starts, touch layout shown', pg.evaluate("() => document.body.classList.contains('touchui') && getComputedStyle(document.getElementById('dbtn')).display !== 'none'"), {})

        # 1. stick up: run away from the camera
        sx, sy = W * 0.18, H * 0.8
        a = st(); T([{'x': sx, 'y': sy, 'id': 1}], 'touchStart')
        for i in range(1, 9): T([{'x': sx, 'y': sy - i * 8, 'id': 1}], 'touchMove')
        pg.wait_for_timeout(700); b2 = st(); T([], 'touchEnd'); pg.wait_for_timeout(200)
        d = math.hypot(b2['x'] - a['x'], b2['z'] - a['z'])
        fwd = ((b2['x'] - a['x']) * -math.sin(a['yaw']) + (b2['z'] - a['z']) * -math.cos(a['yaw'])) / max(d, 1e-6)
        check(f'{name}: stick up runs away from the camera', d > 1 and fwd > 0.9, {'moved': round(d, 2), 'alongCameraForward': round(fwd, 3)})

        # 2. stick right: run to the camera's right, and the camera doesn't swing round to follow a sideways run
        a = st(); T([{'x': sx, 'y': sy, 'id': 1}], 'touchStart')
        for i in range(1, 9): T([{'x': sx + i * 8, 'y': sy, 'id': 1}], 'touchMove')
        pg.wait_for_timeout(1800); b2 = st(); T([], 'touchEnd'); pg.wait_for_timeout(200)
        d = math.hypot(b2['x'] - a['x'], b2['z'] - a['z'])
        right = ((b2['x'] - a['x']) * math.cos(a['yaw']) + (b2['z'] - a['z']) * -math.sin(a['yaw'])) / max(d, 1e-6)
        check(f'{name}: stick right runs to the right; the camera holds still', d > 1 and right > 0.9 and abs(b2['yaw'] - a['yaw']) < 0.1,
              {'moved': round(d, 2), 'alongCameraRight': round(right, 3), 'yawChange': round(b2['yaw'] - a['yaw'], 3)})

        # 3. drag on the right side: turn the camera (right drag turns the view right; up drag raises it)
        lx, ly = W * 0.7, H * 0.45
        a = st(); T([{'x': lx, 'y': ly, 'id': 2}], 'touchStart')
        for i in range(1, 11): T([{'x': lx + i * 6, 'y': ly - i * 3, 'id': 2}], 'touchMove')
        T([], 'touchEnd'); pg.wait_for_timeout(250); b2 = st()
        check(f'{name}: dragging on the right turns the camera', b2['yaw'] < a['yaw'] - 0.2 and b2['pitch'] > a['pitch'], {'yaw': round(b2['yaw'] - a['yaw'], 3), 'pitch': round(b2['pitch'] - a['pitch'], 3)})

        # 4. jump button, then again at the top of the hop
        j = center('#jbtn')
        T([{'x': j[0], 'y': j[1], 'id': 3}], 'touchStart'); pressed = pg.evaluate("() => document.getElementById('jbtn').classList.contains('down')"); T([], 'touchEnd')
        wait('!P.grounded && P.jumps === 1'); wait('P.vel.y <= 0')
        T([{'x': j[0], 'y': j[1], 'id': 4}], 'touchStart'); T([], 'touchEnd')
        wait('P.jumps === 2', 1500)
        pips = pg.evaluate("() => [...document.querySelectorAll('#pips b')].map(b => b.classList.contains('used') ? 0 : 1)")
        wait('P.grounded', 8000)
        check(f'{name}: jump button jumps, and again at the top', pressed and pips == [1, 0, 0], {'pressedLook': pressed, 'pipsLeft': pips})

        # 5. dodge button: dodges, then shows its cooldown
        pg.wait_for_timeout(300)
        dd = center('#dbtn'); a = st()
        T([{'x': dd[0], 'y': dd[1], 'id': 5}], 'touchStart'); dn = pg.evaluate("() => document.getElementById('dbtn').classList.contains('down')"); T([], 'touchEnd')
        wait('P.dodgeCD > 0', 1500); pg.wait_for_timeout(120)
        cd = pg.evaluate("() => parseFloat(document.getElementById('dcd').style.height) || 0")
        b2 = st(); moved = math.hypot(b2['x'] - a['x'], b2['z'] - a['z'])
        check(f'{name}: dodge button dodges and shows its cooldown', dn and moved > 2 and cd > 0, {'pressedLook': dn, 'moved': round(moved, 2), 'cooldownShown%': cd})

        # 6. two thumbs: hold the stick, tap jump
        pg.wait_for_timeout(900)
        T([{'x': sx, 'y': sy, 'id': 6}], 'touchStart'); T([{'x': sx, 'y': sy - 50, 'id': 6}], 'touchMove'); pg.wait_for_timeout(250)
        T([{'x': sx, 'y': sy - 50, 'id': 6}, {'x': j[0], 'y': j[1], 'id': 7}], 'touchStart')
        wait('!P.grounded', 1500); m = st(); T([], 'touchEnd')
        sp = pg.evaluate('() => Math.hypot(__bh.P.vel.x, __bh.P.vel.z)')
        check(f'{name}: running and jumping with two thumbs', not m['grounded'] and sp > 2, {'airborne': not m['grounded'], 'speed': round(sp, 2)})
        wait('P.grounded', 8000)

        # 7. pause, open the tuning panel, move a slider, close it, resume
        p = center('#btnPause'); pg.touchscreen.tap(*p); wait("G.state === 'paused'")
        pg.touchscreen.tap(*center('#btnTune')); pg.wait_for_timeout(200)
        open_ = pg.evaluate("() => document.getElementById('dev').classList.contains('on')")
        pg.screenshot(path=f'shots/dev_{name}.png')
        before = pg.evaluate('() => __bh.CFG.jump3')
        pg.evaluate("""() => { const s = document.getElementById('dv_jump3'); s.value = 7; s.dispatchEvent(new Event('input', {bubbles: true})); }""")
        after = pg.evaluate('() => __bh.CFG.jump3')
        marked = pg.evaluate("() => document.querySelector('.row[data-k=jump3]').classList.contains('changed')")
        saved = pg.evaluate("() => localStorage.getItem('bighop-p0-tuning')")
        pg.touchscreen.tap(*center('#dvPlay')); pg.wait_for_timeout(250)
        resumed = pg.evaluate("() => __bh.G.state === 'playing' && !document.getElementById('dev').classList.contains('on')")
        pg.evaluate("() => { document.getElementById('dvReset').click(); }")
        check(f'{name}: tuning panel opens from pause, a slider changes the game and is remembered', open_ and before == 5 and after == 7 and marked and '"jump3":7' in (saved or '') and resumed,
              {'open': open_, 'jump3': [before, after], 'marked': marked, 'saved': saved, 'resumed': resumed})

        check(f'{name}: no console errors', not pg.logs, pg.logs)

print(f'{sum(results)}/{len(results)} passed')
print('PASS' if all(results) else 'FAIL')
