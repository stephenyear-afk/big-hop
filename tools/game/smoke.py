"""Smoke test: the game loads in portrait and landscape with no console errors; screenshots of the title and first seconds."""
import sys
sys.path.insert(0, '..')
from harness import game_page

ok = True
for name, vp, touch in [('portrait', (390, 844), True), ('landscape', (844, 390), True), ('desktop', (1280, 760), False)]:
    with game_page(viewport=vp, touch=touch) as (page, ctx):
        page.wait_for_timeout(600)
        page.screenshot(path=f'shots/title_{name}.png')
        page.evaluate('() => window.__bh.startGame()')
        page.wait_for_timeout(1500)
        page.screenshot(path=f'shots/play_{name}.png')
        st = page.evaluate('() => ({state: __bh.G.state, y: __bh.P.pos.y, enemies: __bh.ENEMIES.length, calls: __bh.renderer.info.render.calls})')
        print(name, st, 'logs:', page.logs or 'none')
        ok = ok and not page.logs and st['state'] == 'playing'
print('PASS' if ok else 'FAIL')
