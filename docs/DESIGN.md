# Big Hop — design doc

Living document. Update it in the same commit as any change it describes. Status words used below:
**Decided** (Stephen has agreed), **Proposed** (Claude's suggestion, not yet agreed), **Open** (needs a decision).
"Measured" means a number came from the test bots or the game itself, with the prototype named.

Working title: **Big Hop**. Roadmap board: https://claude.ai/artifact/RCc3cMXsjwSJArmuSHdx7b

## Pitch

A bunny that can jump higher than a house, in a bunny-scale world built from giant everyday things.
Three levels, each about ten minutes, each with an enemy whose attacks you learn to dodge. Third person,
on a phone, in the browser, nothing to install.

## Pillars

1. **Height is something you spend.** A floaty triple jump that reaches well over ten metres. The question
   the game keeps asking is how much altitude to spend here. (From Jumping Flash.)
2. **The camera helps you land.** On the second and third jump the camera tips down so the bunny's shadow
   becomes the aiming mark. (From Jumping Flash, adapted to third person.)
3. **Dodging is the main skill.** Every attack warns you with a shape on the ground before it can hurt you.
4. **Whimsy at bunny scale.** Absurd size, bright colour, cheerful music; attacks can land on the beat.
5. **Phone first.** Touch controls designed first, desktop second. Opens from a link.

## Scope — Decided

- **Three levels**: bunny vs ninja bunny, bunny vs frog, bunny vs giant grasshopper.
- **About 10 minutes per level** on a first playthrough. This is a size target, not a countdown timer
  (whether to add a timer is Open).
- Size reference (measured, Bunny vs Bunny v0.3): its world is about 100 m across and 180 m tall, and bots
  finish it in 1:52 (strong), 2:51 (average) and 4:32 (weak) with ninjas on. First-time humans are slower,
  so a 10-minute level is roughly that size with more to find in it.

## The player

Numbers are as built in the Phase 0 game (`game/`) unless marked; most are on its tuning panel.

| Thing | Value | Status |
|---|---|---|
| Triple jump | 4 + 4 + 5 m; measured apexes 4.00 / 8.00 / 13.00 m (Island 1 was 3.94 / 7.88 / 12.82 before a fix to how height is stepped) | Proposed (fixed vs growing is Open) |
| Jump timing | each press sets a fresh upward speed, so pressing at the top of each hop gets full height | Proposed |
| Gravity / falling | 24 m/s², falls 1.2× faster than rises, top fall speed 28 m/s | Proposed |
| Run speed | 6.2 m/s | Proposed |
| Forgiveness | 0.10 s coyote time (jump just after leaving a ledge), 0.12 s jump buffer | Proposed |
| Walking off a ledge | the ground jump is spent; two air jumps remain | Proposed |
| Dodge (v0.3 values) | 19 m/s for 0.19 s (measured 3.5–3.6 m), 0.16 s untouchable, 0.9 s cooldown. Goes where the stick points; with no stick it slips out of the most urgent warning, else steps back. One air dodge per airtime, which stops the rise and hangs. A ground dodge stops at a ledge | Decided to bring back; values Proposed |
| Hearts | 3; a carrot heals 1 | Proposed |
| Falling off the world | lose a heart, respawn at the last safe spot | Proposed |
| Stomp | landing on an enemy defeats it and refills two air jumps | Proposed |
| Touching an enemy | pushes you aside, no damage: only warned attacks hurt | Proposed (Phase 0) |
| Getting hit | lose a heart, knocked back and stunned 0.4 s, then 1.4 s untouchable; a short freeze-frame so the hit lands | Proposed |

Dodge evidence (measured, v0.3 bots): with the dodge, an average player's hits per run fell from 4.8 to 1.7,
and a weak player's from 17.2 to 10.1. Cooldowns anywhere from 0.6 to 1.5 s made little difference.

**Open:** do carrots also make the jump permanently bigger (the original concept, used through v0.3, about
×1.24 per carrot), or does the triple jump stay fixed and carrots only heal? Growth adds progression but
breaks level gating; a fixed jump lets every level be built around one known reach.

## Camera — Decided: third person

- Third person for the whole game, because heavy dodging needs to see what is beside and behind the bunny.
  The first-person build (Big Hop Island 1) stays as the reference for the jump and the look-down tilt.
- **Built in Phase 0** (all values on the tuning panel; Proposed until playtested):
  - an orbit camera 7 m behind and above the bunny (25% further in portrait), resting 17° down; drag on the
    right of the screen (or the mouse, or Q/E) to turn it;
  - after 1.2 s untouched it swings in behind you, but only while you run away from it or diagonally across
    it: never when you run toward it or sideways, so circling an enemy doesn't bend your path (measured: a
    1.8 s sideways run left the camera's direction unchanged);
  - the look-down: jump 2 tips it to −48°, jump 3 to −64°, long falls to −40°, pulling back 30% so the
    shadow and the landing ring are in view (measured at the top of each hop: −44.8° and −63.5°); off, full
    or gentle in the pause menu;
  - anything between the camera and the bunny turns see-through.
- **Not yet:** v0.3's goal framing (measured there: carrot 4 in clear view for 91% of its final approach in
  portrait, up from 8%); lock-on to an attacker; pulling the camera in front of walls (it can end up inside a
  big object, which then disappears from view rather than blocking it).

