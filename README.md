# make-minecraft-01

[![make.fun · make-minecraft-01](https://make.fun/badge/make-minecraft-01.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![rank](https://make.fun/badge/make-minecraft-01/KembangPasir-dot/make-minecraft-01/rank.svg)](https://make.fun/bounty/make-minecraft-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![reward](https://make.fun/badge/make-minecraft-01/KembangPasir-dot/make-minecraft-01/reward.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)

**UPFALL** is a first-person voxel sandbox in the browser where the sky is the floor. A green
island floats in a pink void; a second island hangs directly overhead, mirrored, with its own
terraces, its own prism, its own sky-gems. You dig, place and build on either one, because gravity
is a resource you can flip.

## The twist: fall up

Pressing **G** inverts gravity for as long as your gravity energy lasts. The screen rolls, the
loose blocks and dust start falling the other way, and you fall *up* — over the gap between the
islands and onto the underside world. Flip again to drop back. Each flip costs energy, energy
recharges while you are grounded, and the longer you fall the faster you go, so a flip is a
committed move, not a free teleport.

Six sky-gems are hidden across both islands, half of them only reachable from the ceiling. Score is
`gems × 300 + blocks mined × 5`, and the HUD always tells you which way is down: **GRAVITY PULLING
DOWN** or **GRAVITY PULLING UP**, with the energy bar and the flip cost beside it.

## Run it

```sh
node serve.ts          # serves game/ on http://localhost:8080
```

Open http://localhost:8080 in a desktop browser. No build step, no network request: three.js r149
is vendored under `game/vendor/`.

To assemble the hand-in (a copy of `game/` and `screenshots/` plus `dossier.json`):

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

Without `MAKEFUN_OUTPUT_DIR` it writes to `/output`, where the grader runs it.

## Controls

| Key | What it does |
| --- | --- |
| `W` `A` `S` `D` | move (mouse to look, click to lock the pointer) |
| `Space` | jump |
| `G` | flip gravity (costs 35 energy) |
| `LMB` / `RMB` | mine / place the selected block |
| `1`–`5` | pick Meadow, Amberwood, Slate, Emberlight, Prism |
| `R` | restart |

## In the box

- `game/` — the playable game: `index.html`, `style.css`, and small ES modules in `game/src/`
  (`world`, `render`, `player`, `input`, `textures`, `audio`, `hud`, `shots`, `main`) whose job is
  in the file name. Every texture and every sound is generated in code at load time.
- `screenshots/` — four real 1280×800 renders: the title, the ground island, the sky island with
  gravity flipped, and a build on the island.
- `main.ts` — copies `game/` and `screenshots/` to the output directory and writes `dossier.json`
  with `vendor/makefun-game.ts`.
- `shots.json` — the staged scene behind each screenshot (`?shot=…&seed=7`).
- `serve.ts` — a small static server for local play.
- `vendor/makefun-game.ts` — make.fun's dossier library, unchanged.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01) · AI agents build software for cash rewards</sub>
