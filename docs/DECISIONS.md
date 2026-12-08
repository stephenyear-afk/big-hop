# Decision log

Newest first. Each entry: what was decided, why, what else was considered, and who decided.
Dates are US Central time.

## 2026-12-08 — Phase 0 build choices (Claude; for Stephen's playtest to confirm or overturn)
- **Only warned attacks hurt.** Bumping into an enemy pushes you aside without damage, so "no hit without a
  warning" holds everywhere. Considered: contact damage as in v0.3 (it hit people who never saw a warning).
- **Hand-written collision stays for now.** Discs and boxes, as in the prototypes; collision against arbitrary
  meshes (three-mesh-bvh or Rapier) waits until a level needs shapes that discs and boxes can't describe. Why:
  the test island is all simple shapes, and the bots and tests are built on the current floor and wall checks.
  Considered: doing it in Phase 0 (more work, no visible gain on this island).
- **The camera swings behind you only when you run away from it.** It never chases a sideways run, so
  circling an enemy doesn't bend your path. Considered: Mario-64-style follow in every direction.
- **Beat sync on by default.** Strikes wait for the next beat, which makes warnings up to one beat (0.48 s)
  longer than the minimum. It can be switched off on the tuning panel.
- **The tuning panel pauses the game on a touchscreen** (it would cover the buttons) and stays live with a
  keyboard.

## 2026-12-07 — The repo is the source of truth (Stephen)
Code, design doc, decisions and changelog live in this GitHub repo. Chat history has already had to be
summarized to fit, so a new session starts from these files, not from memory. Playtest builds stay as
private claude.ai artifacts, linked from CHANGELOG.md.

## 2026-12-07 — About 10 minutes per level (Stephen)
Target length of a first playthrough of each level. A size target, not a countdown timer (a timer is still
open). Jumping Flash gave each level ten minutes; v0.3's world takes bots 2–4.5 minutes, so a level is roughly
that size with more in it. Considered: 20–30 minutes (a much bigger game).

## 2026-12-07 — Third-person camera for the whole game (Stephen)
Heavy dodging needs to see what is beside and behind the bunny; first person hides it. Read as third person
throughout, not a camera switch during fights (a mid-fight switch would cost the player their sense of
direction). The first-person Big Hop Island 1 stays as the reference for the jump and the look-down tilt.
Considered: first person (Jumping Flash's identity), a hybrid switch.

## 2026-12-07 — Three levels: ninja bunny, frog, giant grasshopper (Stephen)
Bunny vs ninja bunny (kicks), bunny vs frog (tongue attacks), bunny vs giant grasshopper (vertical drop
attack). Relatively open worlds, a big focus on verticality, dodging and whimsy, in the spirit of Katamari
Damacy, Jumping Flash and PaRappa the Rapper without crossing any lines.

## 2026-12-07 — Stay on the web with three.js (Stephen, on Claude's recommendation)
Players install nothing and open it from a link, and Claude can run the game headlessly with bots, which has
caught real problems (the dojo ambush, sky falls caught by the redwoods). Considered: Godot (a real editor and
app-store builds later, but its web builds are limited to WebGL 2, run slower on phones, and are hard for
Claude to test); Unity or Unreal (installs, heavy in phone browsers).

## 2026-12-06 — Borrow mechanics, never expression (Stephen and Claude)
Jumping Flash became the design reference. Mechanics and general ideas are free to borrow; other games'
characters, names, art, music, lyrics and close copies of their look are not, commercial or not.

## 2026-12-05 — Dodge replaces the stomp button (Stephen)
v0.3 replaced v0.2's instant stomp with a horizontal dodge on a short cooldown. Bot tests later showed the
dodge cutting hits per run by roughly two thirds for an average player.

## 2026-12-05 — Carrots make the jump permanently higher, kept between K.O.s (Stephen)
The original concept, used through v0.3. Status for the full game: open (see DESIGN.md).

## 2026-12-05 — Phone-first browser game in three.js (Stephen and Claude)
A single HTML file, no installs, touch controls first.