## Enemies and the dodge language — Proposed, built in Phase 0

Each enemy teaches one dodge, and the shape on the ground says which. One colour means one thing everywhere:
red-orange is "this spot is about to be hit"; the shape fills in as the strike nears, its edge blinks in the
last third, and it flashes white at the strike.

| Level | Enemy | Attack | Ground warning (as built) | Dodge |
|---|---|---|---|---|
| 1 | Ninja bunny | close roundhouse kick | an **arc** 2.6 m long, 200° wide, in front of it | step out, hop over (it hits low), or dodge |
| 2 | Frog | tongue shot | a **line** 1 m wide and up to 13 m long toward where you stood | step off the line, jump, or dodge |
| 3 | Giant grasshopper | leaps 22 m up, drops on you | a 2.6 m **circle** that chases you at 3 m/s, then locks 0.45 s before landing; the landing sends a **ring** out to 10 m | leave the circle, then jump the ring |

Fairness rules (built; values Proposed):
- **Attack tokens:** at most 2 enemies attacking at once (DOOM 2016 rations attacks this way; see
  RESEARCH.md). Measured over 90 s among the enemies: never more than the limit, at limits 1, 2 and 3.
- **No hit without a warning:** warnings last at least 0.6 s. Bumping into an enemy never hurts.
- **On the beat:** with beat sync on (default), each strike waits for the next beat of the music (124 beats a
  minute), so a warning lasts 0.6–1.08 s for a kick, 0.75–1.23 s for a tongue, 1.5–1.98 s for a drop. Measured:
  every strike in the tests landed on a beat, within one physics step (8 ms).

