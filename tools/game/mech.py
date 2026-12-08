"""Mechanics checks for the Phase 0 game: jumps, look-down tilt, dodge, each attack (ignored, dodged, jumped),
strikes on the beat, attack tokens, stomp, contact, falling into the void, and winning."""
import sys, json, os
sys.path.insert(0, '..')
from harness import game_page

HERE = os.path.dirname(os.path.abspath(__file__))
LIB = open(os.path.join(HERE, 'lib.js')).read()
results = []


def check(name, ok, info):
    results.append(ok)
    print(('PASS ' if ok else 'FAIL ') + name + '  ' + json.dumps(info, default=str))


with game_page(viewport=(844, 390)) as (page, ctx):
    page.evaluate(LIB)
    E = lambda js: page.evaluate('() => { const {B} = T, P = B.P, G = B.G, CFG = B.CFG; ' + js + ' }')

    # ---------- jumps ----------
    r = E("""T.fresh(); T.only(); T.put(0, 0, 24);
      const peaks = [];
      for (let k = 0; k < 3; k++) { T.press('jump'); T.until(() => P.vel.y <= 0, 3); peaks.push(+P.pos.y.toFixed(3)); }
      const jumps = P.jumps, vy0 = P.vel.y; T.press('jump'); const vy1 = P.vel.y;
      return {peaks, jumps, fourthDidNothing: vy1 <= vy0 && P.jumps === 3};""")
    check('triple jump reaches 4, 8, 13 m; a fourth press does nothing',
          abs(r['peaks'][0] - 4) < 0.08 and abs(r['peaks'][1] - 8) < 0.12 and abs(r['peaks'][2] - 13) < 0.15 and r['fourthDidNothing'], r)

    # ---------- the look-down tilt ----------
    r = E("""T.fresh(); T.only(); T.put(0, 0, 24); T.step(60, true);
      const pitch = () => { const d = B.camera.getWorldDirection(new B.camera.position.constructor()); return +(Math.asin(d.y) * 180 / Math.PI).toFixed(1); };
      const out = {rest: pitch()};
      T.press('jump'); T.until(() => P.vel.y <= 0, 3, true); out.jump1 = pitch();
      T.press('jump'); T.until(() => P.vel.y <= 0, 3, true); out.jump2 = pitch();
      T.press('jump'); T.until(() => P.vel.y <= 0, 3, true); out.jump3 = pitch();
      T.until(() => P.grounded, 5, true); T.step(120, true); out.landed = pitch();
      return out;""")
    check('camera rests at -17°, stays level on jump 1, tips to about -48° on jump 2 and -64° on jump 3, then returns',
          abs(r['rest'] + 17) < 2 and abs(r['jump1'] - r['rest']) < 6 and abs(r['jump2'] + 48) < 5 and abs(r['jump3'] + 64) < 4 and abs(r['landed'] + 17) < 3, r)

    # ---------- the dodge ----------
    r = E("""T.fresh(); T.only(); T.put(0, 0, 20);
      const x0 = P.pos.x; T.press('dodge', {wx: 1, wz: 0});
      const ifr = +P.iframeT.toFixed(3); T.until(() => P.dodgeT <= 0, 1); const dist = +(P.pos.x - x0).toFixed(2);
      T.press('dodge', {wx: 1, wz: 0}); const second = P.dodgeT > 0;            // during the cooldown: nothing
      T.move(0, 0); T.step(120); T.press('dodge', {wx: -1, wz: 0}); const after = P.dodgeT > 0;
      T.until(() => P.dodgeT <= 0, 1); T.step(60);
      // in the air: one dodge, which hangs; a second does nothing
      // jump, dodge at the top (it hangs), then jumps 2 and 3 keep you up past the cooldown: a second air dodge must do nothing
      T.press('jump'); T.until(() => P.vel.y <= 0, 2); T.press('dodge', {wx: 0, wz: -1}); let hang = true;
      while (P.dodgeT > 0) { if (P.vel.y < -1e-6) hang = false; T.step(1); }
      T.press('jump'); T.until(() => P.vel.y <= 0, 2); T.press('jump');
      T.until(() => P.dodgeCD <= 0, 2); const stillUp = !P.grounded; T.press('dodge', {wx: 0, wz: 1}); const air2 = P.dodgeT > 0 || !stillUp;
      T.until(() => P.grounded, 3);
      // a ground dodge stops at a ledge: on top of the lookout, dodge toward the edge
      T.put(-15, 11.6, -3); T.until(() => P.grounded, 1); T.step(120);
      T.press('dodge', {wx: 1, wz: 0}); T.step(40); const ledge = {grounded: P.grounded, y: +P.pos.y.toFixed(2), x: +P.pos.x.toFixed(2)};
      return {dist, iframes: ifr, secondDuringCooldown: second, afterCooldown: after, airHangs: hang, secondAirDodge: air2, ledge};""")
    check('dodge moves about 3.6 m with 0.16 s untouchable, waits out its cooldown, one hanging air dodge, stops at ledges',
          abs(r['dist'] - 3.6) < 0.25 and abs(r['iframes'] - 0.16) < 0.01 and not r['secondDuringCooldown'] and r['afterCooldown']
          and r['airHangs'] and not r['secondAirDodge'] and r['ledge']['grounded'] and abs(r['ledge']['y'] - 11.5) < 0.01, r)

    # ---------- the three attacks: ignored, dodged, jumped over ----------
    CASE = """(kind, idx, place, mode) => {
      const B = T.B, P = B.P, G = B.G; T.fresh(); const e = T.kind(kind)[idx]; T.only(e); place(e);
      const start = {ninja: 'windup', frog: 'aim', hopper: 'crouch'}[kind];
      const tw = T.until(() => e.state === start, 6);
      if (tw < 0) return {err: 'no attack started', state: e.state};
      const hitAt = e.hitAt, warn = +(hitAt - G.simT).toFixed(3), h0 = G.hits, d0 = G.dodged, strike = {ninja: 'kick', frog: 'lash', hopper: 'dazed'}[kind];
      if (mode === 'dodge') T.press('dodge', {wx: 0, wz: 0});
      if (mode === 'late-dodge') { T.until(() => G.simT >= hitAt - 0.06, 5); T.press('dodge', {wx: 0, wz: 0}); }
      if (mode === 'jump') { T.until(() => G.simT >= hitAt - (kind === 'frog' ? 0.2 : 0.15), 5); T.press('jump'); }
      if (mode === 'sidestep') { const a = e.aim; T.move(Math.cos(a), -Math.sin(a)); }
      if (mode === 'drop-dodge' || mode === 'drop-dodge-jump') { T.until(() => G.simT >= hitAt - 0.4, 5); T.press('dodge', {wx: 0, wz: 0}); }
      if (mode === 'drop-dodge-jump') { T.until(() => G.simT >= hitAt - 0.02, 5); T.press('jump'); }
      T.until(() => e.state === strike, 5); const late = +(G.simT - hitAt).toFixed(4);
      T.move(0, 0);
      T.until(() => e.state === 'rest' || e.state === 'idle' || e.state === 'wander' || e.state === 'chase' || !e.alive, 6);
      return {hits: G.hits - h0, dodged: G.dodged - d0, beats: +(hitAt / B.spb()).toFixed(5), late, warn};
    }"""
    page.evaluate('() => { window.CASE = ' + CASE + '; }')
    places = {
        'ninja': "e => T.near(e, 1.6)",
        'frog': "e => T.near(e, 6)",
        'hopper': "e => T.put(e.home.x - 8, 0, e.home.z)",
    }
    modes = {
        'ninja': [('ignore', 1, 0), ('dodge', 0, 1), ('late-dodge', 0, 1), ('jump', 0, 1)],
        'frog': [('ignore', 1, 0), ('sidestep', 0, 1), ('dodge', 0, 1), ('jump', 0, 1)],
        'hopper': [('ignore', 1, 0), ('drop-dodge', 1, None), ('drop-dodge-jump', 0, 1)],
    }
    beats_all = []
    for kind, ms in modes.items():
        for mode, want_hits, want_dodged in ms:
            r = page.evaluate(f"() => CASE('{kind}', 0, {places[kind]}, '{mode}')")
            if 'err' in r:
                check(f'{kind} {mode}', False, r); continue
            beats_all.append(r['beats'])
            ok = r['hits'] == want_hits and (want_dodged is None or r['dodged'] == want_dodged) and 0 <= r['late'] <= 1 / 120 + 1e-6
            label = {'ignore': 'hits when ignored', 'dodge': 'misses after an early dodge', 'late-dodge': 'misses after a last-moment dodge (untouchable frames)',
                     'jump': 'misses when jumped over', 'sidestep': 'misses when you step off the line', 'drop-dodge': 'dodging the drop then standing still: the ring hits',
                     'drop-dodge-jump': 'dodging the drop then jumping the ring: no hit'}[mode]
            check(f'{kind}: {label}', ok, r)
    on_beat = all(abs(b - round(b)) < 1e-3 for b in beats_all)
    check('every strike lands on a beat of the music (beat sync on), within one physics step', on_beat, {'beats': beats_all})

    # beat sync off: strikes land at warning time, not on beats
    r = E("""CFG.beatSync = 0; const out = [];
      for (let i = 0; i < 6; i++) { T.fresh(); const e = T.kind('ninja')[0]; T.only(e); T.step(i * 7); T.near(e, 1.6); T.until(() => e.state === 'windup', 5); out.push(+(e.hitAt / B.spb()).toFixed(4)); }
      CFG.beatSync = 1; return out;""")
    check('with beat sync off, strikes no longer wait for a beat', any(abs(b - round(b)) > 1e-3 for b in r), {'beats': r})

    # ---------- attack tokens ----------
    for tokens in (1, 2, 3):
        r = E(f"""T.fresh(); CFG.tokens = {tokens}; G.invincible = true; T.put(4, 0, -2);
          let maxTok = 0, atCap = 0, maxWarn = 0, n = 0, a = 0;
          for (let s = 0; s < 120 * 90; s++) {{
            if (s % 240 === 0) a = Math.random() * Math.PI * 2;
            const dx = 4 - P.pos.x, dz = -2 - P.pos.z, far = Math.hypot(dx, dz) > 14;
            T.move(far ? dx / 14 : Math.sin(a), far ? dz / 14 : Math.cos(a));
            T.step(1);
            const held = B.ENEMIES.filter(e => e.token).length, warns = B.ENEMIES.filter(e => e.warn.g.visible).length;
            maxTok = Math.max(maxTok, held); maxWarn = Math.max(maxWarn, warns); if (held === CFG.tokens) atCap++; if (held !== B.TOK.used) n++;
          }}
          CFG.tokens = 2; G.invincible = false;
          return {{maxTok, maxWarn, secondsAtCap: +(atCap / 120).toFixed(2), countMismatch: n}};""")
        check(f'attack tokens = {tokens}: never more than {tokens} attacking at once (90 s among the enemies; the cap was reached)',
              r['maxTok'] <= tokens and r['maxWarn'] <= tokens and r['countMismatch'] == 0 and r['maxTok'] == tokens, r)

    # ---------- stomp, contact, void, win ----------
    r = E("""T.fresh(); const e = T.kind('ninja')[0]; T.only(e); T.put(e.x, e.y + 2.5, e.z);
      T.until(() => !e.alive, 2); return {alive: e.alive, stomps: G.stomps, bounce: +P.vel.y.toFixed(2), hearts: P.hearts};""")
    check('landing on a ninja defeats it and bounces you', not r['alive'] and r['stomps'] == 1 and r['bounce'] > 0 and r['hearts'] == 3, r)

    r = E("""T.fresh(); CFG.tokens = 0; const e = T.kind('ninja')[0]; T.only(e); T.near(e, 3, 0);
      let closest = 9; for (let s = 0; s < 240; s++) { const dx = e.x - P.pos.x, dz = e.z - P.pos.z, d = Math.hypot(dx, dz); closest = Math.min(closest, d); T.move(dx / (d || 1), dz / (d || 1)); T.step(1); }
      CFG.tokens = 2; return {hearts: P.hearts, hits: G.hits, closest: +closest.toFixed(2)};""")
    check('walking into an enemy only bumps you; only warned attacks hurt', r['hearts'] == 3 and r['hits'] == 0 and r['closest'] > 0.5, r)

    r = E("""T.fresh(); T.only(); T.put(0, 0.1, 37); P.safe.set(0, 0, 24);
      T.until(() => G.falls > 0, 6); T.step(30); return {falls: G.falls, hearts: P.hearts, back: +Math.hypot(P.pos.x, P.pos.z - 24).toFixed(2), grounded: P.grounded};""")
    check('falling off the island costs a heart and puts you back on safe ground', r['falls'] == 1 and r['hearts'] == 2 and r['back'] < 0.5 and r['grounded'], r)

    r = E("""T.fresh(); T.only();
      for (const c of B.CARROTS) { T.put(c.x, c.y - 0.6, c.z); T.step(30); }
      const got = P.carrots, open = G.open;
      T.put(0, 0, -24); T.move(0, -1); const t = T.until(() => G.ending === 'win', 3); T.move(0, 0);
      T.until(() => G.state === 'end', 3);
      return {got, open, win: G.ending, state: G.state, title: document.getElementById('endTitle').textContent};""")
    check('four carrots open the flower; hopping in wins', r['got'] == 4 and r['open'] and r['win'] == 'win' and r['state'] == 'end', r)

    print('console:', page.logs or 'clean')
    results.append(not page.logs)

print(f'{sum(results)}/{len(results)} passed')
print('PASS' if all(results) else 'FAIL')
