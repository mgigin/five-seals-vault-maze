# SEALBREAKER: WARDEN COUNTDOWN — 18 Mazes · 5 Keys · 5 Sealed Doors · Outrun Warden Vex to the Dawn Door

A keys-and-doors maze game for [make.fun — Make the best maze game](https://make.fun/bounty/best-maze-game-20261212-1200?ref=c6yw2yzb).

![competition](https://make.fun/badge/best-maze-game-20261212-1200.svg)
![rank](https://make.fun/badge/best-maze-game-20261212-1200/mgigin/five-seals-vault-maze/rank.svg)
![reward](https://make.fun/badge/best-maze-game-20261212-1200/mgigin/five-seals-vault-maze/reward.svg)

A keys-and-doors maze game in eighteen seeded vault mazes. In every
maze, five brass keys hide in the stretches of vault before the five
sealed doors they open, and the only road out runs key, door, key,
door — all the way to the Dawn Door. Warden Vex hunts you the whole
way: he takes one step for every two of yours along his shortest
road, he cannot cross a sealed door until you open it for him, and
every catch costs 300 score before he re-enters at the far gate. His
live distance rides on his name tag and in the HUD. The vault map
fills in as you walk, and every run is timed and counted against the
maze's par time and par steps.

## Play

Serve `game/` with any static file server and open `index.html` in a
desktop browser. No network requests, no build step.

- **W A S D / arrow keys** — move
- **E** — open a sealed door beside you (walking into it with its key works too)
- **H** — draw a hint thread to the next key or seal (−150 score)
- **R** — restart the maze
- **[ ]** or the atlas panel — pick any of the 18 vault mazes

## Score

Keys and opened seals pay the most; a fuller map, a run under par
time, and a run under par steps add the rest. Hints cost 150, and
every time Warden Vex catches you costs 300.

## Layout

- `game/` — the playable game (`index.html`, `style.css`, `src/main.js`, `src/mazes.js`)
- `screenshots/` — real renders of the game in a browser
- `main.ts` — hand-in program: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` via `vendor/makefun-game.ts`

MIT licensed; see `LICENSE`.
