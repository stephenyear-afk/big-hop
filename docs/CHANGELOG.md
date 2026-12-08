# Changelog

Newest first. Dates are US Central time. Artifact links are private to Stephen's claude.ai account.

## 2026-12-08 — Phase 0: the game's foundation, on a test island
The game itself now lives in `game/` as ES modules (no build step). Playtest build:
https://claude.ai/artifact/WtokgZ74haBheKaw7Rd5JW
- Third-person orbit camera: drag to turn; swings in behind you only when you run away from it; tips down to
  −48° on jump 2, −64° on jump 3 and −40° on long falls; objects in the way turn see-through.
- Dodge with untouchable frames (v0.3's values), aimed by the stick, or out of the nearest warning with no
  stick; one hanging air dodge per jump.
- Three attacks, each with its ground warning: ninja kick (arc), frog tongue (line), giant grasshopper drop
  (a circle that chases you, then a ring). At most 2 attackers at once; strikes land on the music's beat.
  Bumping into an enemy no longer hurts.
- Tuning panel (pause menu, or the ` key): sliders for jump, dodge, camera and attacks, saved on the device;
  test switches; teleports; copy the changed numbers to send back.
- Height is now stepped exactly: jumps peak at 4.00 / 8.00 / 13.00 m (Island 1: 3.94 / 7.88 / 12.82).
- Tests (`tools/game/`): mechanics 24/24, touch 18/18 (portrait and landscape), keyboard and mouse 9/9, no
  console errors. Full runs: every bot tier wins 10/10 in 33–34 s with or without enemies (the route skirts
  them). Ground wandering: about 22 attacks a minute; about 5 hits a minute ignoring them, 1.1 for an average
  reacting bot. See DESIGN.md for what these mean.
- Known: draw calls are over the proposed budget (265 portrait, 424 landscape); the camera can end up inside a
  big object; Island 1's goal-framing camera isn't ported yet.

## 2026-12-07 — Direction set, project set up
- Decided: third person, three levels (ninja bunny, frog, giant grasshopper), about 10 minutes each, stay on
  the web with three.js. See DECISIONS.md.
- Roadmap board: https://claude.ai/artifact/RCc3cMXsjwSJArmuSHdx7b
- Repo created with both prototypes, the test harness and bots, and these docs:
  https://github.com/stephenyear-afk/big-hop
- Next: Phase 0 (foundation), see DESIGN.md.

## 2026-12-06 — Big Hop Island 1 (first-person prototype)
Prototype in `prototypes/big-hop-island-1/`. Artifact: https://claude.ai/artifact/7psdho68R4wypH8QX4WUMS
- First person in the style of Jumping Flash: triple jump of 4 + 4 + 5 m (measured 3.94 / 7.88 / 12.82 m);
  the camera tips down −45° on jump 2, −62° on jump 3, −35° on long falls.
- Island 1: four carrots (a step, an 11.5 m lookout, a cloud bridge with a pacing ninja, a 24 m tower reached
  by four floating pads) open a warp flower. Six ninja bunnies, defeated by landing on them.
- Touch: left stick walks and turns (or walks and sidesteps), drag right to look, jump button with three pips.
- Tests: all mechanics checks pass; a route bot with human-like timing and depth errors cleared every hop at
  least 97 times in 100, even at the weakest skill tier; full runs about 33–36 s for bots.

## 2026-12-05 — Bunny vs Bunny v0.3.1
Prototype in `prototypes/bunny-vs-bunny-v0.3/`. Artifact: https://claude.ai/artifact/Bae8y7CfDQNwtMy4u6AP89
- Camera that frames the next goal: carrot 4 in clear view for 91% of its final approach in portrait (was 8%),
  85% in landscape (was 0%).
- Cloud bank tuned so an average player's fumbled sky jump falls all the way to the ground about 11.5% of the
  time (Stephen's target: about 10%).

## 2026-12-05 — Bunny vs Bunny v0.3
- The stomp is gone; a horizontal dodge on a short cooldown takes its button.
- An arena ringed by cliffs; leap off the cliffs for carrots; redwood branches lead to a tangled hot-air
  balloon, then a balloon and cloud climb to the golden carrot. A fumbled jump has a small chance to miss every
  platform on the way down.

## 2026-12-05 — Bunny vs Bunny v0.2
- An instant stomp that spawns hearts; carrots kept between K.O.s.

## Earlier — Bunny vs Bunny v0.1
- The concept: a bunny that jumps very high; carrots permanently raise the jump; Level 1 "Bunny vs Bunny"
  with ninja bunnies doing telegraphed roundhouse kicks.
