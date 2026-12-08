import json, sys, collections
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))  # tools/, where harness.py lives
from harness import game_page
from run3 import SK
BOT = open(os.path.join(HERE, 'bot3.js')).read()
for skill in sys.argv[1].split(','):
    c = collections.Counter(); n = 0
    with game_page() as (page, ctx):
        for i in range(400):
            r = page.evaluate(BOT, {'skill': dict(SK[skill], ninjas=False, forceFumble=0.7), 'maxT': 400, 'start': {'carrots': 9, 'lift': 'top', 'pos': [0, 100.6, -21]}, 'stopBelow': 95})
            if r.get('exitOn') and r['exitY'] < 9.5:
                n += 1; c[(r['exitForced'] or 'natural', 'dash' if r['exitDash'] else 'no dash', r['exitRec'] or 'no recovery')] += 1
    print(skill, 'ground falls', n, dict(c))
