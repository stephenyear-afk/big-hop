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

Numbers are from Big Hop Island 1 unless marked.

| Thing | Value | Status |
|---|---|---|
| Triple jump | 4 + 4 + 5 m; measured apexes 3.94 / 7.88 / 12.82 m | Proposed (fixed vs growing is Open) |
| Jump timing | each press sets a fresh upward speed, so pressing at the top of each hop gets full height | Proposed |
| Gravity / falling | 24 m/s², falls 1.2× faster than rises, top fall speed 28 m/s | Proposed |
| Run speed | 6.2 m/s | Proposed |
| Forgiveness | 0.10 s coyote time (jump just after leaving a ledge), 0.12 s jump buffer | Proposed |
| Walking off a ledge | the ground jump is spent; two air jumps remain | Proposed |
| Dodge (v0.3) | 19 m/s for 0.19 s, 0.16 s of invulnerability, 0.9 s cooldown | Decided to bring back; values Proposed |
| Hearts | 3; a carrot heals 1 | Proposed |
| Falling off the world | lose a heart, respawn at the last safe spot | Proposed |
| Stomp | landing on an enemy defeats it and refills two air jumps | Proposed |

Dodge evidence (measured, v0.3 bots): with the dodge, an average player's hits per run fell from 4.8 to 1.7,
and a weak player's from 17.2 to 10.1. Cooldowns anywhere from 0.6 to 1.5 s made little difference.

**Open:** do carrots also make the jump permanently bigger (the original concept, used through v0.3, about
×1.24 per carrot), or does the triple jump stay fixed and carrots only heal? Growth adds progression but
breaks level gating; a fixed jump lets every level be built around one known reach.

## Camera — Decided: third person

- Third person for the whole game, because heavy dodging needs to see what is beside and behind the bunny.
  The first-person build (Big Hop Island 1) stays as the reference for the jump and the look-down tilt.
- **Proposed** behaviour:
  - an orbit camera the player rotates by dragging on the right half of the screen;
  - auto-framing that keeps the next goal in view (exists in v0.3; measured there: carrot 4 went from 8% to
    91% of its final approach in clear view in portrait, 0% to 85% in landscape);
  - the look-down tilt on jumps 2 and 3 (first-person values: −45°, −62°, −35° on long falls), done in third
    person by rising and pitching down over the bunny;
  - optional lock-on to the nearest attacker during fights.
- v0.3's camera kept a fixed angle. That works for an arena but not an open world, so it needs rework.

## Enemies and the dodge language — Proposed

Each enemy teaches one dodge, and the shape on the ground says which:

| Level | Enemy | Attack | Ground warning | Dodge |
|---|---|---|---|---|
| 1 | Ninja bunny | close roundhouse kick | an **arc** sweeping the ground after a wind-up | sidestep or hop over |
| 2 | Frog | tongue shot | a glistening **line** along the tongue's path | get off the line |
| 3 | Giant grasshopper | leaps out of sight, drops on you | a growing **circle** (its shadow), then shockwave rings | leave the circle, jump the rings |

Rules for fairness (Proposed):
- **Attack tokens:** at most one or two enemies may attack at once (DOOM 2016 rations attacks this way; see
  RESEARCH.md).
- **No hit without a warning:** every attack shows its ground shape before it can hurt. The minimum warning
  time is a tuning number for playtests (start around 0.6 s).
- **On the beat (idea):** attacks land on the music's beat, so the soundtrack itself is a warning.
- Twists: a frog tongue that misses could stick for a moment as a bridge or a pull; the grasshopper's
  shockwave rings turn the triple jump into a dodge.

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
- **Desktop:** WASD to move, mouse to look, Space to jump, Shift to dodge, P to pause.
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
- **Proposed for Phase 0:**
  - split the single HTML file into ES modules with no build step;
  - collision against arbitrary meshes (three-mesh-bvh or Rapier) instead of hand-written discs and boxes;
  - an in-game dev mode: free camera, teleport, collision view, place and export objects.
- **Proposed performance budget** (to check on Stephen's phone): under about 250 draw calls and 300k triangles
  in view, a steady frame rate on a mid-range phone.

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
2. **Phone performance** in bigger worlds.
3. **Character animation** quality from code-built models.
4. **Continuity** across sessions, which this repo exists to handle.

## Open questions (also on the roadmap board)

- Triple jump fixed, or growing with carrots?
- Art: code-built, CC0 packs, or both?
- Phones: landscape only, or portrait too?
- How a level ends; a boss per level?
- A countdown timer, or only the 10-minute size target?
