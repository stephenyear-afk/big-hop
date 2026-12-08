import json, sys
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))  # tools/, where harness.py lives
from harness import game_page
tiers = sys.argv[1].split(',') if len(sys.argv) > 1 else ['perfect']
tries = int(sys.argv[2]) if len(sys.argv) > 2 else 1
with game_page(viewport=(400, 300)) as (page, ctx):
    page.add_script_tag(path=os.path.join(HERE, 'bot_bh.js'))
    for tier in tiers:
        res = page.evaluate(f'() => BOT.legStats("{tier}", {tries}, 12345)')
        print('==', tier)
        for r in res:
            print(f"  {r['leg']:34s} {r['ok']:3d}/{r['tries']}", ' '.join(json.dumps(f) for f in r['fails'][:2]))
    print('logs:', [l for l in page.logs if 'GPU stall' not in l])
