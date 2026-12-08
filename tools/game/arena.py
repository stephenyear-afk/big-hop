"""Attack difficulty: the bot wanders the ground among the enemies (hearts never run out) and we count attacks, hits and dodges.
python3 arena.py TIERS SEEDS SECONDS   e.g. python3 arena.py perfect,ace,regular,casual 4 120
Each tier runs twice: 'ignore' (never reacts) and 'dodge' (reacts after a human-like delay). Reaction numbers are guesses."""
import sys, os, json, statistics as st
sys.path.insert(0, '..')
from harness import game_page

HERE = os.path.dirname(os.path.abspath(__file__))
tiers = (sys.argv[1] if len(sys.argv) > 1 else 'regular').split(',')
seeds = int(sys.argv[2]) if len(sys.argv) > 2 else 3
secs = int(sys.argv[3]) if len(sys.argv) > 3 else 120
with game_page(viewport=(400, 300)) as (page, ctx):
    page.add_script_tag(path=os.path.join(HERE, 'bot.js'))
    for tier in tiers:
        for mode in ('ignore', 'dodge'):
            rs = [page.evaluate(f'() => BOT.arena("{tier}", {2000 + s * 7919}, {secs}, {str(mode == "dodge").lower()})') for s in range(seeds)]
            mins = sum(r['minutes'] for r in rs); att = sum(r['attacks'] for r in rs); hits = sum(r['hits'] for r in rs)
            by = {}
            for r in rs:
                for k, v in r['hitBy'].items(): by[k] = by.get(k, 0) + v
            print(f"{tier:8s} {mode:6s} attacks/min {att / mins:5.1f}  hits/min {hits / mins:4.2f}  hit share {hits / max(att, 1):.0%}  dodged/min {sum(r['dodged'] for r in rs) / mins:4.1f}  hits by {json.dumps(by)}")
    print('console:', page.logs or 'clean')
