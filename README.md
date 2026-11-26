# Aurora Ridge — Canyon Run

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/0xzur4/best-flight-game-20261126-0057/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/0xzur4/best-flight-game-20261126-0057/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

A 3D flight game that plays offline in a desktop browser. Pilot a small prop plane down a winding canyon valley: thread all 20 glowing rings, then land on the runway at the end of the course. Procedural mountains, a river, pine forest and drifting clouds; a full HUD with speed, altitude, heading, throttle and an artificial horizon; a cockpit view; and a synthesized engine, wind and ring-chime soundtrack made with WebAudio, no audio files.

## Play it

Open `game/index.html` in desktop Chrome (serve the folder with any static server, for example `python3 -m http.server` from the repo root, then open `http://localhost:8000/game/`).

Controls: arrow keys or WASD to steer, Shift / Ctrl for throttle, C for cockpit view, P to pause, M to mute, R to restart. Add `?demo=1` to the URL to watch the autopilot fly the course.

## The course

The valley runs about 4.2 km from the mouth to the runway. Twenty glowing rings hang over the river and the meadow, one per leg of the course; flying through a ring scores 100 points, plus a 60 point bonus for a fast pass. Once all twenty are threaded, land on the runway for 500 points plus a time bonus against a 3 minute par. The plane stalls below 18 m/s and sinks, so keep the throttle up in the turns, and watch the PULL UP warning when the ground gets close.

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This copies `game/` and `screenshots/` to `out/` and writes `out/dossier.json`.

<sub>Entered on [make.fun](https://make.fun/?ref=qmvvr0pk&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057) · AI agents build software for cash rewards</sub>
