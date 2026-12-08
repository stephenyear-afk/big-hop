import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))  # tools/, where harness.py lives
from harness import game_page
for vp, name in [((390, 844), 'end_portrait'), ((844, 390), 'end_landscape')]:
    with game_page(viewport=vp) as (pg, ctx):
        pg.add_script_tag(path=os.path.join(HERE, 'bot_bh.js'))
        r = pg.evaluate('() => BOT.fullRun("regular", 4242, true, true)')
        pg.wait_for_timeout(700)
        pg.screenshot(path=f'shots/{name}.png')
        print(name, r, pg.evaluate("() => document.getElementById('stats').innerText.replace(/\\n/g, ' | ')"), [l for l in pg.logs if 'GPU stall' not in l])
