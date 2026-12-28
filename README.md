# Hammer & House

[![make.fun competition](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/1WEIpeng1/hammer-and-house-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/1WEIpeng1/hammer-and-house-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)

A complete curling match in the browser: one compressed top-down sheet of
pebble ice, red against yellow, guards and draws and takeouts, sweeping that
visibly bends the line, and the hammer changing hands end by end.

![Mid-end on Sheet 1](screenshots/1-cover.png)

## Play

Serve the `game/` folder with any static server and open it, for example:

```sh
cd game && python3 -m http.server 8080
# then open http://localhost:8080
```

No build step, no network requests, no external assets. Keyboard and mouse.

Modes from the title screen:

- **1 — Vs AI**: a skip that searches real candidate shots through the same
  physics you face (draws, guards, takeouts), at club / pro / elite level (D).
- **2 — Two players**: hotseat on one keyboard.
- **3 — Practice**: draw to the button, chase your best score.
- **E** toggles 4 or 8 ends. Six stones per team per end keeps the pace up.

## Controls

| Input | Action |
| --- | --- |
| Mouse / ← → | Aim (the dotted line previews the curl and resting place) |
| ↑ ↓ / wheel | Weight: guard, draw, hit & roll, takeout, peel |
| A / D | Out-turn / in-turn — which way the stone curls |
| SPACE / click | Deliver the stone |
| Hold SPACE / mouse | Sweep: polished ice, the stone runs farther and straighter |
| F | Fast-forward a running stone |
| H / P / M / R / T | Help, pause, sound, restart, title |

## Rules as played

- Closest stone in the house scores; every friendly stone nearer the tee than
  the opposition's best counts one. A blank end scores nothing.
- The team that did not score throws last next end — the hammer. A blank end
  keeps the hammer where it is.
- A delivered stone that stops short of the far hog line without touching
  anything is hogged and removed. Stones through the back or over the side
  lines leave play. (Free-guard-zone and tick rules are simplified away.)
- Curl grows as the stone slows, so the bend comes late, near the house.
  Sweeping cuts friction and curl: use it to carry a draw or straighten a
  takeout line, and watch the brush trail polish the ice.

Per-end scoreboard, shot history, stones-left pips, synthesized rink sounds
(granite clicks, brush hiss, scoring chimes) and a saved best margin
(localStorage) round out the match.

## Layout

- `game/index.html` — the page; everything it loads lives under `game/`.
- `game/src/physics.js` — sheet geometry, friction, curl, collisions, scoring, hammer.
- `game/src/ai.js` — candidate-shot search and position evaluation for the AI skip.
- `game/src/render.js` — ice, house rings, stones, brush trail, score bug, menus.
- `game/src/audio.js` — WebAudio-synthesized sounds, no audio files.
- `game/src/main.js` — match flow, input, modes, screenshot staging scenes.
- `main.ts` — Node 22 hand-in program: copies `game/` and `screenshots/` to
  the output directory and writes `dossier.json` via `vendor/makefun-game.ts`.
- `screenshots/` — four real renders of the game (cover, aiming, sweeping
  takeout, final scoreboard).

Built for the make.fun curling bounty. MIT licensed.
