# AGENTS.md — 05-open-pacman

## What this is

Vanilla JS Pac-Man. Runs in browser, no build tools, no npm, no tests.

## Entrypoints

- `open-pacman/src/index.html` — loads scripts in order: `maze.js` → `game.js` → `render.js` → `main.js`. This order is required (globals from previous file referenced by next).
- `main.js` — game loop, keyboard, overlay screens.

## Architecture

| file | role |
|---|---|
| `js/maze.js` | maze data constants (`MAZE`, `TUNNEL_ROW`, `PACMAN_START`, `GHOST_STARTS`) |
| `js/game.js` | state, rules, `createGame()`, `update()` — exports via `window.*` |
| `js/render.js` | canvas drawing via `draw(ctx, game, frame)` |
| `js/main.js` | loop, keyboard, overlay, wires everything together |

All modules share state through `window` globals (no import/export).

## Development approach

Spec-Driven Development. Two OpenCode skills are locked from `Klerith/fernando-skills`:
- `spec` — write feature specs
- `spec-impl` — implement from specs

Convention: write spec first, then implement.

## Language

Code & docs are in Spanish.

## Running

Open `open-pacman/src/index.html` in any browser. No server needed.

## Code conventions

- JS: spaces inside parens `( arg )`, semicolons.
- `game.state`: `'start'`, `'playing'`, `'won'`, `'lost'`.
- Grid values: `0` empty, `1` wall, `2` dot, `3` ghost-house door.
- Speed in cells/frame (`PACMAN_SPEED = 0.125`).
