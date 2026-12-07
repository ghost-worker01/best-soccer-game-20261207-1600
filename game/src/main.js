// SOLSTICE CUP — boot and the one loop: input is read every frame, the world advances
// in fixed 1/60 s steps, and the renderer paints what is there. Screens: title, select,
// play, paused, half-time, full-time, bracket and help. ?demo=1 runs an AI-vs-AI
// attract match. ?shot=cover|select|goal|final (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady.
import { BEST_KEY, CENSUS_LINE, GOAL_MOUTH, PITCH, STEP, TEAMS, TROPHIES, TROPHY_KEY } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import {
  ACTION_CONFIRM, ACTION_MUTE, ACTION_PASS, ACTION_PAUSE, ACTION_SHOOT, ACTION_SUB,
  createInput,
} from './input.js';
import {
  EVENT_CARD, EVENT_GOAL, EVENT_HALF, EVENT_OVER, EVENT_SAVE, EVENT_SUB,
  createMatch, simulateMatch,
} from './world.js';
import {
  SCREEN_BRACKET, SCREEN_HALF, SCREEN_HELP, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY,
  SCREEN_SELECT, SCREEN_TITLE, createRenderer,
} from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
const demoMode = params.get('demo') === '1';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);
const input = createInput(canvas);
const audio = createAudio();

function readJson(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}
function saveJson(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be off: trophies then last this visit only.
  }
}

const trophies = readJson(TROPHY_KEY, {});
let best = readJson(BEST_KEY, 0);

// Read-only handle for automated play-tests (CDP): the current screen and selection.
window.__solstice = {
  get screen() { return state.screen; },
  get sel() { return state.sel; },
  get minute() { return state.api ? state.api.match.minute : -1; },
  get score() {
    return state.api
      ? `${state.api.match.teams[0].cfg.short} ${state.api.match.teams[0].score}-${state.api.match.teams[1].score} ${state.api.match.teams[1].cfg.short}`
      : '';
  },
};

const state = {
  screen: SCREEN_TITLE,
  menuIndex: 0,
  sel: { teamIdx: 0, stadiumIdx: 0, weatherIdx: 0, mode: 'kickoff' },
  api: null, // world api for the live match, or null
  tournament: null,
  confetti: [],
  trophyWon: null,
  time: 0,
};

function announce(message) {
  status.textContent = message;
}

function spawnConfetti(x, y, n, colors) {
  for (let i = 0; i < n; i += 1) {
    state.confetti.push({
      x: x + (Math.random() - 0.5) * 120,
      y: y + (Math.random() - 0.5) * 30,
      vx: (Math.random() - 0.5) * 260,
      vy: -60 - Math.random() * 220,
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 10,
      life: 2 + Math.random() * 1.5,
      color: colors[Math.floor(Math.random() * colors.length)],
    });
  }
}

function updateConfetti(dt) {
  for (let i = state.confetti.length - 1; i >= 0; i -= 1) {
    const c = state.confetti[i];
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.vy += 480 * dt;
    c.rot += c.vr * dt;
    c.life -= dt;
    if (c.life <= 0 || c.y > 730) state.confetti.splice(i, 1);
  }
}

// ---------------------------------------------------------------- tournament ---

