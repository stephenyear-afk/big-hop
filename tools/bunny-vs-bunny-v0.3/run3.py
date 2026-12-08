import json, sys, time
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))  # tools/, where harness.py lives
from harness import game_page
BOT = open(os.path.join(HERE, 'bot3.js')).read()
SK = {
  'ace':     {'react': 0.30, 'jitter': 0.08, 'miss': 0.05, 'sigR': 0.2, 'sigT': 0.07, 'lapse': 0.05, 'dirErr': 0.2, 'air': 0.9, 'aimDir': 0.05, 'depth': 0.4, 'botch': 0.04, 'freeze': 0.0, 'dash': 0.9, 'reactAir': 0.3, 'hes': [0.1, 0.4], 'orient': [0.5, 1.5], 'move': 0.92, 'dodgeLead': 0.22, 'panic': 0.0, 'takeoff': 0.12},
  'regular': {'react': 0.40, 'jitter': 0.12, 'miss': 0.1, 'sigR': 0.35, 'sigT': 0.12, 'lapse': 0.15, 'dirErr': 0.35, 'air': 0.75, 'aimDir': 0.1, 'depth': 0.8, 'botch': 0.08, 'freeze': 0.1, 'dash': 0.6, 'reactAir': 0.45, 'hes': [0.3, 0.9], 'orient': [1.5, 3.5], 'move': 0.85, 'dodgeLead': 0.26, 'panic': 0.15, 'takeoff': 0.25},
  'casual':  {'react': 0.55, 'jitter': 0.18, 'miss': 0.15, 'sigR': 0.5, 'sigT': 0.18, 'lapse': 0.25, 'dirErr': 0.5, 'air': 0.6, 'aimDir': 0.16, 'depth': 1.3, 'botch': 0.14, 'freeze': 0.3, 'dash': 0.25, 'reactAir': 0.6, 'hes': [0.6, 1.6], 'orient': [2.5, 6], 'move': 0.75, 'dodgeLead': 0.3, 'panic': 0.35, 'takeoff': 0.4},
}
def runs(skill, n, start=None, extra=None, cfg=None, maxT=1500, stopAfterHops=None):
    out = []
    with game_page() as (page, ctx):
        for i in range(n):
            o = {'skill': dict(SK[skill], **(extra or {})), 'maxT': maxT, 'cfg': cfg or {}}
            if start: o['start'] = start
            if stopAfterHops: o['stopAfterHops'] = stopAfterHops
            out.append(page.evaluate(BOT, o))
            if start or cfg: page.reload(); page.wait_for_function('window.__bvbReady === true', timeout=30000)
        logs = [l for l in page.logs if 'GPU stall' not in l]
    return out, logs
if __name__ == '__main__':
    spec = json.loads(sys.argv[1]) if len(sys.argv) > 1 else {}
    t0 = time.time()
    rs, logs = runs(spec.get('skill', 'ace'), spec.get('n', 1), spec.get('start'), spec.get('extra'), spec.get('cfg'), spec.get('maxT', 1500))
    for r in rs:
        hops = r.pop('hops')
        print(json.dumps({k: v for k, v in r.items()}))
        bad = [h for h in hops if not h.get('ok')]
        print(f"  hops {len(hops)}, failed {len(bad)}:", bad[:12])
    print('logs:', logs[:5], f'({time.time()-t0:.0f}s)')
