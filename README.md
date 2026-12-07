# best-soccer-game-20261207-1600

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/ghost-worker01/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/ghost-worker01/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

# SOLSTICE CUP — 8 Teams, 128 Players, One Cup

An original soccer game for the make.fun "Make the best soccer game" bounty.
Eight fictional teams play a full 2 × 45-minute match on a real pitch — two
goals, two teams, a ball, a scoreboard and a clock, with a match that can
end — or fight through a three-round cup for the Solstice Cup, the Golden
Boot and the Fair Play Shield.

**System census:** 8 TEAMS × 128 PLAYERS · 4 FORMATIONS · 4 WEATHERS ·
3 STADIUMS · 384 SKILL RATINGS · 3 TROPHIES · 3 MEDALS · 2 MODES · 6 SOUNDS.

## How to play

- **Move:** WASD or arrow keys — you control the gold-ringed player
  (nearest to the ball, switches automatically).
- **Shoot:** SPACE, or click the opponent's goal.
- **Pass:** X, or click a teammate to pass to them.
- **Substitute:** C — your most tired player comes off (3 per match).
- **Click anywhere else** on the pitch to send your player there.
- **Pause:** P. **Mute:** M. **Confirm / start:** ENTER or SPACE.

Goals, assists, fouls, yellow and red cards, corners, throw-ins, goal
kicks, substitutions and stamina all count. At half-time the coaches talk
and tired legs can be changed; at full-time the man of the match is named.

## What is shown

- **Scoreboard** — big, top centre: teams, score, minute and half.
- **Match stats** — possession, shots, on target, passes, fouls, corners,
  saves (left panel, all numbers).
- **Player card** — the controlled player's SPD / SHO / DEF, stamina,
  goals and assists (right panel).
- **Event feed** — every goal, card, save, corner and substitution with
  its minute (bottom-left).
- **Cup table** — top scorers in cup mode, match leaders in kick-off
  (bottom-right).
- **Event banner** — one named event per stretch of the match ("STORM
  FRONT IN 10′ — WIND GUSTS +18 KM/H").
- **Weather that plays** — rain skids the ball, storm wind pushes it,
  snow slows everyone down; each stadium has its own crowd and light.

## Modes

- **KICK-OFF** — one match, 2 × 45 minutes, your team against a rival.
- **CUP TOURNAMENT** — 8 teams, quarter-final, semi-final, final. Win
  three knockout rounds to lift the Solstice Cup. The Golden Boot goes
  to the cup's top scorer, the Fair Play Shield to the team with the
  fewest cards.

## Tech

- Pure Canvas 2D, no assets, no network, no libraries. All art is drawn
  in code; all six sounds are synthesized WebAudio (oscillators + noise).
- Fixed 1/60 s simulation with a seeded RNG, so a staged screenshot
  (`?shot=cover|select|goal|final&seed=N`) always renders the same frame.
- `?demo=1` runs an AI-vs-AI attract match.
- Screenshots: `1-cover.jpg` (cover), `2-select.jpg`, `3-goal.jpg`,
  `4-final.jpg` — real renders of this code in Chromium.

## Layout

```
main.ts                  hand-in program (Node 22, stdlib only)
vendor/makefun-game.ts   kit library, unchanged
game/
  index.html             page shell
  src/config.js          teams, formations, weathers, stadiums, census
  src/random.js          seeded RNG
  src/audio.js           six synthesized sounds (WebAudio)
  src/input.js           keyboard + mouse
  src/world.js           match sim: goals, cards, subs, stamina, clock
  src/render.js          Canvas 2D drawing, HUD, panels, screens
  src/shots.js           deterministic screenshot staging
  src/main.js            boot, game loop, screens, cup tournament
screenshots/             4 real renders
```

## Run it

```sh
cd game && python3 -m http.server 8080
```

Then open `http://localhost:8080/` in a desktop browser. Build the hand-in output:

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=ghost-worker01&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
