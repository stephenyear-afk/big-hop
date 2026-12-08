"""For each carrot and the balloon: share of the last 3 s before reaching it during which it sits inside the clear part
of the screen (not off the edges, not under the HUD or the thumbs). Old camera (frameGoal 0) vs new (frameGoal 1)."""
import json, sys, collections
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))  # tools/, where harness.py lives
from harness import game_page
from run3 import SK
BOT = open(os.path.join(HERE, 'bot3.js')).read()
spec = json.loads(sys.argv[1]) if len(sys.argv) > 1 else {}
n = spec.get('n', 6)
names = {i: f'carrot {i + 1}' for i in range(12)}; names['lift'] = 'balloon'
res = {}
for vp_name, vp in (('portrait', (390, 844)), ('landscape', (844, 390))):
    with game_page(viewport=vp) as (page, ctx):
        for fg in (0, 1):
            agg = collections.defaultdict(list)
            for i in range(n):
                r = page.evaluate(BOT, {'skill': dict(SK[spec.get('skill', 'ace')], ninjas=False), 'maxT': 900, 'cfg': {'frameGoal': fg}, 'camAudit': True})
                for key, samples in r['cam'].items():
                    t_end = samples[-1][0]
                    win = [row[1] for row in samples if row[0] >= t_end - 3]
                    agg[key].append(sum(win) / max(1, len(win)))
                page.reload(); page.wait_for_function('window.__bvbReady === true', timeout=30000)
            res[(vp_name, fg)] = {k: sum(v) / len(v) for k, v in agg.items()}
order = [str(i) for i in range(9)] + ['lift'] + [str(i) for i in range(9, 12)]
print(f"{'goal':<10} {'portrait old':>13} {'portrait new':>13} {'landscape old':>14} {'landscape new':>14}")
for k in order:
    row = [res[(v, f)].get(k if k == 'lift' else int(k), res[(v, f)].get(k)) for v in ('portrait', 'landscape') for f in (0, 1)]
    nm = names['lift'] if k == 'lift' else names[int(k)]
    print(f"{nm:<10} " + ' '.join(f"{(100 * x if x is not None else float('nan')):12.0f}%" for x in row))
