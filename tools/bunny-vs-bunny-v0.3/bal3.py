import json, sys, time, statistics as stt
from run3 import runs, SK

def big(h):  # the game's big-fall rule: height lost from takeoff > max(12, 1.2 J)
    return h['fromY'] - h['landY'] > max(12, 1.2 * h['J'])

def summarize(label, rs):
    wins = [r for r in rs if r['win']]
    t = sorted(r['time'] for r in wins) or [0]
    q = lambda xs, p: xs[min(len(xs) - 1, int(p * len(xs)))]
    kos = [r['kos'] for r in rs]
    hops = [h for r in rs for h in r['hops']]
    high = [h for h in hops if h['fromY'] >= 17.5 and h['to'] != 'carrot']
    fum = [h for h in high if not h['ok']]
    cat = {'same': 0, 'down': 0, 'big': 0, 'ground': 0}
    for h in fum:
        lost = h['fromY'] - h['landY']
        cat['ground' if h['land'] in ('F', 'Q') else 'same' if lost < 0.6 else 'big' if big(h) else 'down'] += 1
    hw = {}; [hw.__setitem__(k, hw.get(k, 0) + v) for r in rs for k, v in r['hitWhere'].items()]
    kw = {}; [kw.__setitem__(k, kw.get(k, 0) + v) for r in rs for k, v in r['kosWhere'].items()]
    line = (f"{label:<26} win {len(wins)}/{len(rs)}  time med {stt.median(t):5.0f}s [{q(t,0.2):.0f}-{q(t,0.8):.0f}]  KOs {stt.mean(kos):.2f} (0:{kos.count(0)} 1:{kos.count(1)} 2+:{sum(k>=2 for k in kos)})"
            f"  hits {stt.mean(r['hitsG'] for r in rs):.1f} {hw}  KO@{kw}  dodge presses {stt.mean(r['dodgePress'] for r in rs):.1f}  bigfalls {stt.mean(r['falls'] for r in rs):.2f}")
    line2 = (f"    hops/run {len(hops)/len(rs):.0f}; from >=17.5 m: {len(high)/len(rs):.1f}/run, fumbled {len(fum)} of {len(high)} ({100*len(fum)/max(1,len(high)):.1f}%)  "
             f"-> back to same level {cat['same']}, lost < big {cat['down']}, big but caught {cat['big']}, ground {cat['ground']}  dash used {sum(h['dash'] for h in fum)}  stuck {sum(r['stuck'] for r in rs)}  timeouts {sum(r['timeout'] for r in rs)}")
    bands = [(17.5, 20, 'tier 18 (nothing below but ground)'), (26, 60, 'trees 27-53'), (60, 999, 'lift and sky')]
    line3 = ''
    for lo, hi, nm in bands:
        hh = [h for h in hops if lo <= h['fromY'] < hi and h['to'] != 'carrot']
        ff = [h for h in hh if not h['ok']]
        g = [h for h in ff if h['land'] in ('F', 'Q')]
        same = [h for h in ff if h['fromY'] - h['landY'] < 0.6]
        line3 += f"\n    {nm:<36} hops {len(hh):4d}  fumbles {len(ff):3d} ({100*len(ff)/max(1,len(hh)):4.1f}%)  same level {len(same):3d}  caught lower {len(ff)-len(g)-len(same):3d}  ground {len(g):3d}"
    to = [r for r in rs if r['timeout']]
    if to: line3 += '\n    timeouts: ' + '; '.join(f"carrots {r['carrots']} at {r['pos']} last {[(h['from'], h['to'], h['land']) for h in r['hops'][-3:]]}" for r in to)
    return line + '\n' + line2 + line3

if __name__ == '__main__':
    spec = json.loads(sys.argv[1])
    t0 = time.time()
    for c in spec['configs']:
        cfgname, skill, extra = c[0], c[1], c[2]
        cfg = c[3] if len(c) > 3 else spec.get('cfg')
        rs, logs = runs(skill, spec.get('n', 5), spec.get('start'), extra, cfg, spec.get('maxT', 1500))
        print(summarize(f'{skill}/{cfgname}', rs), flush=True)
        if logs: print('   logs', logs[:3])
    print(f'({time.time()-t0:.0f}s)')
