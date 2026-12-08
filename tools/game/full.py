"""Full playthroughs by the route bot: python3 full.py TIERS SEEDS [MODES]
TIERS like ace,regular,casual; MODES from: calm (enemies off), ignore (enemies on, bot never reacts), dodge (enemies on, bot reacts).
Example: python3 full.py regular,casual 20 calm,ignore,dodge"""
import sys, os, json, statistics as st
sys.path.insert(0, '..')
from harness import game_page

HERE = os.path.dirname(os.path.abspath(__file__))
tiers = (sys.argv[1] if len(sys.argv) > 1 else 'regular').split(',')
seeds = int(sys.argv[2]) if len(sys.argv) > 2 else 5
modes = (sys.argv[3] if len(sys.argv) > 3 else 'calm,ignore,dodge').split(',')
with game_page(viewport=(400, 300)) as (page, ctx):
    page.add_script_tag(path=os.path.join(HERE, 'bot.js'))
    for tier in tiers:
        for mode in modes:
            en, dg = mode != 'calm', mode == 'dodge'
            rs = [page.evaluate(f'() => BOT.fullRun("{tier}", {1000 + s * 7919}, {str(en).lower()}, {str(dg).lower()})') for s in range(seeds)]
            won = [r for r in rs if r['won']]; times = [r['time'] for r in won]
            m = lambda k: st.mean(r[k] for r in rs)
            print(f"{tier:8s} {mode:6s} won {len(won)}/{len(rs)}  time median {st.median(times) if times else '-'}  "
                  f"hits/run {m('hits'):.2f}  attacks/run {m('attacks'):.1f}  dodged/run {m('dodged'):.2f}  falls/run {m('falls'):.2f}  KOs {sum(r['ending'] == 'ko' for r in rs)}")
            for r in [r for r in rs if not r['won']][:2]: print('   lost:', json.dumps(r))
    print('console:', page.logs or 'clean')
