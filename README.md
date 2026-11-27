# Turkey Run — The Great Thanksgiving Escape

[![turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/Rizal556z/turkey-run-game-01/rank.svg)](https://make.fun/bounty/turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/Rizal556z/turkey-run-game-01/reward.svg)](https://make.fun/bounty/turkey-run-game-01)

Thanksgiving is coming — and you are the main course. **Turkey Run** is a side-scrolling
escape game built for the [make.fun turkey-run-game-01 bounty](https://make.fun/bounty/turkey-run-game-01):
a turkey sprints 1000 metres from the farmhouse door to the forest gate, jumping the
ovens, ducking the flying carving knives, grabbing corn and pumpkin pie, while the farmer
chases a few strides behind. Three stumbles and dinner is served.

## How to play

Serve the game and open it in a desktop browser:

```sh
node serve.ts
# open http://localhost:8080
```

- **Space / ↑ / W / click** — jump (twice in the air)
- **↓ / S** — duck under the carving knives
- **P / Esc** — pause, **M** — mute

Reach the forest gate at 1000 m to escape. The HUD shows your score, distance, lives,
the leg of the escape you are on, and a progress bar to freedom. The farmer closes in
every time you stumble — when he is right behind you, the screen says so.

## What is in the game

- A complete run: title screen, gameplay with HUD (score, distance, lives, stage,
  progress bar), pause, and end screens for **Caught** and **Escaped**, both with restart.
- A farmer who chases, gains ground on every stumble, and grabs the turkey when he
  catches up — plus a warning when he is close.
- Three legs of the escape (Farmyard → Barn → Kitchen Gauntlet → Forest Gate) with their
  own palettes, scenery and danger, and a speed that grows with distance.
- Hazards that ask for a choice: ovens, hay bales and fences are jumped; carving knives
  fly at head height and must be ducked under. Corn, golden feathers and pumpkin pie
  reward the risky lines.
- Original art drawn in canvas and procedural WebAudio sound (gobbles, jumps, pickups,
  a walking bass line) — no copied assets, no network requests, everything under `game/`.

## Layout

- `game/` — the playable game: `index.html` plus `src/` modules (`config`, `random`,
  `audio`, `world`, `render`, `input`, `shots`, `main`), one clear job each.
- `main.ts` — the Node 22 hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the vendored `vendor/makefun-game.ts`.
- `screenshots/` — real renders of the game's own code (title, play, caught, escaped).
- `serve.ts` — a tiny static server for local play-testing.

## License

MIT — see [LICENSE](LICENSE).