What the bots found (measured in Phase 0; the bot's reaction times are guesses, so read these as comparisons):
- Wandering the ground among this island's eight enemies draws about **22 attacks a minute**. A bot that never
  reacts takes about 5 hits a minute (three hearts last under a minute); one that reacts like an average
  player (0.4 s plus noise, misses 8% of warnings) about 1.1; a weak player about 2.
- A purely reactive player can't jump the grasshopper's ring when standing near the landing: it arrives
  within about 0.15 s. You have to see it coming and jump as it lands, on the beat.
- Jumping just before the grasshopper lands clears both the drop and the ring, and you come down on its back
  and defeat it. Emergent; keep it as the intended counter, or change it? **Open.**
- The fastest route over the platforms meets about one attack per run (bots finish in 33–34 s with or without
  enemies): the enemies sit beside the route, not on it. Real levels need enemies where the player must go.

Twists still to try: a frog tongue that misses could stick for a moment as a bridge or a pull.

## Levels

| Level | World | Status |
|---|---|---|
| 1 · Bunny vs ninja bunny | Island 1's playground plus v0.3's climb: dojo, cliffs, redwood branches, tangled balloon, cloud bank, golden carrot | Proposed |
| 2 · Bunny vs frog | idea: a giant pond with lily pads, cattails, things sunk in the water | Open |
| 3 · Bunny vs giant grasshopper | idea: a meadow of giant grass stalks with dandelion-seed glides | Open |

**Open:** how a level ends (N carrots open an exit as in Island 1, a boss, or both); a boss per level.

## Whimsy without crossing lines — Decided

We borrow **mechanics and general ideas**: very high multi-jumps, a camera that tips down, absurd scale, a
cheerful tone, music-driven timing, dodge rolls. We do **not** use any other game's characters, names, art,
music, lyrics, level layouts, or a close copy of its look. Concretely, none of: Robbit, the MuuMuu,
Baron Aloha (Jumping Flash); the King of All Cosmos, the Prince, the katamari ball's look or soundtrack
(Katamari Damacy); PaRappa, his teachers, the raps or the paper-flat character style (PaRappa the Rapper).

## Controls — Proposed

- **Touch:** left thumb, a floating stick that moves relative to the camera; right thumb, drag to orbit the
  camera, a large jump button and a dodge button beside it. Dodge goes the way the stick points.
- **Desktop:** WASD or arrows to move, mouse drag or Q/E to turn the camera, Space to jump, Shift to dodge,
  P to pause, ` for the tuning panel.
- Built in Phase 0 as described; the dodge button sits left of the jump button and darkens while it recharges.
- **Open:** landscape only, or portrait too. Third person copes with portrait far better than first person did
  (first person in portrait saw only 51° across, against about 97° in landscape).

## Art and sound

- Toon-shaded models built in code, ink outlines, bright sky. Every model and texture so far is made by code.
- Sound is synthesized live with the Web Audio API; no audio files yet.
- **Open:** keep everything code-made, or add free CC0 packs (such as Kenney or Quaternius) where animation
  needs them.

## Technology — Decided: the web, three.js

- three.js 0.187.0 loaded as an ES module from jsDelivr. WebGL 2 now; WebGPU later (iOS 26 has it, but at
  least one engine maker hit a bug serious enough to turn it off on iOS).
- Physics runs in fixed steps of 1/120 s, so tests are repeatable.
- Each prototype exposes a debug object (`window.__bh` or `window.__bvb`) so bots can drive it; keep this.
- **Phase 0 (built):** the game is ES modules with no build step, in `game/` (one file per part: player,
  camera, enemies, warnings, world, sound, HUD, tuning panel). It must be served over http to run; opening the
  file directly doesn't work for modules.
- **Tuning panel** (pause menu, or the ` key): every number above as a slider, saved on the device; test
  switches (collision shapes, can't be hurt, enemies off, slow motion, beat sync, frame-rate readout, look-down
  mode); teleports; copy the changed numbers as text, or paste numbers in.
- **Deferred:** collision against arbitrary meshes (three-mesh-bvh or Rapier) stays hand-written discs and
  boxes for now (DECISIONS.md, 2026-12-08); a free camera and placing objects in the dev mode.
- **Proposed performance budget** (to check on Stephen's phone): under about 250 draw calls and 300k triangles
  in view, a steady frame rate on a mid-range phone. **Measured over budget:** the Phase 0 start view draws 265
  objects in portrait and 424 in landscape (Big Hop Island 1: 168 and 248), 121k and 173k triangles. Most of
  the extra is the bunny models (each body part is two draws: the part and its ink outline). The fix if it
  stutters: merge each model's parts into a few meshes.

## Process

- The repo is the source of truth. A new session reads this file, DECISIONS.md and the top of CHANGELOG.md first.
- Stephen playtests on his phone; Claude turns his notes into changes and, where possible, into bot tests so
  they stay fixed.
- Bots measure what can be measured (reachability, difficulty floors, fall rates, camera framing). They don't
  measure feel, fun, sound or real-phone performance: those come from Stephen.
- Playtest builds are published as private claude.ai artifacts; their links go in CHANGELOG.md.

### Level 1 is done when (Proposed go/no-go)

1. A first-time player finishes it in about ten minutes.
2. Bots finish it in every skill tier with no stuck states.
3. It runs smoothly on Stephen's phone.
4. Stephen wants to show it to someone.

## Risks

1. **Content volume:** three ten-minute levels is a lot of world to build and tune.
2. **Phone performance** in bigger worlds; Phase 0 is already over the draw-call budget (see Technology).
3. **Character animation** quality from code-built models.
4. **Continuity** across sessions, which this repo exists to handle.

## Open questions (also on the roadmap board)

- Triple jump fixed, or growing with carrots?
- Art: code-built, CC0 packs, or both?
- Phones: landscape only, or portrait too?
- How a level ends; a boss per level?
- A countdown timer, or only the 10-minute size target?
