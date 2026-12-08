import json, sys
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))  # tools/, where harness.py lives
from harness import game_page
with game_page() as (page, ctx):
    page.wait_for_timeout(800)
    page.screenshot(path='shots/v3_title.png')
    info = page.evaluate('''() => { const B = window.__bvb; B.startGame(); return {plats: B.PLATS.length, trunks: B.TRUNKS.length, carrots: B.CARROTS.map(c => [c.id, +c.x.toFixed(2), +c.y.toFixed(2), +c.z.toFixed(2), +c.need.toFixed(2)])}; }''')
    page.wait_for_timeout(1500)
    page.screenshot(path='shots/v3_start.png')
    r = page.evaluate('''() => { const B = window.__bvb; const r = B.renderer.info.render; return {calls: r.calls, tris: r.triangles, state: B.G.state, pos: B.P.pos.toArray(), on: B.P.grounded}; }''')
    print(json.dumps(info))
    print(json.dumps(r))
    print('\n'.join(page.logs) or 'no console errors')
