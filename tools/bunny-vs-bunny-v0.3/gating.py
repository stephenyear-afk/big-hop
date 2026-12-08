"""Which carrots can be reached with n carrots eaten? Platform data comes from the live page; reach is analytic.
generous = best case for a cheater: running dodge-jump start (9.5 m/s), perfect steering, air dash at the apex (+3.6 m)
stingy   = the intended route: standing jump, 85% of ideal steering, 0.35 m height margin, no dash"""
import json, math
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))  # tools/, where harness.py lives
from harness import game_page

with game_page() as (page, ctx):
    W = page.evaluate('''() => { const B = window.__bvb;
      return {plats: B.PLATS.map(p => ({kind: p.kind, x: p.x, z: p.z, r: p.r, rx: p.rx, rz: p.rz, x1: p.x1, z1: p.z1, x2: p.x2, z2: p.z2, w: p.w, h: p.h, bob: p.bob, tag: p.tag, tree: p.tree || ''})),
              trunks: B.TRUNKS.map(t => ({x: t.x, z: t.z, r0: t.r0, r1: t.r1, y0: t.y0, y1: t.y1})),
              carrots: B.CARROTS.map(c => ({id: c.id, x: c.x, y: c.y, z: c.z, gold: c.gold, need: c.need})),
              cfg: B.CFG, J: [...Array(12).keys()].map(n => B.JT(n)), lift: {dock: B.LIFT.dock, top: B.LIFT.top}}; }''')
json.dump(W, open('world3.json', 'w'))
cfg = W['cfg']; R0, CH, R1 = cfg['R0'], cfg['cliffH'], cfg['R1']; FM = cfg['fallMul']

def phys(J):
    T = 0.9 * (J / 3) ** 0.36; g = 8 * J / (T * T); return g, math.sqrt(2 * g * J)

def samples(p, inset):
    pts = []
    if p['kind'] == 'disc':
        r = max(0.05, p['r'] - inset)
        for i in range(7):
            rr = r * i / 6
            for k in range(max(1, int(6 * i))):
                a = 2 * math.pi * k / max(1, int(6 * i)); pts.append((p['x'] + math.cos(a) * rr, p['z'] + math.sin(a) * rr))
    elif p['kind'] == 'ell':
        for i in range(7):
            u = max(0.0, 1 - inset / min(p['rx'], p['rz'])) * i / 6
            for k in range(max(1, int(6 * i))):
                a = 2 * math.pi * k / max(1, int(6 * i)); pts.append((p['x'] + math.cos(a) * p['rx'] * u, p['z'] + math.sin(a) * p['rz'] * u))
    else:
        vx, vz = p['x2'] - p['x1'], p['z2'] - p['z1']; L = math.hypot(vx, vz); nx, nz = -vz / L, vx / L
        w = max(0.0, p['w'] - inset)
        for i in range(25):
            t = i / 24
            for o in (-w, 0, w): pts.append((p['x1'] + vx * t + nx * o, p['z1'] + vz * t + nz * o))
    return pts

def trunk_block(x, z, y):
    for t in W['trunks']:
        if t['y0'] - 0.5 <= y <= t['y1']:
            rr = t['r0'] * 1.7 if y < t['y0'] + 2.6 else t['r0'] + (t['r1'] - t['r0']) * (y - t['y0']) / (t['y1'] - t['y0'])
            if math.hypot(x - t['x'], z - t['z']) < rr + 0.32: return True
    return False

# regions: floor, plateau, then every platform (the lift appears at dock and at top)
REG = [{'name': 'floor', 'y': 0, 'pts': [(math.cos(a) * r, math.sin(a) * r) for r in [i * 0.8 for i in range(30)] if r < R0 - 0.35 for a in [k * 2 * math.pi / max(1, int(r * 4)) for k in range(max(1, int(r * 4)))]], 'inside': True},
       {'name': 'plateau', 'y': CH, 'pts': [(math.cos(a) * r, math.sin(a) * r) for r in [R0 + 0.15 + i * 0.6 for i in range(42)] if r < R1 - 0.5 for a in [k * 2 * math.pi / int(r * 3) for k in range(int(r * 3))]], 'inside': False}]
for i, p in enumerate(W['plats']):
    if p['tag'] == 'lift':
        for key in ('dock', 'top'):
            q = dict(p, x=W['lift'][key]['x'], z=W['lift'][key]['z'], h=W['lift'][key]['y'])
            REG.append({'name': f'lift-{key}', 'y': q['h'], 'p': q, 'inside': math.hypot(q['x'], q['z']) < R0})
        continue
    nm = f"{p['tag']}{'-' + p['tree'] if p['tree'] else ''}@{p['h']:.1f}#{i}"
    REG.append({'name': nm, 'y': p['h'], 'p': p, 'inside': math.hypot(p['x'], p['z']) < R0 if p['kind'] != 'seg' else math.hypot(p['x2'], p['z2']) < R0})
for r in REG:
    if 'p' in r:
        r['pts_take'] = samples(r['p'], 0.3); r['pts_land'] = samples(r['p'], 0.25); r['bob'] = r['p'].get('bob', 0)
    else:
        pts = [q for q in r['pts'] if not trunk_block(q[0], q[1], r['y'] + 0.1)]
        r['pts_take'] = r['pts_land'] = pts; r['bob'] = 0

