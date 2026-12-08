import json, sys, statistics as st
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))  # tools/, where harness.py lives
from harness import game_page
tiers = sys.argv[1].split(',')
seeds = int(sys.argv[2])
enemies = sys.argv[3] == "1"
fight = len(sys.argv) > 4 and sys.argv[4] == "1"
with game_page(viewport=(400, 300)) as (page, ctx):
    page.add_script_tag(path=os.path.join(HERE, 'bot_bh.js'))
    for tier in tiers:
        rs = [page.evaluate(f'() => BOT.fullRun("{tier}", {1000 + s * 7919}, {str(enemies).lower()}, {str(fight).lower()})') for s in range(seeds)]
        won = [r for r in rs if r['won']]
        times = [r['time'] for r in won]
        print(f"{tier:8s} enemies={enemies} fight={fight} won {len(won)}/{len(rs)}  time median {st.median(times) if times else '-'}  range {min(times) if times else '-'}-{max(times) if times else '-'}"
              f"  hits/run {st.mean(r['hits'] for r in rs):.2f}  falls/run {st.mean(r['falls'] for r in rs):.2f}  misses/run {st.mean(r['misses'] for r in rs):.2f}  stomps/run {st.mean(r['stomps'] for r in rs):.2f}")
        bad = [r for r in rs if not r['won']]
        for r in bad[:3]: print('   lost:', json.dumps(r))
    print('logs:', [l for l in page.logs if 'GPU stall' not in l])
