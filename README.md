# Big Hop

A phone-first 3D platformer about a bunny that jumps higher than a house. Third person, three levels of about
ten minutes each (bunny vs ninja bunny, bunny vs frog, bunny vs giant grasshopper), built around a floaty triple
jump, a camera that tips down to show where you'll land, and attacks you dodge by reading shapes on the ground.
It runs in a phone's browser with nothing to install.

Co-developed by Stephen and Claude. Working title.

## Status

Phase 0 (foundation) is built: the game in `game/`, on a test island with the camera, dodge and all three
kinds of attack. Two earlier prototypes stay for reference.
Roadmap board (private to Stephen's claude.ai account): https://claude.ai/artifact/RCc3cMXsjwSJArmuSHdx7b

## What's here

| Path | What it is |
|---|---|
| `docs/DESIGN.md` | the living design doc: pillars, numbers, levels, open questions |
| `docs/DECISIONS.md` | what has been decided, why, and what else was considered |
| `docs/CHANGELOG.md` | history, with links to each playtest build |
| `docs/RESEARCH.md` | prior art, legal background, tech notes, with sources |
| `game/` | the game: ES modules, no build step (see "Play" below) |
| `prototypes/bunny-vs-bunny-v0.3/` | third-person prototype: ninja bunnies, dodge, cliffs, redwoods, balloon and cloud climb |
| `prototypes/big-hop-island-1/` | first-person prototype in the style of Jumping Flash: triple jump, look-down camera |
| `tools/` | headless test harness and bots (see `tools/README.md`) |
| `CLAUDE.md` | working notes for Claude sessions on this project |

## Play

- **The game:** serve the folder and open it: `cd game && python3 -m http.server`, then visit
  http://localhost:8000. It is made of several files (ES modules), which browsers won't load from a file
  opened directly. The latest playtest build is linked at the top of `docs/CHANGELOG.md`.
- **A prototype:** each is one self-contained HTML file. Open `prototypes/<name>/index.html` in a browser, or
  serve its folder the same way.

Both need an internet connection to load three.js.

## Credits and lines

Inspired by the mechanics of Jumping Flash (Exact and Ultra, 1995) and the spirit of Katamari Damacy and
PaRappa the Rapper. No characters, names, art, music or other expression from those games are used.
Much of the code is written with Claude (Anthropic).