function shuffle(rng, array) {
  const a = [...array];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng.next() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function newTournament(userTeamIdx, rng) {
  const others = shuffle(rng, TEAMS.map((t, i) => i).filter((i) => i !== userTeamIdx));
  const order = [userTeamIdx, ...others];
  const qf = [];
  for (let i = 0; i < 4; i += 1) {
    qf.push({
      a: TEAMS[order[i * 2]],
      b: TEAMS[order[i * 2 + 1]],
      played: false,
      scoreA: 0,
      scoreB: 0,
      winner: null,
      note: i === 0 ? 'YOUR TIE — PLAY IT' : 'AI TIE — SIMULATED',
    });
  }
  return {
    qf,
    sf: [
      { a: null, b: null, played: false, scoreA: 0, scoreB: 0, winner: null, note: 'WINNERS OF QF 1 & 2' },
      { a: null, b: null, played: false, scoreA: 0, scoreB: 0, winner: null, note: 'WINNERS OF QF 3 & 4' },
    ],
    f: [{ a: null, b: null, played: false, scoreA: 0, scoreB: 0, winner: null, note: 'THE FINAL' }],
    round: 'qf',
    alive: true,
    userTeamIdx,
    scorers: new Map(), // name -> { goals, team }
    cards: new Map(), // team short -> cards
    rng,
  };
}

function recordMatchInCup(t, api) {
  const m = api.match;
  for (const s of m.scorers) {
    const key = s.player.name;
    const row = t.scorers.get(key) || { goals: 0, team: m.teams[s.team].cfg.short };
    row.goals += 1;
    t.scorers.set(key, row);
  }
  for (const side of m.teams) {
    let cards = 0;
    for (const p of side.players) cards += p.yellow + (p.red ? 2 : 0);
    t.cards.set(side.cfg.short, (t.cards.get(side.cfg.short) || 0) + cards);
  }
}

function simulateTie(t, tie) {
  const rng = t.rng;
  const homeIdx = TEAMS.indexOf(tie.a);
  const awayIdx = TEAMS.indexOf(tie.b);
  const api = createMatch({
    rng,
    homeIdx,
    awayIdx,
    weatherIdx: Math.floor(rng.next() * 4),
    stadiumIdx: Math.floor(rng.next() * 3),
    seed: Math.floor(rng.next() * 4294967296),
    userTeam: null,
    clockRate: 1,
  });
  simulateMatch(api);
  // A knockout tie cannot end level: extra-time coin-flip by the stronger attack.
  let a = api.match.teams[0].score;
  let b = api.match.teams[1].score;
  if (a === b) {
    const aAtt = tie.a.players.reduce((s, p) => s + p.sho, 0);
    const bAtt = tie.b.players.reduce((s, p) => s + p.sho, 0);
    if (rng.next() < aAtt / (aAtt + bAtt)) a += 1;
    else b += 1;
    api.match.teams[0].score = a;
    api.match.teams[1].score = b;
  }
  tie.played = true;
  tie.scoreA = a;
  tie.scoreB = b;
  tie.winner = a > b ? tie.a : tie.b;
  tie.note = 'PLAYED';
  recordMatchInCup(t, api);
  return tie.winner;
}

function userTie(t) {
  const ties = t.round === 'qf' ? t.qf : t.round === 'sf' ? t.sf : t.f;
  return ties.find((tie) => tie.a && tie.b
    && (TEAMS.indexOf(tie.a) === t.userTeamIdx || TEAMS.indexOf(tie.b) === t.userTeamIdx));
}

function advanceRound(t) {
  if (t.round === 'qf') {
    t.sf[0].a = t.qf[0].winner;
    t.sf[0].b = t.qf[1].winner;
    t.sf[1].a = t.qf[2].winner;
    t.sf[1].b = t.qf[3].winner;
    t.round = 'sf';
  } else if (t.round === 'sf') {
    t.f[0].a = t.sf[0].winner;
    t.f[0].b = t.sf[1].winner;
    t.round = 'f';
  }
}

function finishCupRound(t, userWon) {
  const ties = t.round === 'qf' ? t.qf : t.round === 'sf' ? t.sf : t.f;
  for (const tie of ties) {
    if (!tie.played && tie.a && tie.b) simulateTie(t, tie);
  }
  if (!userWon) {
    t.alive = false;
    return;
  }
  if (t.round === 'f') {
    t.alive = false; // the cup is won; the run ends as champions
    return;
  }
  advanceRound(t);
}

function cupAwards(t) {
  // Golden Boot: the cup's top scorer. Fair Play: the team with the fewest cards.
  let boot = null;
  let bootGoals = -1;
  for (const [name, row] of t.scorers) {
    if (row.goals > bootGoals) { bootGoals = row.goals; boot = { name, ...row }; }
  }
  let fair = null;
  let fairCards = Infinity;
  for (const [team, cards] of t.cards) {
    if (cards < fairCards) { fairCards = cards; fair = team; }
  }
  const userShort = TEAMS[t.userTeamIdx].short;
  const userBoot = boot && boot.team === userShort;
  const userFair = fair === userShort;
  return { boot, bootGoals, fair, fairCards, userBoot, userFair };
}

// ------------------------------------------------------------------ matches ---

function sideTable() {
  const t = state.tournament;
  if (state.sel.mode === 'cup' && t) {
    const rows = [...t.scorers.entries()]
      .sort((a, b) => b[1].goals - a[1].goals)
      .slice(0, 5)
      .map(([name, row]) => [`${name.split(' ').pop().toUpperCase()} (${row.team})`, `${row.goals} GOALS`]);
    return { title: 'CUP — TOP SCORERS', rows, footer: 'GOLDEN BOOT RACE' };
  }
  const m = state.api ? state.api.match : null;
  if (!m) return { title: 'MATCH LEADERS', rows: [], footer: 'GOLDEN BOOT RACE' };
  const agg = new Map();
  for (const s of m.scorers) {
    const row = agg.get(s.player.name) || { goals: 0, team: m.teams[s.team].cfg.short };
    row.goals += 1;
    agg.set(s.player.name, row);
  }
  const rows = [...agg.entries()]
    .sort((a, b) => b[1].goals - a[1].goals)
    .slice(0, 5)
    .map(([name, row]) => [`${name.split(' ').pop().toUpperCase()} (${row.team})`, `${row.goals} GOALS`]);
  return { title: 'MATCH LEADERS', rows, footer: 'GOLDEN BOOT RACE' };
}

function startMatch(homeIdx, awayIdx, userTeam) {
  const rng = createRandom(Math.floor(Math.random() * 4294967296));
  const api = createMatch({
    rng,
    homeIdx,
    awayIdx,
    weatherIdx: state.sel.weatherIdx,
    stadiumIdx: state.sel.stadiumIdx,
    seed: Math.floor(Math.random() * 4294967296),
    userTeam,
    clockRate: demoMode ? 2 : 1,
  });
  state.api = api;
  state.trophyWon = null;
  state.screen = SCREEN_PLAY;
  audio.unlock();
  audio.play('whistle');
  announce(`Kick-off. ${api.match.teams[0].cfg.name} against ${api.match.teams[1].cfg.name}.`);
}

function startKickoff() {
  const home = state.sel.teamIdx;
  let away = (home + 3) % TEAMS.length;
  if (away === home) away = (home + 1) % TEAMS.length;
  state.tournament = null;
  startMatch(home, away, 0);
}

function startCupMatch() {
  const t = state.tournament;
  const tie = userTie(t);
  if (!tie) return;
  const userIsHome = TEAMS.indexOf(tie.a) === t.userTeamIdx;
  state.sel.weatherIdx = Math.floor(Math.random() * 4);
  state.sel.stadiumIdx = Math.floor(Math.random() * 3);
  startMatch(
    TEAMS.indexOf(tie.a),
    TEAMS.indexOf(tie.b),
    userIsHome ? 0 : 1,
  );
}

function handleMatchEnd() {
  const api = state.api;
  const m = api.match;
  const userGoals = m.teams[api.match.userTeam ?? 0].score;
  if (userGoals > best) {
    best = userGoals;
    saveJson(BEST_KEY, best);
  }
  audio.play('whistle');
  if (state.sel.mode !== 'cup' || !state.tournament) {
    state.trophyWon = null;
    return;
  }
  const t = state.tournament;
  const tie = userTie(t);
  const userTeam = m.teams[api.match.userTeam];
  const foeTeam = m.teams[1 - api.match.userTeam];
  // A drawn knockout tie is decided by a shootout, won by the stronger attack.
  let won = userTeam.score > foeTeam.score;
  if (userTeam.score === foeTeam.score) {
    const userAtt = userTeam.cfg.players.reduce((s, p) => s + p.sho, 0);
    const foeAtt = foeTeam.cfg.players.reduce((s, p) => s + p.sho, 0);
    won = t.rng.next() < userAtt / (userAtt + foeAtt);
  }
  if (tie) {
    tie.played = true;
    tie.scoreA = m.teams[0].score;
    tie.scoreB = m.teams[1].score;
    tie.winner = won ? userTeam.cfg : foeTeam.cfg;
    tie.note = 'PLAYED — YOUR MATCH';
  }
  recordMatchInCup(t, api);
  finishCupRound(t, won);
  if (t.round === 'f' && won) {
    trophies.cup = true;
    state.trophyWon = `${userTeam.cfg.name.toUpperCase()} LIFT THE SOLSTICE CUP`;
    const awards = cupAwards(t);
    if (awards.userBoot) {
      trophies.boot = true;
      state.trophyWon += ' · GOLDEN BOOT';
    }
    if (awards.userFair) {
      trophies.fair = true;
      state.trophyWon += ' · FAIR PLAY SHIELD';
    }
    saveJson(TROPHY_KEY, trophies);
    spawnConfetti(640, 120, 220, ['#f2c94c', '#ffffff', '#e8452c', '#4fc3f7', '#57d977']);
  } else if (!t.alive && t.round === 'f') {
    // Lost the final: still settle the other awards.
    const awards = cupAwards(t);
    if (awards.userBoot) trophies.boot = true;
    if (awards.userFair) trophies.fair = true;
    saveJson(TROPHY_KEY, trophies);
  }
}

// --------------------------------------------------------------------- view ---

function currentView() {
  return {
    screen: state.screen,
    match: state.api ? state.api.match : null,
    sel: state.sel,
    tournament: state.tournament,
    menuIndex: state.menuIndex,
    trophies,
    confetti: state.confetti,
    sideTable: sideTable(),
    trophyWon: state.trophyWon,
    mode: state.sel.mode,
  };
}

// ------------------------------------------------------------------- shots ---

function runShot(name) {
  const staged = stageShot(name, seed);
  state.screen = staged.screen;
  state.sel = staged.sel || state.sel;
  state.tournament = staged.tournament || null;
  state.trophyWon = staged.trophyWon || null;
  if (staged.match) {
    state.api = { match: staged.match };
    if (staged.match.phase === 'celebrate' && staged.match.celebration) {
      const s = staged.match.celebration.scorer;
      if (s) spawnConfetti(s.x, s.y, 160, ['#f2c94c', '#ffffff', '#e8452c', '#4fc3f7']);
    }
    if (staged.trophyWon) spawnConfetti(640, 120, 200, ['#f2c94c', '#ffffff', '#57d977']);
  } else {
    state.api = null;
  }
  let painted = 0;
  function paint() {
    renderer.draw(currentView(), state.time);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

// -------------------------------------------------------------------- demo ---

function startDemo() {
  const rng = createRandom(Math.floor(Math.random() * 4294967296));
  const home = Math.floor(rng.next() * TEAMS.length);
  let away = Math.floor(rng.next() * TEAMS.length);
  if (away === home) away = (away + 1) % TEAMS.length;
  state.sel.weatherIdx = Math.floor(rng.next() * 4);
  state.sel.stadiumIdx = Math.floor(rng.next() * 3);
  state.tournament = null;
  const api = createMatch({
    rng,
    homeIdx: home,
    awayIdx: away,
    weatherIdx: state.sel.weatherIdx,
    stadiumIdx: state.sel.stadiumIdx,
    seed: Math.floor(rng.next() * 4294967296),
    userTeam: null,
    clockRate: 2,
  });
  state.api = api;
  state.screen = SCREEN_PLAY;
  announce(`Demo match. ${api.match.teams[0].cfg.name} against ${api.match.teams[1].cfg.name}.`);
}

// -------------------------------------------------------------------- loop ---

function runGame() {
  let last = performance.now();
  let accumulator = 0;

  function stepMatch(dt, worldInput) {
    const api = state.api;
    if (!api) return;
    const events = api.step(STEP, worldInput);
    const m = api.match;
    if (events & EVENT_GOAL) {
      audio.play('goal');
      const c = m.celebration;
      if (c && c.scorer) {
        spawnConfetti(c.scorer.x, c.scorer.y, 160, ['#f2c94c', '#ffffff', '#e8452c', '#4fc3f7']);
      }
      if (c) announce(`Goal! ${c.scorer ? c.scorer.name : ''}. ${m.teams[0].cfg.short} ${m.teams[0].score}, ${m.teams[1].cfg.short} ${m.teams[1].score}.`);
    }
    if (events & EVENT_SAVE) audio.play('save');
    if (events & EVENT_CARD) audio.play('whistle');
    if (events & EVENT_HALF) {
      audio.play('whistle');
      if (!demoMode) {
        state.screen = SCREEN_HALF;
        m.hold = true;
      }
      announce('Half-time.');
    }
    if (events & EVENT_OVER) {
      handleMatchEnd();
      state.screen = SCREEN_OVER;
      if (demoMode) state.demoOverAt = state.time + 3;
      announce(`Full-time. ${m.teams[0].cfg.name} ${m.teams[0].score}, ${m.teams[1].cfg.name} ${m.teams[1].score}.`);
    }
  }

  function handleClicks() {
    const clicks = input.takeClicks();
    if (clicks.length === 0) return;
    audio.unlock();
    for (const click of clicks) {
      const p = renderer.toLogical(click.x, click.y);
      if (state.screen === SCREEN_TITLE) {
        const hit = renderer.hitTitle(p.x, p.y);
        if (hit >= 0) {
          state.menuIndex = hit;
          selectMenu();
        }
      } else if (state.screen === SCREEN_SELECT) {
        const hit = renderer.hitSelect(p.x, p.y);
        if (!hit) continue;
        if (hit.kind === 'team') state.sel.teamIdx = hit.index;
        else if (hit.kind === 'stadium') state.sel.stadiumIdx = hit.index;
        else if (hit.kind === 'weather') state.sel.weatherIdx = hit.index;
        else if (hit.kind === 'start') startSelected();
        audio.play('click');
      } else if (state.screen === SCREEN_PLAY && state.api) {
        handlePitchClick(p);
      } else if (state.screen === SCREEN_PAUSED) {
        state.screen = SCREEN_PLAY;
      } else if (state.screen === SCREEN_HALF) {
        resumeFromHalf();
      } else if (state.screen === SCREEN_OVER) {
        afterFullTime();
      } else if (state.screen === SCREEN_BRACKET) {
        afterBracket();
      } else if (state.screen === SCREEN_HELP) {
        state.screen = SCREEN_TITLE;
      }
    }
  }

  function handlePitchClick(p) {
    const m = state.api.match;
    const ctrl = m.controlled;
    if (!ctrl) return;
    const inPitch = p.x >= PITCH.x && p.x <= PITCH.x + PITCH.width && p.y >= PITCH.y && p.y <= PITCH.y + PITCH.height;
    if (!inPitch) return;
    // Click a teammate: pass to them. Click the opponent goal: shoot. Else: run there.
    const side = m.teams[ctrl.team];
    let mate = null;
    let mateD = 26;
    for (const q of side.players) {
      if (!q.onPitch || q === ctrl || q.isGK) continue;
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      if (d < mateD) { mateD = d; mate = q; }
    }
    const goalX = side.attackRight ? PITCH.x + PITCH.width : PITCH.x;
    const cy = PITCH.y + PITCH.height / 2;
    const nearGoal = Math.abs(p.x - goalX) < 70 && Math.abs(p.y - cy) <= GOAL_MOUTH / 2 + 30;
    if (mate && m.ball.owner === ctrl) {
      state.pendingPass = mate;
    } else if (nearGoal && m.ball.owner === ctrl) {
      state.pendingShoot = true;
    } else {
      ctrl.moveX = p.x;
      ctrl.moveY = p.y;
      ctrl.idle = 0;
    }
  }

  function selectMenu() {
    audio.play('click');
    if (state.menuIndex === 0) {
      state.sel.mode = 'kickoff';
      state.screen = SCREEN_SELECT;
    } else if (state.menuIndex === 1) {
      state.sel.mode = 'cup';
      state.screen = SCREEN_SELECT;
    } else {
      state.screen = SCREEN_HELP;
    }
  }

  function startSelected() {
    audio.play('click');
    if (state.sel.mode === 'cup') {
      const rng = createRandom(Math.floor(Math.random() * 4294967296));
      state.tournament = newTournament(state.sel.teamIdx, rng);
      state.screen = SCREEN_BRACKET;
      announce('Cup bracket. Your tie is first.');
    } else {
      startKickoff();
    }
  }

  function resumeFromHalf() {
    const m = state.api.match;
    m.hold = false;
    m.phaseTimer = 0.05;
    state.screen = SCREEN_PLAY;
    audio.play('whistle');
  }

  function afterFullTime() {
    if (state.sel.mode === 'cup' && state.tournament && state.tournament.alive) {
      state.screen = SCREEN_BRACKET;
    } else {
      state.api = null;
      state.tournament = null;
      state.screen = SCREEN_TITLE;
    }
  }

  function afterBracket() {
    const t = state.tournament;
    if (t && t.alive) startCupMatch();
    else {
      state.api = null;
      state.tournament = null;
      state.screen = SCREEN_TITLE;
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    state.time += dt;
    updateConfetti(dt);

    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    handleClicks();
    // Space doubles as confirm on menu screens (it is the shoot button in play).
    const confirm = actions & (ACTION_CONFIRM | ACTION_SHOOT);

    if (state.screen === SCREEN_TITLE) {
      if (confirm) selectMenu();
    } else if (state.screen === SCREEN_SELECT) {
      if (confirm) startSelected();
    } else if (state.screen === SCREEN_PLAY && state.api) {
      if (actions & ACTION_PAUSE) {
        state.screen = SCREEN_PAUSED;
        announce('Paused.');
      } else {
        const worldInput = {
          steer: input.steer(),
          shoot: Boolean(actions & ACTION_SHOOT) || state.pendingShoot,
          pass: Boolean(actions & ACTION_PASS) || state.pendingPass,
          passTarget: state.pendingPass || null,
          sub: Boolean(actions & ACTION_SUB),
        };
        state.pendingShoot = false;
        state.pendingPass = null;
        accumulator += dt;
        while (accumulator >= STEP) {
          stepMatch(STEP, worldInput);
          accumulator -= STEP;
          // One-shot inputs are consumed by the first step only.
          worldInput.shoot = false;
          worldInput.pass = false;
          worldInput.passTarget = null;
          worldInput.sub = false;
        }
      }
    } else if (state.screen === SCREEN_PAUSED) {
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) state.screen = SCREEN_PLAY;
    } else if (state.screen === SCREEN_HALF) {
      if (confirm) resumeFromHalf();
    } else if (state.screen === SCREEN_OVER) {
      if (demoMode && state.time > (state.demoOverAt || 0)) startDemo();
      else if (confirm) afterFullTime();
    } else if (state.screen === SCREEN_BRACKET) {
      if (confirm) afterBracket();
    } else if (state.screen === SCREEN_HELP) {
      if (actions & ACTION_PAUSE) state.screen = SCREEN_TITLE;
    }

    renderer.draw(currentView(), state.time);
  }

  // Menu arrow keys (the input module only reports held steering + actions).
  window.addEventListener('keydown', (event) => {
    if (state.screen === SCREEN_TITLE) {
      if (event.code === 'ArrowDown' || event.code === 'KeyS') {
        state.menuIndex = (state.menuIndex + 1) % 3;
        event.preventDefault();
      } else if (event.code === 'ArrowUp' || event.code === 'KeyW') {
        state.menuIndex = (state.menuIndex + 2) % 3;
        event.preventDefault();
      }
    } else if (state.screen === SCREEN_SELECT) {
      if (event.code === 'ArrowLeft' || event.code === 'KeyA') {
        state.sel.teamIdx = (state.sel.teamIdx + 7) % 8;
        event.preventDefault();
      } else if (event.code === 'ArrowRight' || event.code === 'KeyD') {
        state.sel.teamIdx = (state.sel.teamIdx + 1) % 8;
        event.preventDefault();
      } else if (event.code === 'ArrowUp' || event.code === 'KeyW') {
        state.sel.stadiumIdx = (state.sel.stadiumIdx + 2) % 3;
        event.preventDefault();
      } else if (event.code === 'ArrowDown' || event.code === 'KeyS') {
        state.sel.stadiumIdx = (state.sel.stadiumIdx + 1) % 3;
        event.preventDefault();
      } else if (event.code.startsWith('Digit')) {
        const n = Number(event.code.slice(5));
        if (n >= 1 && n <= 4) state.sel.weatherIdx = n - 1;
      }
    }
  });

  // Leaving the tab pauses a running match rather than letting it play unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.screen === SCREEN_PLAY) {
      state.screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  if (demoMode) startDemo();
  announce('Solstice Cup. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
