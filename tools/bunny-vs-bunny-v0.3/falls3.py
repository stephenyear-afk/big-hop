"""Fall experiment: start at the cliff camp with 6 carrots, ninjas off, climb to the golden carrot.
A 'fall' is a failed hop that ends more than 0.6 m below its takeoff. Report where falls from >= 26 m end up."""
import json, sys, time, collections
from run3 import runs, SK
spec = json.loads(sys.argv[1]) if len(sys.argv) > 1 else {}
n = spec.get('n', 40)
t0 = time.time()
for skill in spec.get('skills', ['ace', 'regular', 'casual']):
    rs, logs = runs(skill, n, {'carrots': 6, 'pos': [0, 9.3, -27]}, dict({'ninjas': False}, **spec.get('extra', {})), spec.get('cfg'), 1500)
    hops = [h for r in rs for h in r['hops']]
    res = {}
    for band, lo, hi in (('trees 27-53', 26, 60), ('lift+sky', 60, 999)):
        hh = [h for h in hops if lo <= h['fromY'] < hi and h['to'] != 'carrot']
        falls = [h for h in hh if not h['ok'] and h['fromY'] - h['landY'] > 0.6]
        g = [h for h in falls if h['land'] in ('F', 'Q')]
        big = [h for h in falls if h['land'] not in ('F', 'Q') and h['fromY'] - h['landY'] > max(12, 1.2 * h['J'])]
        lost = sorted(h['fromY'] - h['landY'] for h in falls)
        res[band] = (len(hh), len(falls), len(g), len(big), lost)
        rg = sorted(h.get('regain', 999) for h in falls if h['land'] in ('F', 'Q')); rc = sorted(h.get('regain', 999) for h in falls if h['land'] not in ('F', 'Q'))
        byk = {'regain_ground_med': rg[len(rg)//2] if rg else None, 'regain_caught_med': rc[len(rc)//2] if rc else None}
        for h in falls: byk.setdefault(h.get('forced') or 'natural', [0, 0]); byk[h.get('forced') or 'natural'][0] += 1; byk[h.get('forced') or 'natural'][1] += h['land'] in ('F', 'Q')
        res[band] = res[band] + (byk,)
    wins = sum(r['win'] for r in rs); times = sorted(r['time'] for r in rs if r['win'])
    print(f"{skill:<8} runs {n} wins {wins}  time from camp med {times[len(times)//2] if times else 0:.0f}s  big falls/run {sum(r['falls'] for r in rs)/n:.2f}")
    for band, (nh, nf, ng, nb, lost, byk) in res.items():
        med = lost[len(lost)//2] if lost else 0
        p = ng / max(1, nf); se = (p * (1 - p) / max(1, nf)) ** 0.5
        print(f"    {band:<12} hops {nh:5d}  falls {nf:4d} ({100*nf/max(1,nh):4.1f}% of hops)  all the way down {ng:3d} ({100*p:4.1f}% +/- {100*se:.1f} of falls)  caught but big {nb:3d}  median height lost {med:.0f} m  by kind {byk}")
    if logs: print('   logs', logs[:2])
print(f'({time.time()-t0:.0f}s)')
