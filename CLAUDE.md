# Working notes for Claude

This is Stephen's game project, co-developed with Claude. Part of the point is practicing AI codevelopment,
so keep the work legible: small steps, measured claims, a clear record.

## Start of every session

1. Read `docs/DESIGN.md`, `docs/DECISIONS.md` and the top of `docs/CHANGELOG.md`.
2. Check the roadmap board if the task touches the plan: https://claude.ai/artifact/RCc3cMXsjwSJArmuSHdx7b
3. Don't re-decide what DECISIONS.md settles. If new evidence argues against a decision, say so and why.

## Rules of the project

- Third-person camera; three levels (ninja bunny, frog, giant grasshopper); about 10 minutes each; phone first;
  plays in the browser with nothing to install; three.js.
- Borrow mechanics, never expression: no other game's characters, names, art, music, lyrics or close copies of
  its look (DESIGN.md lists the specific lines).
- Keep the debug hooks (`window.__bh` or similar, `G.manual`, `sim(dt)`, `input.bot`) in every build: the bots
  depend on them.
- Physics in fixed 1/120 s steps.

## Running things

- Play the game: `cd game && python3 -m http.server`, open http://localhost:8000. It is ES modules: opening
  `index.html` directly does not work. Each file starts with a comment saying what it is for; `main.js` is the
  entry point and holds the loop and the debug hooks (`window.__bh`).
- Play a prototype: serve its folder (`python3 -m http.server` inside `prototypes/<name>/`) and open
  `index.html`. Opening the file directly also works in most browsers.
- Tests: `npm install` once in the repo root (pins three.js 0.187.0 for offline runs), then
  `pip install playwright` and, if there is no system Chrome, `python3 -m playwright install chromium`.
  Run scripts from their folder: `cd tools/game && python3 mech.py`. See `tools/README.md`.
- Publish the game as a multi-file artifact (index.html, css/, js/) and add the link to CHANGELOG.md. Republish
  the same artifact for small fixes; start a new one for a new phase.
- Publish playtest builds as private claude.ai artifacts and add their links to CHANGELOG.md.

## Definition of done for a change

- Tests that cover the area pass, with no console errors.
- Screenshots in portrait and landscape look right.
- DESIGN.md, DECISIONS.md and CHANGELOG.md are updated in the same commit.

## Working with Stephen

- He playtests on his phone; his notes outrank bot results on feel, fun and sound. Turn his notes into bot
  tests where possible so fixes stay fixed.
- Explain implementation as to an interested non-programmer.
- Label claims as established (name the primary source or your own test), contested, or speculation, and give
  a percentage with its basis on forecasts.
- Check prior art before building one of his ideas, and say who did it first.
- Ask only questions that matter; end a report on the deciding question.
