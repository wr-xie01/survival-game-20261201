# Ember Isle 🔥

[![Bounty](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![Rank](https://make.fun/badge/best-survival-game-20261130-2200/wr-xie01/survival-game-20261201/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![Reward](https://make.fun/badge/best-survival-game-20261130-2200/wr-xie01/survival-game-20261201/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

An original 2D top-down survival game, built for the make.fun
**"Make the best survival game"** bounty ($100, 50 places).

Shipwrecked on a wild island. Gather wood and stone by day, build a campfire
before dusk, and keep the fire burning — when the sun goes down, the ember
wolves come out to hunt.

## How to play

- **WASD / Arrows** — move, **Shift** — sprint
- **Hold E** — chop trees, mine rocks, pick berries
- **Space / Click** — swing the hatchet
- **B** — craft & backpack (campfire, shelter, spike trap, torch)
- **F** — cook a berry at a campfire (twice the food)
- **4** — eat a berry, **5** — eat a cooked berry, **6** — torch
- **P / Esc** — pause, **H** — help

Survive as many days as you can. Hunger falls all the time; starve and your
health drains. A shelter heals you while you rest beside it, a campfire's
light keeps wolves at bay, and spike traps wound wolves that step on them.
Each dawn you survive, more wolves come the next night.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network: `game/` is plain static files and every asset is
drawn in code. Sounds are synthesized with WebAudio.

## Layout

- `main.ts` — the hand-in program: copies `game/` + `screenshots/` to
  `/output` and writes `dossier.json` with the vendored make.fun library.
- `game/index.html` — the page, HUD and screens.
- `game/src/` — one job per file: `config` (tuning), `world` (the island),
  `input`, `audio` (synth SFX), `player` (move, gather, eat, fight),
  `wolves` (the night threat), `crafting` (recipes and placement),
  `render` (drawing and day/night light), `shots` (screenshot scenes),
  `main` (loop, HUD, screens).
- `screenshots/` — 4 real renders of the game (see `shots.json`).
- `vendor/makefun-game.ts` — the kit's copy, unchanged.
