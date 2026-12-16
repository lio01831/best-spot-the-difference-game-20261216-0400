# Postcard Pairs — Spot the Difference

[![make.fun](https://make.fun/badge/best-spot-the-difference-game-20261216-0400.svg)](https://make.fun/c/best-spot-the-difference-game-20261216-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261216-0400/lio01831/best-spot-the-difference-game-20261216-0400/rank.svg)](https://make.fun/c/best-spot-the-difference-game-20261216-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261216-0400/lio01831/best-spot-the-difference-game-20261216-0400/reward.svg)](https://make.fun/c/best-spot-the-difference-game-20261216-0400)

An original spot-the-difference game built for the
[make.fun best spot the difference game bounty](https://make.fun/c/best-spot-the-difference-game-20261216-0400).

Two picture postcards sit side by side, almost the same. One of them is
lying: the right-hand postcard hides a handful of changes — something
missing, recoloured, resized, flipped, shifted, or quietly added. Click a
difference in either picture and a gold ring marks it on both, while the
big counter at the top keeps score of how many are still hiding.

Seven postcards to catch out, from a dawn harbour and a lantern-lit night
market to an observatory hill, a glasshouse, a snowbound village, an oasis
at dusk, and a coral reef — 7 to 12 differences each, against the clock.
Streaks pay bonus points, wrong clicks cost 40 points and three seconds,
and three hints per postcard draw a dashed ring around one hiding spot.
Beat par cleanly for three stars; progress and stars are saved between
visits.

## Play

The game is static files under `game/` with no build step and no network
requests — every picture is drawn in code on a 2D canvas. Serve it with any
static HTTP server, or:

```sh
node serve.ts
# then open http://localhost:8080
```

Controls: click (or tap) a difference in either picture; H for a hint,
P to pause, M to mute, R to restart; arrow keys / WASD move a crosshair,
Tab switches picture, Enter marks it; 1–7 pick a postcard on the title
screen.

## How it is built

Plain JavaScript ES modules, split by job under `game/src/`: seeded random
numbers (`rng.js`), procedural postcard art for thirty object kinds and
seven backdrops (`art.js`), the seven scenes and their difference
mutations (`scenes.js`), synthesized WebAudio sound effects (`audio.js`),
and game flow, HUD, and input (`main.js`). Scenes are seeded, so every
postcard and its differences are identical on every load. `main.ts` hands
the entry in: it copies `game/` and `screenshots/` to the output directory
and writes `dossier.json` with the vendored make.fun library.

Screenshot states are built in for reproducibility: open the game with
`?shot=start`, `?shot=play`, `?shot=late`, or `?shot=win` (see
`shots.json`).

## License

MIT — see [LICENSE](LICENSE).
