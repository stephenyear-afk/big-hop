# Big Hop

A phone-first 3D platformer about a bunny that jumps higher than a house. Third person, three levels of about
ten minutes each (bunny vs ninja bunny, bunny vs frog, bunny vs giant grasshopper), built around a floaty triple
jump, a camera that tips down to show where you'll land, and attacks you dodge by reading shapes on the ground.
It runs in a phone's browser with nothing to install.

Co-developed by Stephen and Claude. Working title.

## Status

Pre-production. Two playable prototypes; Phase 0 (foundation) is next.
Roadmap board (private to Stephen's claude.ai account): https://claude.ai/artifact/RCc3cMXsjwSJArmuSHdx7b

## What's here

| Path | What it is |
|---|---|
| `docs/DESIGN.md` | the living design doc: pillars, numbers, levels, open questions |
| `docs/DECISIONS.md` | what has been decided, why, and what else was considered |
| `docs/CHANGELOG.md` | history, with links to each playtest build |
| `docs/RESEARCH.md` | prior art, legal background, tech notes, with sources |
| `prototypes/bunny-vs-bunny-v0.3/` | third-person prototype: ninja bunnies, dodge, cliffs, redwoods, balloon and cloud climb |
| `prototypes/big-hop-island-1/` | first-person prototype in the style of Jumping Flash: triple jump, look-down camera |
| `tools/` | headless test harness and bots (see `tools/README.md`) |
| `CLAUDE.md` | working notes for Claude sessions on this project |

## Play a prototype

Each prototype is one self-contained HTML file. Open `prototypes/<name>/index.html` in a browser, or serve the
folder (`python3 -m http.server`) and open it from there. It needs an internet connection to load three.js.

## Credits and lines

Inspired by the mechanics of Jumping Flash (Exact and Ultra, 1995) and the spirit of Katamari Damacy and
PaRappa the Rapper. No characters, names, art, music or other expression from those games are used.
Much of the code is written with Claude (Anthropic).