def reach(J, dy, mode):
    g, v0 = phys(J)
    J = J - v0 / 240          # the fixed 1/120 s step peaks about v0*dt/2 below the ideal apex
    if dy > J - (0 if mode == 'gen' else 0.35): return None
    t = v0 / g + math.sqrt(2 * (J - dy) / (g * FM))
    if mode == 'gen': return 9.5 * t + 3.6, t, g, v0
    d = 13 * t * t if t <= 0.32 else 1.33 + 8.36 * (t - 0.32)
    return 0.85 * d, t, g, v0

def min_dist(A, B, J, mode, ya, yb):
    """smallest horizontal hop between the two regions, with the canyon-wall rule"""
    best = 1e9
    # coarse prefilter by bounding distance
    for (ax, az) in A['pts_take'][::1]:
        for (bx, bz) in B['pts_land']:
            d = math.hypot(ax - bx, az - bz)
            if d >= best: continue
            ra, rb = math.hypot(ax, az), math.hypot(bx, bz)
            if ra < R0 and rb >= R0 and ya < CH:          # inside the canyon, landing outside: must clear the rim first
                need = CH - ya
                g, v0 = phys(J)
                if J < need: continue
                t9 = (v0 - math.sqrt(max(0, v0 * v0 - 2 * g * need))) / g
                rr = reach(J, yb - ya, mode)
                if not rr: continue
                # distance outside the rim must be covered after t9
                dout = max(0.0, d * (rb - R0) / max(1e-6, rb - ra)) if rb > ra else d
                vmax = 9.5 if mode == 'gen' else 8.36 * 0.85
                if dout > vmax * (rr[1] - t9) + (3.6 if mode == 'gen' else 0): continue
            if mode == 'sting':                             # trunks block the straight line in the stingy model
                blocked = False
                for s in (0.25, 0.5, 0.75):
                    if trunk_block(ax + (bx - ax) * s, az + (bz - az) * s, max(ya, yb) - 0.5): blocked = True; break
                if blocked: continue
            best = d
    return best

def closure(J, mode):
    have = {'floor'}; changed = True; edges = {}
    while changed:
        changed = False
        for A in REG:
            if A['name'] not in have: continue
            for B in REG:
                if B['name'] in have: continue
                if A['name'] == 'lift-dock' and B['name'] == 'lift-top': have.add(B['name']); changed = True; continue
                ya = A['y'] + (A['bob'] if mode == 'gen' else -A['bob']); yb = B['y'] - (B['bob'] if mode == 'gen' else -B['bob'])
                rr = reach(J, yb - ya, mode)
                if not rr: continue
                d = min_dist(A, B, J, mode, ya, yb)
                if d <= rr[0]: have.add(B['name']); edges[B['name']] = (A['name'], round(d, 2), round(rr[0], 2), round(J - (yb - ya), 2)); changed = True
    return have, edges

def carrots_from(have, J, mode):
    out = {}
    for c in W['carrots']:
        best = None
        for A in REG:
            if A['name'] not in have: continue
            ya = A['y'] + (A['bob'] if mode == 'gen' else -A['bob'])
            top = c['y'] - (1.3 if c['gold'] else 0.95) - 0.45 + (0 if mode == 'gen' else 0.2)
            dy = top - ya
            g, v0 = phys(J); J2 = J; J = J - v0 / 240
            if dy > J: J = J2; continue
            t = v0 / g + math.sqrt(2 * (J - max(dy, -1e9)) / (g * FM)) if dy <= J else 0
            rr = 9.5 * t + 3.6 + 0.95 if mode == 'gen' else 0.85 * (1.33 + 8.36 * max(0, t - 0.32)) + 0.6
            d = min(math.hypot(px - c['x'], pz - c['z']) for (px, pz) in A['pts_take'])
            if d <= rr and (best is None or J - dy > best[1]): best = (A['name'], round(J - dy, 2), round(d, 1))
            J = J2
        if best: out[c['id']] = best
    return out

print('n   J      generous: carrots in reach (from where, height margin)              stingy (intended route)')
bad = []
for n in range(12):
    J = W['J'][n]
    hg, _ = closure(J, 'gen'); cg = carrots_from(hg, J, 'gen')
    hs, es = closure(J, 'sting'); cs = carrots_from(hs, J, 'sting')
    extra = sorted(k for k in cg if k > n)
    if extra: bad.append((n, extra, {k: cg[k] for k in extra}))
    print(f"{n:<3} {J:5.2f}  gen top {max(r['y'] for r in REG if r['name'] in hg):6.1f}  carrots {sorted(cg)}  | sting top {max(r['y'] for r in REG if r['name'] in hs):6.1f} carrots {sorted(cs)}  next {n}: {cs.get(n)}")
print('SEQUENCE BREAKS (a carrot reachable before its turn):', bad if bad else 'none')
# show the intended route's tightest hops for the later stages
for n in (6, 7, 8, 9, 10, 11):
    hs, es = closure(W['J'][n], 'sting')
    tight = sorted(((v[3], k, v) for k, v in es.items()), key=lambda q: q[0])[:4]
    print(f'n={n} tightest stingy hops (height margin m, target, from/dist/reach):', [(m, k.split('#')[0], v[0].split('#')[0], v[1], v[2]) for m, k, v in tight])
