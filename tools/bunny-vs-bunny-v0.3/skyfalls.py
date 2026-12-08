"""Sky-only fall experiment: start on the balloon at the top with 9 carrots, inject a fumble on half the jumps, run until the
golden carrot or until the bunny lands below the sky (then stop). Per skill tier: falls in the sky, and where the ones that
left the sky ended up (trees vs ground). P(ground | fall) is the number Stephen asked to be about 10%."""
import json, sys, time
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))  # tools/, where harness.py lives
from harness import game_page
from run3 import SK
BOT = open(os.path.join(HERE, 'bot3.js')).read()
spec = json.loads(sys.argv[1])
VARIANTS = {
  'now': '',
  'final': '',
  'no_front_bank': "for (let i = PLATS.length - 1; i >= 0; i--) { const p = PLATS[i]; if (p.bank && p.z > -20) PLATS.splice(i, 1); }",
  'no_back_bank': "for (let i = PLATS.length - 1; i >= 0; i--) { const p = PLATS[i]; if (p.bank && p.z < -20) PLATS.splice(i, 1); }",
  'plus_front': "PLATS.push({kind: 'ell', x: 0, z: -9.5, rx: 4.2, rz: 3.0, h: 100, y: 100, bob: 0, ph: 0, tag: 'cloud', bank: true});",
  'shrink25': "for (const p of PLATS) if (p.bank) { p.rx *= 0.75; p.rz *= 0.75; }",
  'plus_front_fill': "PLATS.push({kind: 'ell', x: 0, z: -9.5, rx: 4.2, rz: 3.0, h: 100, y: 100, bob: 0, ph: 0, tag: 'cloud', bank: true}); PLATS.push({kind: 'ell', x: 0, z: -27, rx: 2.4, rz: 2.0, h: 100, y: 100, bob: 0, ph: 0, tag: 'cloud', bank: true});",
  'grow30': "PLATS.push({kind: 'ell', x: 0, z: -9.5, rx: 4.2, rz: 3.0, h: 100, y: 100, bob: 0, ph: 0, tag: 'cloud', bank: true}); for (const p of PLATS) if (p.bank) { p.rx *= 1.3; p.rz *= 1.3; }",
  'grow10': "PLATS.push({kind: 'ell', x: 0, z: -9.5, rx: 4.2, rz: 3.0, h: 100, y: 100, bob: 0, ph: 0, tag: 'cloud', bank: true}); for (const p of PLATS) if (p.bank) { p.rx *= 1.1; p.rz *= 1.1; }",
  'grow18': "PLATS.push({kind: 'ell', x: 0, z: -9.5, rx: 4.2, rz: 3.0, h: 100, y: 100, bob: 0, ph: 0, tag: 'cloud', bank: true}); for (const p of PLATS) if (p.bank) { p.rx *= 1.18; p.rz *= 1.18; }",
  'bigger': "for (const p of PLATS) if (p.bank) { p.rx *= 1.13; p.rz *= 1.13; }",
  'no_bank': "for (let i = PLATS.length - 1; i >= 0; i--) if (PLATS[i].bank) PLATS.splice(i, 1);",
}
t0 = time.time()
with game_page() as (page, ctx):
    for var in spec['variants']:
        for skill in spec.get('skills', ['regular']):
          for fz in spec.get('freeze', [None]):
            falls = ground = trees = sky_caught = wins = 0; lost = []; exits = {}; gpos = []
            for i in range(spec.get('n', 150)):
                sk = dict(SK[skill], ninjas=False, forceFumble=spec.get('ff', 0.5))
                if fz is not None: sk['freeze'] = fz
                o = {'skill': sk, 'maxT': 400,
                     'start': {'carrots': 9, 'lift': 'top', 'pos': [0, 100.6, -21]}, 'stopBelow': 95, 'pre': VARIANTS[var] if i == 0 else ''}
                r = page.evaluate(BOT, o)
                wins += r['win']
                if r.get('exitOn'): exits[r['exitOn']] = exits.get(r['exitOn'], 0) + 1
                for h in r['hops']:      # falls caught inside the sky (a fall out of the sky ends the run before it is logged as a hop)
                    if not h['ok'] and h['fromY'] >= 99 and h['fromY'] - h['landY'] > 0.6 and h['landY'] >= 95:
                        falls += 1; sky_caught += 1
                if r.get('exitOn'):
                    falls += 1
                    if r['exitY'] < 9.5: ground += 1; gpos.append((r['exitXZ'], r.get('exitFrom')))   # canyon floor, its rocks and ledges, or the plateau
                    else: trees += 1

            page.reload(); page.wait_for_function('window.__bvbReady === true', timeout=30000)
            p = ground / max(1, falls); se = (p * (1 - p) / max(1, falls)) ** 0.5
            print(f"{var:<17} {skill:<8} freeze {fz} exits {exits} runs {spec.get('n', 150)} wins {wins}  sky falls {falls}: caught in the sky {sky_caught}, caught by the trees {trees}, ground {ground}  -> P(ground|fall) {100*p:.1f}% +/- {100*se:.1f}", flush=True)
            if spec.get('where'): print('   ground landings (x, z) and the hop they came from:', gpos)
print(f'({time.time()-t0:.0f}s)')
