// The screenshot scenes behind ?shot=cover|select|goal|final (with &seed=N). Each one
// plays the real rules forward from a fresh match for a fixed amount of play, steered by
// the AI on both sides, so the frame is what a real game looks like and the same seed
// always gives the same frame. No mock data: the score, the clock, the cards and the
// scorers on screen all happened in the simulation that staged the shot.
import { createRandom } from './random.js';
import { createMatch, EVENT_GOAL, simulateMatch } from './world.js';
import { STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_SELECT } from './render.js';

/**
 * Stage a scene. Returns { screen, match, sel, tournament } for the renderer, plus
 * `trophyWon` for the final scene. `sel` is the select-screen state.
 */
export function stageShot(name, seed) {
  const rng = createRandom(seed);
  if (name === 'select') {
    return {
      screen: SCREEN_SELECT,
      match: null,
      sel: { teamIdx: 3, stadiumIdx: 2, weatherIdx: 2, mode: 'cup' },
      tournament: null,
      trophyWon: null,
    };
  }

  // A fixed showcase fixture: Solar Falcons (best attack) vs Ember Foxes, storm weather
  // at the Mountain Bowl — the loudest combination for the cover.
  const api = createMatch({
    rng,
    homeIdx: 3, // Solar Falcons
    awayIdx: 0, // Ember Foxes
    weatherIdx: 2, // storm
    stadiumIdx: 2, // Mountain Bowl
    seed,
    userTeam: null,
    clockRate: 1,
  });
  const match = api.match;

  if (name === 'goal') {
    // Play until a goal, then freeze 1.5 s into the celebration.
    let steps = 0;
    let events = 0;
    while (steps < 30000) {
      events = api.step(STEP, {});
      steps += 1;
      if (events & EVENT_GOAL) break;
      if (match.phase === 'fulltime') break;
    }
    for (let i = 0; i < 90; i += 1) api.step(STEP, {});
    return { screen: SCREEN_PLAY, match, sel: null, tournament: null, trophyWon: null };
  }

  if (name === 'final') {
    simulateMatch(api);
    const home = match.teams[0];
    const away = match.teams[1];
    const winner = home.score === away.score ? null : home.score > away.score ? home : away;
    return {
      screen: SCREEN_OVER,
      match,
      sel: null,
      tournament: null,
      trophyWon: winner ? `${winner.cfg.name.toUpperCase()} LIFT THE SOLSTICE CUP` : null,
    };
  }

  // Cover: play until minute 67 with at least 3 goals on the board (or the step cap).
  let steps = 0;
  while (steps < 12000) {
    api.step(STEP, {});
    steps += 1;
    const goals = match.teams[0].score + match.teams[1].score;
    if (match.minute >= 67 && goals >= 3) break;
    if (match.phase === 'fulltime') break;
  }
  // If the match is mid-celebration, let it settle back to open play.
  for (let i = 0; i < 200 && match.phase === 'celebrate'; i += 1) api.step(STEP, {});
  return { screen: SCREEN_PLAY, match, sel: null, tournament: null, trophyWon: null };
}
