import sys, json, time
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))  # tools/, where harness.py lives
from harness import game_page
for vp, name in [((390, 844), 'portrait'), ((844, 390), 'landscape')]:
    with game_page(viewport=vp, touch=True) as (page, ctx):
        page.wait_for_timeout(1200)
        page.screenshot(path=f'shots/title_{name}.png')
        page.click('#btnPlay')
        page.wait_for_timeout(1500)
        page.screenshot(path=f'shots/play_{name}.png')
        info = page.evaluate('''() => { const B = window.__bh; return {state: B.G.state, pos: B.P.pos.toArray(), calls: B.renderer.info.render.calls, tris: B.renderer.info.render.triangles, plats: B.PLATS.length, solids: B.SOLIDS.length}; }''')
        print(name, json.dumps(info))
        print('logs:', page.logs)
