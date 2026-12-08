# Tools: test harness and bots

Headless tests that load the game or a prototype in Chrome and drive it from code. They measure what can be measured
(does every jump work, can every carrot be reached, how often do players fall, is the goal on screen) so that
playtests can focus on feel.

## Setup (once)

```sh
npm install                                  # in the repo root: three.js 0.187.0, served to the game offline
pip install playwright
python3 -m playwright install chromium       # only if there is no system Chrome (set CHROME_PATH to use one)
```

Run every script from its own folder; the folder name tells `harness.py` what to load (`tools/game/` loads
`game/`, any other folder loads `prototypes/<folder>/`):

```sh
cd tools/game
python3 mech.py
```

Screenshots land in a `shots/` folder next to the script (ignored by git).

## How the bots work, in plain terms

Each game exposes a debug object (`window.__bh` or `window.__bvb`). A test sets `G.manual = true`, which stops
the game's own clock, then advances the physics itself in steps of 1/120 s and "holds the stick" by writing
`input.bot`. Because nothing depends on the real clock, a run is repeatable and fast. The bots add human-like
mistakes on purpose: pressing jump a little early or late, misjudging distance, reacting late, so the results
say something about people and not just about a perfect player.

## game/ (the game, Phase 0 on)

Tests here load `game/` instead of a prototype. `lib.js` holds shared helpers the tests inject (`T.fresh()` for a
clean island, `T.only(enemy)` to switch the other enemies off, `T.press('jump')`, `T.until(...)`). Bots steer
with `input.bot = {wx, wz}`, a direction on the ground, so a turning camera never changes what they press.

| Script | What it checks |
|---|---|
| `smoke.py` | loads in portrait, landscape and on a desktop with no console errors; draw-call counts |
| `mech.py` | jump heights, the look-down tilt, the dodge (distance, untouchable frames, cooldown, air dodge, ledges), each attack ignored / dodged / jumped / stepped off, strikes on the beat, attack tokens at 1–3, stomp, contact, falling off, winning |
| `touch.py` | touch through real touch events in both orientations: stick relative to the camera, camera drag, jump and dodge buttons, two thumbs, the tuning panel |
| `desk.py` | keyboard and mouse, the ` key for the tuning panel |
| `full.py TIERS SEEDS MODES` | full playthroughs, e.g. `python3 full.py ace,regular,casual 10 calm,ignore,dodge` |
| `arena.py TIERS SEEDS SECONDS` | wander the ground among the enemies: attacks, hits and dodges a minute, by tier |
| `shots.py` | screenshots: title, play, each warning, the ring, the look-down view, pause and end, both orientations |
| `bot.js` | the route bot, now with reactions to warnings (reaction times are guesses, see the file) |

## big-hop-island-1/ (first-person prototype)

| Script | What it checks |
|---|---|
| `smoke.py` | loads in portrait and landscape, no console errors, title and first-frame screenshots |
| `mech.py` | jump heights, the fourth press doing nothing, walking off a ledge, the look-down tilt, stomp, side hit, falling into the void, the rim wall, carrots opening the flower, winning |
| `touch.py` | touch controls through real touch events: stick, look drag, jump button, two thumbs at once, stick mode switch |
| `desk.py` | keyboard and mouse |
| `reach.py TIERS TRIES` | tries each hop of the route many times per skill tier, e.g. `python3 reach.py ace,regular,casual 100` |
| `full.py TIERS SEEDS ENEMIES [FIGHT]` | full playthroughs, e.g. `python3 full.py regular,casual 20 1 1` (with ninjas, bot stomps them) |
| `shots.py [NAMES]`, `endshot.py` | screenshots of set-up moments and of the end screen |
| `bot_bh.js` | the route bot used by reach, full and endshot |

## bunny-vs-bunny-v0.3/ (third-person prototype)

| Script | What it checks |
|---|---|
| `smoke3.py` | loads, screenshots, lists platforms and carrots |
| `mech3.py` | mechanics checks for v0.3 |
| `touch3.py` | touch controls, including the dodge |
| `run3.py '{"skills": [...], "n": N}'` | full runs per skill tier; also defines the tiers (`SK`) the other scripts import |
| `bal3.py SPEC` | balance summary: win times, K.O.s, big falls |
| `gating.py` | which carrots can be reached with how many carrots eaten (analytic) |
| `falls3.py SPEC` | where falls from high up end, climbing from the cliffs to the golden carrot |
| `skyfalls.py SPEC` | how often a fumbled sky jump falls all the way to the ground (the "about 10%" number) |
| `exitkinds.py TIERS` | how the bunny leaves the sky |
| `camaudit.py SPEC` | how much of the last 3 s before each goal it sits in clear view on screen |
| `bot3.js` | the route-planning bot: shortest path over platforms, with human-like noise |

Scripts that take `SPEC` read a JSON object; the top of each file shows the fields.
