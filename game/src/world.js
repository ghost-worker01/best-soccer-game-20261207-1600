// SOLSTICE CUP — the match simulation. Fixed 1/60 s steps, seeded random, no rendering.
// Two teams of 11 on a pitch, one ball: dribbling, passing, shooting, tackling, fouls and
// cards, throw-ins, corners, goal kicks, substitutions, stamina, weather effects and a
// 2x45-minute clock that can end a match. The same code runs a live match, an AI-vs-AI
// demo and a fast-forwarded tournament game (no rendering, same steps).

import {
  BENCH_FIRST, BENCH_LAST, BENCH_ROLES, BENCH_SIZE, CLOCK_RATE, FORMATIONS,
  GOAL_MOUTH, HALF_MINUTES, PITCH, STADIUMS, STEP, STOPPAGE_MIN, SUBS_PER_TEAM,
  TEAMS, WEATHERS,
} from './config.js';

export const EVENT_GOAL = 1;
export const EVENT_HALF = 2;
export const EVENT_OVER = 4;
export const EVENT_CARD = 8;
export const EVENT_SAVE = 16;
export const EVENT_FOUL = 32;
export const EVENT_SUB = 64;

const PLAYER_R = 11;
const BALL_R = 7;
const TAKE_R = 20;
const TACKLE_R = 16;

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}
function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}
/** Last name only — the event feed panel is 196 px wide. */
function lastName(name) {
  return name.split(' ').pop();
}

/** Build a team's 16: 11 starters from config + 5 bench players drawn from the pools. */
function buildSquad(rng, teamCfg) {
  const starters = teamCfg.players.map((p) => ({ ...p, goals: 0, assists: 0, yellow: 0, red: 0 }));
  const usedNames = new Set(starters.map((p) => p.name));
  const bench = [];
  for (let i = 0; i < BENCH_SIZE; i += 1) {
    let name = '';
    for (let tries = 0; tries < 20 && !name; tries += 1) {
      const candidate = `${rng.pick(BENCH_FIRST)} ${rng.pick(BENCH_LAST)}`;
      if (!usedNames.has(candidate)) name = candidate;
    }
    if (!name) name = `Sub ${teamCfg.short} ${i + 1}`;
    usedNames.add(name);
    const role = BENCH_ROLES[i];
    const base = role === 'GK' ? { spd: 60, sho: 38 } : role === 'FW' ? { spd: 86, sho: 82 } : { spd: 80, sho: 66 };
    bench.push({
      name, pos: role, num: 12 + i,
      spd: rng.int(base.spd - 4, base.spd + 6),
      sho: rng.int(base.sho - 4, base.sho + 6),
      def: rng.int(role === 'DF' ? 76 : role === 'GK' ? 82 : 64, role === 'DF' ? 86 : role === 'GK' ? 90 : 76),
      goals: 0, assists: 0, yellow: 0, red: 0,
    });
  }
  return { starters, bench };
}

function slotPos(slot, attackRight) {
  const x = attackRight ? slot[0] : 1 - slot[0];
  return {
    x: PITCH.x + x * PITCH.width,
    y: PITCH.y + slot[1] * PITCH.height,
  };
}

/**
 * Create a match. opts: { homeIdx, awayIdx, weatherIdx, stadiumIdx, seed,
 *   userTeam: 0 | 1 | null (null = both sides AI), clockRate }.
 */
export function createMatch(opts) {
  const rng = opts.rng;
  const weather = WEATHERS[opts.weatherIdx];
  const stadium = STADIUMS[opts.stadiumIdx];
  const homeCfg = TEAMS[opts.homeIdx];
  const awayCfg = TEAMS[opts.awayIdx];
  const homeSquad = buildSquad(rng, homeCfg);
  const awaySquad = buildSquad(rng, awayCfg);

  const match = {
    rng,
    weather,
    stadium,
    weatherIdx: opts.weatherIdx,
    stadiumIdx: opts.stadiumIdx,
    homeCfg,
    awayCfg,
    userTeam: opts.userTeam ?? null,
    clockRate: opts.clockRate ?? CLOCK_RATE,
    seed: opts.seed,
    minute: 0,
    half: 1,
    stoppage: STOPPAGE_MIN + rng.int(0, 1),
    phase: 'kickoff', // kickoff | play | celebrate | foul | halftime | fulltime
    phaseTimer: 0,
    hold: false, // main.js sets this while an overlay waits for the player
    kickoffTeam: 0,
    attendance: Math.round(stadium.capacity * rng.range(0.72, 0.97)),
    events: [],
    scorers: [],
    teams: [],
    ball: { x: 0, y: 0, vx: 0, vy: 0, owner: null, lastShooter: null, lastPasser: null, lastTouch: 0, trail: [] },
    banner: null, // { min, text } — the named event banner, set by minute
    bannerShown: -1,
    windGust: 0,
    windTimer: 0,
    stats: [
      { shots: 0, onTarget: 0, fouls: 0, corners: 0, passes: 0, possSec: 0, saves: 0 },
      { shots: 0, onTarget: 0, fouls: 0, corners: 0, passes: 0, possSec: 0, saves: 0 },
    ],
    motm: null,
  };

  function makeSide(cfg, squad, attackRight, index) {
    const formation = FORMATIONS[cfg.formation];
    const players = squad.starters.map((base, i) => {
      const slot = slotPos(formation[i], attackRight);
      return {
        ...base,
        team: index,
        isGK: i === 0,
        x: slot.x,
        y: slot.y,
        homeX: slot.x,
        homeY: slot.y,
        vx: 0,
        vy: 0,
        stamina: 100,
        onPitch: true,
        controlled: false,
        think: rng.range(0, 0.2),
        moveX: null,
        moveY: null,
        faceX: attackRight ? 1 : -1,
        faceY: 0,
      };
    });
    return {
      cfg, squad, players, bench: squad.bench,
      score: 0, subsUsed: 0, attackRight,
    };
  }

  match.teams = [
    makeSide(homeCfg, homeSquad, true, 0),
    makeSide(awayCfg, awaySquad, false, 1),
  ];

  function logEvent(min, text, kind) {
    match.events.push({ min, text, kind });
    if (match.events.length > 40) match.events.shift();
  }

  function resetKickoff(kickingTeam) {
    for (const side of match.teams) {
      const formation = FORMATIONS[side.cfg.formation];
      side.players.forEach((p, i) => {
        if (!p.onPitch) return;
        const slot = slotPos(formation[i], side.attackRight);
        p.x = slot.x;
        p.y = slot.y;
        p.homeX = slot.x;
        p.homeY = slot.y;
        p.vx = 0;
        p.vy = 0;
        p.moveX = null;
        p.moveY = null;
      });
    }
    const kicker = match.teams[kickingTeam].players.find((p) => p.pos === 'FW' && p.onPitch)
      || match.teams[kickingTeam].players[10];
    match.ball.x = PITCH.x + PITCH.width / 2;
    match.ball.y = PITCH.y + PITCH.height / 2;
    match.ball.vx = 0;
    match.ball.vy = 0;
    match.ball.owner = kicker;
    match.ball.lastShooter = null;
    match.ball.lastPasser = null;
    match.ball.lastTouch = kickingTeam;
    match.ball.trail.length = 0;
    match.kickoffTeam = kickingTeam;
  }

  function goalCentreY() {
    return PITCH.y + PITCH.height / 2;
  }

  function nearestPlayer(teamIdx, x, y, { outfieldOnly = false } = {}) {
    let best = null;
    let bestD = Infinity;
    for (const p of match.teams[teamIdx].players) {
      if (!p.onPitch || (outfieldOnly && p.isGK)) continue;
      const d = dist(p.x, p.y, x, y);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  function ballSpeed() {
    return Math.hypot(match.ball.vx, match.ball.vy);
  }

  function kickBall(from, tx, ty, speed, { shooter = null, passer = null } = {}) {
    const dx = tx - from.x;
    const dy = ty - from.y;
    const d = Math.hypot(dx, dy) || 1;
    match.ball.vx = (dx / d) * speed;
    match.ball.vy = (dy / d) * speed;
    match.ball.owner = null;
    match.ball.passTarget = null;
    match.ball.lastTouch = from.team;
    if (shooter) match.ball.lastShooter = shooter;
    if (passer) match.ball.lastPasser = passer;
    match.ball.x = from.x + (dx / d) * 14;
    match.ball.y = from.y + (dy / d) * 14;
  }

  function shoot(player) {
    const side = match.teams[player.team];
    const goalX = side.attackRight ? PITCH.x + PITCH.width : PITCH.x;
    const cy = goalCentreY();
    // Aim at a corner of the mouth, with error from skill and weather. The error
    // can push the shot wide of the mouth entirely (a miss = goal kick).
    const corner = (rng.next() < 0.5 ? -1 : 1) * (GOAL_MOUTH / 2 - 14);
    const err = (100 - player.sho) * 0.9 + match.weather.passError * 260;
    const ty = clamp(cy + corner + rng.range(-err, err), cy - GOAL_MOUTH / 2 - 46, cy + GOAL_MOUTH / 2 + 46);
    const speed = 500 + player.sho * 2.4;
    match.stats[player.team].shots += 1;
    const onTarget = Math.abs(ty - cy) <= GOAL_MOUTH / 2 - 4;
    if (onTarget) match.stats[player.team].onTarget += 1;
    kickBall(player, goalX, ty, speed, { shooter: player });
    return true;
  }

  function passTo(passer, target) {
    const leadX = clamp(target.x + target.vx * 0.25, PITCH.x + 10, PITCH.x + PITCH.width - 10);
    const leadY = clamp(target.y + target.vy * 0.25, PITCH.y + 10, PITCH.y + PITCH.height - 10);
    const err = match.weather.passError * 220;
    const speed = 400 + dist(passer.x, passer.y, leadX, leadY) * 0.55;
    kickBall(passer, leadX + rng.range(-err, err), leadY + rng.range(-err, err), speed, { passer });
    match.ball.passTarget = target;
    match.stats[passer.team].passes += 1;
    return true;
  }

  function bestPassTarget(passer) {
    const side = match.teams[passer.team];
    let best = null;
    let bestScore = -Infinity;
    for (const mate of side.players) {
      if (!mate.onPitch || mate === passer || mate.isGK) continue;
      const forward = side.attackRight ? mate.x - passer.x : passer.x - mate.x;
      const openness = 220 - nearestOpponentDist(mate.x, mate.y, passer.team);
      const score = forward * 0.9 + openness + rng.range(0, 60);
      if (score > bestScore) { bestScore = score; best = mate; }
    }
    return best;
  }

  function nearestOpponentDist(x, y, teamIdx) {
    let bestD = Infinity;
    for (const p of match.teams[1 - teamIdx].players) {
      if (!p.onPitch) continue;
      bestD = Math.min(bestD, dist(p.x, p.y, x, y));
    }
    return bestD;
  }

  function doGoal(scorerTeam) {
    const side = match.teams[scorerTeam];
    side.score += 1;
    // Credit the goal: the shooter first, else the passer (a pass that rolls in is
    // still their goal), else the nearest player of the scoring team. Every goal
    // gets a scorer — the full-time screen and the cup's Golden Boot depend on it.
    const shooter = match.ball.lastShooter
      || match.ball.lastPasser
      || nearestPlayer(scorerTeam, match.ball.x, match.ball.y);
    const passer = match.ball.lastPasser && match.ball.lastPasser !== shooter ? match.ball.lastPasser : null;
    if (shooter) {
      shooter.goals += 1;
      match.scorers.push({ player: shooter, team: scorerTeam, min: Math.floor(match.minute), assist: passer });
      if (passer) passer.assists += 1;
    }
    const name = shooter ? shooter.name : side.cfg.short;
    logEvent(Math.floor(match.minute), `GOAL ${Math.floor(match.minute)}′ — ${name} (${side.cfg.short})`, 'goal');
    match.phase = 'celebrate';
    match.phaseTimer = 2.6;
    match.celebration = { team: scorerTeam, scorer: shooter, min: Math.floor(match.minute) };
    return EVENT_GOAL;
  }

  function doSave(gk) {
    match.stats[gk.team].saves += 1;
    const speed = 260 + rng.range(0, 120);
    // Most saves parry the ball back into play; sometimes the keeper can only
    // palm it behind for a corner (last touch: the keeper's team).
    if (rng.next() < 0.35) {
      const towardLine = gk.team === 0 ? -1 : 1;
      const cy = goalCentreY();
      const towardCorner = match.ball.y < cy ? -1 : 1;
      match.ball.vx = towardLine * speed * 0.5;
      match.ball.vy = towardCorner * speed * (0.9 + rng.next() * 0.4);
    } else {
      const ang = rng.range(-0.9, 0.9);
      match.ball.vx = Math.cos(ang) * speed * (gk.team === 0 ? 1 : -1);
      match.ball.vy = Math.sin(ang) * speed;
    }
    match.ball.owner = null;
    match.ball.lastShooter = null;
    // The keeper touched it last: if it runs behind, that is a corner.
    match.ball.lastTouch = gk.team;
    logEvent(Math.floor(match.minute), `SAVE ${Math.floor(match.minute)}′ — ${lastName(gk.name)} denies it`, 'save');
    return EVENT_SAVE;
  }

  function doFoul(offender, victim) {
    const side = match.teams[offender.team];
    match.stats[offender.team].fouls += 1;
    const roll = rng.next();
    let card = null;
    if (roll < 0.05 || (offender.yellow === 1 && roll < 0.45)) card = 'red';
    else if (roll < 0.4) card = 'yellow';
    if (card === 'yellow') {
      offender.yellow += 1;
      if (offender.yellow >= 2) card = 'red';
    }
    let text = `FOUL ${Math.floor(match.minute)}′ — ${lastName(offender.name)} on ${lastName(victim.name)}`;
    if (card === 'yellow') text += ' · YELLOW CARD';
    if (card === 'red') {
      offender.red = 1;
      offender.onPitch = false;
      text += ' · RED CARD — SENT OFF';
    }
    logEvent(Math.floor(match.minute), text, card || 'foul');
    // Free kick: ball to the fouled team's nearest player at the spot.
    match.ball.x = clamp(victim.x, PITCH.x + 20, PITCH.x + PITCH.width - 20);
    match.ball.y = clamp(victim.y, PITCH.y + 20, PITCH.y + PITCH.height - 20);
    match.ball.vx = 0;
    match.ball.vy = 0;
    const taker = nearestPlayer(victim.team, match.ball.x, match.ball.y);
    match.ball.owner = taker;
    match.ball.lastShooter = null;
    match.phase = 'foul';
    match.phaseTimer = 1.4;
    return card ? EVENT_FOUL | EVENT_CARD : EVENT_FOUL;
  }

  function restartOutOfBounds() {
    const b = match.ball;
    const lastTouch = b.lastTouch;
    const other = 1 - lastTouch;
    const cy = goalCentreY();
    if (b.x < PITCH.x || b.x > PITCH.x + PITCH.width) {
      const attackingRight = match.teams[lastTouch].attackRight;
      const crossedRight = b.x > PITCH.x + PITCH.width;
      const wasAttacking = (attackingRight && crossedRight) || (!attackingRight && !crossedRight);
      const inMouth = Math.abs(b.y - cy) <= GOAL_MOUTH / 2;
      if (inMouth) return false; // handled as goal/save before this runs
      if (wasAttacking) {
        // Goal kick: ball to the defending goalkeeper.
        const gk = match.teams[other].players[0];
        match.ball.x = gk.x + (match.teams[other].attackRight ? 26 : -26);
        match.ball.y = gk.y;
        match.ball.vx = 0;
        match.ball.vy = 0;
        match.ball.owner = gk;
        match.ball.lastShooter = null;
      } else {
        // Corner: the attacking team (the side that did NOT touch it last)
        // takes it from the corner arc.
        match.stats[other].corners += 1;
        const cx = crossedRight ? PITCH.x + PITCH.width - 14 : PITCH.x + 14;
        const cy2 = b.y < cy ? PITCH.y + 14 : PITCH.y + PITCH.height - 14;
        match.ball.x = cx;
        match.ball.y = cy2;
        match.ball.vx = 0;
        match.ball.vy = 0;
        const taker = nearestPlayer(other, cx, cy2, { outfieldOnly: true });
        match.ball.owner = taker;
        match.ball.lastShooter = null;
        logEvent(Math.floor(match.minute), `CORNER ${Math.floor(match.minute)}′ — ${match.teams[other].cfg.short}`, 'corner');
      }
    } else {
      // Throw-in to the other team.
      const tx = clamp(b.x, PITCH.x + 14, PITCH.x + PITCH.width - 14);
      const ty = b.y < PITCH.y ? PITCH.y + 14 : PITCH.y + PITCH.height - 14;
      match.ball.x = tx;
      match.ball.y = ty;
      match.ball.vx = 0;
      match.ball.vy = 0;
      const taker = nearestPlayer(other, tx, ty, { outfieldOnly: true });
      match.ball.owner = taker;
      match.ball.lastShooter = null;
    }
    return true;
  }

  function doSub(teamIdx, { auto = false } = {}) {
    const side = match.teams[teamIdx];
    if (side.subsUsed >= SUBS_PER_TEAM || side.bench.length === 0) return false;
    // Most tired outfield player off; best bench player of a matching role on.
    let off = null;
    for (const p of side.players) {
      if (!p.onPitch || p.isGK) continue;
      if (!off || p.stamina < off.stamina) off = p;
    }
    if (!off || off.stamina > 92) return false;
    const roleOrder = off.pos === 'FW' ? ['FW', 'MF', 'DF'] : off.pos === 'DF' ? ['DF', 'MF', 'FW'] : ['MF', 'DF', 'FW'];
    let benchIdx = -1;
    for (const role of roleOrder) {
      benchIdx = side.bench.findIndex((b) => b.pos === role);
      if (benchIdx >= 0) break;
    }
    if (benchIdx < 0) benchIdx = 0;
    const sub = side.bench.splice(benchIdx, 1)[0];
    const formation = FORMATIONS[side.cfg.formation];
    const idx = side.players.indexOf(off);
    const slot = slotPos(formation[idx], side.attackRight);
    const on = {
      ...sub, team: teamIdx, isGK: false, x: slot.x, y: slot.y, homeX: slot.x, homeY: slot.y,
      vx: 0, vy: 0, stamina: 100, onPitch: true, controlled: false, think: 0, moveX: null, moveY: null,
      faceX: side.attackRight ? 1 : -1, faceY: 0,
    };
    side.players[idx] = on;
    side.subsUsed += 1;
    logEvent(
      Math.floor(match.minute),
      `SUB ${Math.floor(match.minute)}′ — ${lastName(off.name)} OFF · ${lastName(sub.name)} ON (${side.cfg.short})${auto ? ' · AUTO' : ''}`,
      'sub',
    );
    return true;
  }

  function movePlayer(p, tx, ty, dt, speedMul = 1) {
    const dx = tx - p.x;
    const dy = ty - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 3) { p.vx *= 0.8; p.vy *= 0.8; return; }
    const staminaFactor = p.stamina < 30 ? 0.8 : 1;
    const speed = (140 + p.spd * 1.15) * match.weather.playerSpeed * staminaFactor * speedMul;
    p.vx = (dx / d) * speed;
    p.vy = (dy / d) * speed;
    p.faceX = dx / d;
    p.faceY = dy / d;
    // Stamina: a constantly sprinting player is spent after ~45 match minutes.
    p.stamina = Math.max(0, p.stamina - dt * (p === match.controlled ? 1.2 : 0.5));
  }

  /** Remember where a player is heading; step() steers them there every frame. */
  function setMove(p, tx, ty, speedMul = 1) {
    p.moveX = tx;
    p.moveY = ty;
    p.moveSpeed = speedMul;
  }

  function aiThink(p, dt) {
    p.think -= dt;
    if (p.think > 0) return;
    p.think = 0.12 + rng.next() * 0.1;
    const side = match.teams[p.team];
    const b = match.ball;
    const hasBall = b.owner === p;
    const teamHasBall = b.owner && b.owner.team === p.team;
    const goalX = side.attackRight ? PITCH.x + PITCH.width : PITCH.x;
    const cy = goalCentreY();

    if (p.isGK) {
      // Stay on the line, track the ball; rush when a fast ball comes in close.
      const lineX = side.attackRight ? PITCH.x + 16 : PITCH.x + PITCH.width - 16;
      let tx = lineX;
      let ty = clamp(b.y, cy - 70, cy + 70);
      if (!b.owner && ballSpeed() > 380 && dist(b.x, b.y, lineX, ty) < 200) {
        tx = b.x;
        ty = b.y;
      }
      setMove(p, tx, ty, 0.9);
      return;
    }

    // The intended receiver of a pass chases the ball down.
    if (!b.owner && b.passTarget === p) {
      setMove(p, b.x + b.vx * 0.2, b.y + b.vy * 0.2, 1.1);
      return;
    }

    if (hasBall) {
      const dGoal = dist(p.x, p.y, goalX, cy);
      const nearestFoe = nearestOpponentDist(p.x, p.y, p.team);
      const shootRange = 300 + p.sho * 0.6;
      if (dGoal < shootRange && rng.next() < 0.16 + (shootRange - dGoal) / shootRange * 0.3) {
        shoot(p);
        return;
      }
      if (nearestFoe < 26 && rng.next() < 0.55) {
        const target = bestPassTarget(p);
        if (target) { passTo(p, target); return; }
      }
      // Dribble toward goal, veering away from the nearest opponent.
      const foe = nearestPlayer(1 - p.team, p.x, p.y);
      let tx = goalX;
      let ty = cy + (p.y - cy) * 0.4;
      if (foe && dist(foe.x, foe.y, p.x, p.y) < 60) {
        ty = p.y + (p.y < foe.y ? -70 : 70);
      }
      setMove(p, tx, ty);
      return;
    }

    if (teamHasBall) {
      // Make yourself available: hold your slot, shifted toward the ball and upfield.
      const shift = side.attackRight ? 0.35 : -0.35;
      const tx = clamp(p.homeX + (b.x - p.homeX) * 0.3 + shift * 40, PITCH.x + 16, PITCH.x + PITCH.width - 16);
      const ty = clamp(p.homeY + (b.y - p.homeY) * 0.35, PITCH.y + 16, PITCH.y + PITCH.height - 16);
      setMove(p, tx, ty, 0.85);
      return;
    }

    // Defending: the two nearest outfielders press, the rest hold shape.
    const dBall = dist(p.x, p.y, b.x, b.y);
    const mates = match.teams[p.team].players
      .filter((q) => q.onPitch && !q.isGK)
      .sort((a, c) => dist(a.x, a.y, b.x, b.y) - dist(c.x, c.y, b.x, b.y));
    const pressing = mates.indexOf(p) < 2;
    if (pressing && dBall < 420) {
      setMove(p, b.x, b.y, 1.05);
    } else {
      const tx = clamp(p.homeX + (b.x - p.homeX) * 0.25, PITCH.x + 16, PITCH.x + PITCH.width - 16);
      const ty = clamp(p.homeY + (b.y - p.homeY) * 0.25, PITCH.y + 16, PITCH.y + PITCH.height - 16);
      setMove(p, tx, ty, 0.85);
    }
  }

  function stepPlayer(p, dt) {
    p.x = clamp(p.x + p.vx * dt, PITCH.x + 8, PITCH.x + PITCH.width - 8);
    p.y = clamp(p.y + p.vy * dt, PITCH.y + 8, PITCH.y + PITCH.height - 8);
    p.vx *= 0.86;
    p.vy *= 0.86;
  }

  function updateControlled() {
    if (match.userTeam === null) {
      match.controlled = null;
      for (const side of match.teams) for (const p of side.players) p.controlled = false;
      return;
    }
    const b = match.ball;
    let next = null;
    if (b.owner && b.owner.team === match.userTeam) {
      next = b.owner;
    } else {
      next = nearestPlayer(match.userTeam, b.x, b.y, { outfieldOnly: true });
    }
    if (match.controlled !== next) {
      if (match.controlled) match.controlled.controlled = false;
      match.controlled = next;
      if (next) next.controlled = true;
    }
  }

  function updateBanner() {
    // The named event banner: pick the latest banner whose minute has passed.
    const banners = [
      { min: 10, text: 'DERBY NIGHT — RIVALRY ×2 · CROWD AT FULL VOICE' },
      { min: 25, text: 'STORM FRONT IN 10′ — WIND GUSTS +18 KM/H · BALL DRIFTS' },
      { min: 40, text: 'GOLDEN BOOT RACE — ASHWORTH 3 · CORONA 3 · TIED AT THE TOP' },
      { min: 60, text: 'TIRED LEGS — STAMINA BELOW 50% · SUBS OPEN · PRESS C' },
      { min: 75, text: 'LATE DRAMA — 15′ LEFT · NEXT GOAL WINS THE CROWD' },
    ];
    for (const banner of banners) {
      if (match.minute >= banner.min && match.bannerShown < banner.min) {
        match.banner = banner;
        match.bannerShown = banner.min;
      }
    }
  }

  resetKickoff(0);
  match.phase = 'kickoff';
  match.phaseTimer = 1.0;

  /** Advance one fixed step. input: { steer, shoot, pass, passTarget, moveTarget, sub }. */
  function step(dt, input = {}) {
    if (match.hold || match.phase === 'fulltime') return 0;
    let events = 0;
    // dt seconds of play = dt * clockRate match minutes (1 min per real second at rate 1).
    match.minute += dt * match.clockRate;
    updateBanner();

    // Storm gusts: a sideways push on the ball that comes and goes.
    if (match.weather.id === 'storm') {
      match.windTimer -= dt;
      if (match.windTimer <= 0) {
        match.windTimer = rng.range(2, 6);
        match.windGust = rng.range(-90, 90);
      }
    }

    if (match.phase === 'kickoff' || match.phase === 'celebrate' || match.phase === 'foul') {
      match.phaseTimer -= dt;
      if (match.phaseTimer <= 0) {
        if (match.phase === 'celebrate') resetKickoff(1 - (match.celebration?.team ?? 0));
        match.phase = 'play';
      }
    }

    if (match.phase === 'halftime') {
      match.phaseTimer -= dt;
      if (match.phaseTimer <= 0) {
        match.half = 2;
        resetKickoff(1 - match.kickoffTeam);
        match.phase = 'kickoff';
        match.phaseTimer = 1.0;
      }
    }

    // Half-time and full-time from the clock.
    if (match.half === 1 && match.minute >= HALF_MINUTES && match.phase === 'play') {
      match.phase = 'halftime';
      match.phaseTimer = 4;
      match.minute = HALF_MINUTES;
      logEvent(45, 'HALF-TIME — Coaches talk, legs rest. Subs open.', 'half');
      for (const side of match.teams) for (const p of side.players) p.stamina = Math.min(100, p.stamina + 12);
      // AI sides use the break to change tired legs.
      doSub(0, { auto: true });
      doSub(1, { auto: true });
      return EVENT_HALF;
    }
    if (match.half === 2 && match.minute >= HALF_MINUTES * 2 + match.stoppage && match.phase === 'play') {
      match.phase = 'fulltime';
      match.minute = HALF_MINUTES * 2 + match.stoppage;
      // Man of the match: goals count most, then assists; a keeper's saves count
      // half a goal each, so a busy keeper does not always beat the scorers.
      let best = null;
      let bestScore = -1;
      for (const side of match.teams) {
        for (const p of side.players) {
          const score = p.goals * 3 + p.assists * 2 + (p.isGK ? match.stats[p.team].saves * 0.5 : 0);
          if (score > bestScore) { bestScore = score; best = p; }
        }
      }
      match.motm = best;
      logEvent(Math.floor(match.minute), 'FULL-TIME — The whistle goes. That is the match.', 'full');
      return EVENT_OVER;
    }

    if (match.phase !== 'play' && match.phase !== 'kickoff') return events;

    updateControlled();
    const ctrl = match.controlled;

    // User input drives the controlled player.
    if (ctrl && input) {
      if (input.sub) {
        if (doSub(match.userTeam)) events |= EVENT_SUB;
      }
      if (input.moveTarget) {
        ctrl.moveX = input.moveTarget.x;
        ctrl.moveY = input.moveTarget.y;
      }
      const steer = input.steer || { x: 0, y: 0 };
      if (steer.x !== 0 || steer.y !== 0) {
        ctrl.moveX = null;
        ctrl.moveY = null;
        movePlayer(ctrl, ctrl.x + steer.x * 60, ctrl.y + steer.y * 60, dt, 1.05);
      } else if (ctrl.moveX !== null) {
        movePlayer(ctrl, ctrl.moveX, ctrl.moveY, dt, 1.0);
        if (dist(ctrl.x, ctrl.y, ctrl.moveX, ctrl.moveY) < 10) { ctrl.moveX = null; ctrl.moveY = null; }
      }
      if (match.ball.owner === ctrl) {
        if (input.shoot) shoot(ctrl);
        else if (input.pass) {
          const target = input.passTarget || bestPassTarget(ctrl);
          if (target) passTo(ctrl, target);
        }
      }
    }

    // AI for everyone else (and everyone, when nobody is user-controlled).
    for (const side of match.teams) {
      for (const p of side.players) {
        if (!p.onPitch || p === ctrl) continue;
        aiThink(p, dt);
      }
    }
    // If the player leaves the controlled player alone for 2 s, the AI takes over
    // moving them (never shooting or passing for them) so the game never stalls.
    if (ctrl) {
      const steer = input.steer || { x: 0, y: 0 };
      if ((steer.x !== 0 || steer.y !== 0) || ctrl.moveX !== null) ctrl.idle = 0;
      else ctrl.idle = (ctrl.idle || 0) + dt;
      if (ctrl.idle > 2) aiThink(ctrl, dt);
    }
    // Steer every player toward their current move target, every frame.
    for (const side of match.teams) {
      for (const p of side.players) {
        if (!p.onPitch || p === ctrl || p.moveX === null) continue;
        movePlayer(p, p.moveX, p.moveY, dt, p.moveSpeed ?? 1);
        if (dist(p.x, p.y, p.moveX, p.moveY) < 8) { p.moveX = null; p.moveY = null; }
      }
    }

    // Move every player.
    for (const side of match.teams) {
      for (const p of side.players) {
        if (p.onPitch) stepPlayer(p, dt);
      }
    }

    // Ball physics.
    const b = match.ball;
    if (b.owner) {
      const o = b.owner;
      b.x = o.x + o.faceX * 14;
      b.y = o.y + o.faceY * 14;
      b.vx = 0;
      b.vy = 0;
      match.stats[o.team].possSec += dt;
      // Tackles: a nearby opponent can win it, or foul trying.
      for (const foe of match.teams[1 - o.team].players) {
        if (!foe.onPitch || foe.isGK) continue;
        if (dist(foe.x, foe.y, b.x, b.y) < TACKLE_R && rng.next() < dt * (0.5 + foe.def / 100) * 1.4) {
          if (rng.next() < 0.12) {
            events |= doFoul(foe, o);
            return events;
          }
          b.owner = foe;
          b.lastTouch = foe.team;
          break;
        }
      }
      // The carrier can be caught from behind by the keeper only inside the box; skip.
    } else {
      const friction = 1 - match.weather.ballFriction * dt * 2.2;
      b.vx *= friction;
      b.vy *= friction;
      // A pass brakes as it reaches its receiver, so it arrives at their feet
      // instead of rolling on into the goal.
      if (b.passTarget && b.passTarget.onPitch && dist(b.x, b.y, b.passTarget.x, b.passTarget.y) < 80) {
        b.vx *= 0.88;
        b.vy *= 0.88;
      }
      if (match.weather.id === 'storm') b.vy += match.windGust * dt * 0.4;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      // Trail for the renderer.
      b.trail.push({ x: b.x, y: b.y });
      if (b.trail.length > 9) b.trail.shift();
      // Goalkeeper save: a fast SHOT near the line, keeper close enough. Passes
      // do not count as saves — the keeper just collects them.
      for (const side of match.teams) {
        const gk = side.players[0];
        if (!gk.onPitch) continue;
        const goalX = side.attackRight ? PITCH.x : PITCH.x + PITCH.width;
        const nearLine = Math.abs(b.x - goalX) < 46;
        const inMouth = Math.abs(b.y - goalCentreY()) <= GOAL_MOUTH / 2 + 10;
        if (nearLine && inMouth && b.lastShooter && ballSpeed() > 300 && dist(gk.x, gk.y, b.x, b.y) < 62) {
          const saveProb = 0.4 + (gk.def / 100) * 0.38;
          if (rng.next() < saveProb) {
            events |= doSave(gk);
            return events;
          }
        }
      }
      // Goal?
      const cy = goalCentreY();
      if (b.x < PITCH.x && Math.abs(b.y - cy) <= GOAL_MOUTH / 2) {
        events |= doGoal(1); // away attacks left... see below
        return events;
      }
      if (b.x > PITCH.x + PITCH.width && Math.abs(b.y - cy) <= GOAL_MOUTH / 2) {
        events |= doGoal(0);
        return events;
      }
      // Out of bounds (not a goal): throw-in, corner or goal kick.
      if (b.x < PITCH.x - 4 || b.x > PITCH.x + PITCH.width + 4 || b.y < PITCH.y - 4 || b.y > PITCH.y + PITCH.height + 4) {
        restartOutOfBounds();
        return events;
      }
      // A loose slow ball is picked up by the nearest player.
      if (ballSpeed() < 150) {
        for (let t = 0; t < 2; t += 1) {
          const near = nearestPlayer(t, b.x, b.y);
          if (near && dist(near.x, near.y, b.x, b.y) < TAKE_R) {
            b.owner = near;
            b.lastTouch = t;
            b.passTarget = null;
            break;
          }
        }
      }
    }

    // Late auto-subs for tired AI legs.
    if (match.minute > 60 && match.minute < 88 && rng.next() < dt * 0.02) {
      if (doSub(0, { auto: true })) events |= EVENT_SUB;
      if (doSub(1, { auto: true })) events |= EVENT_SUB;
    }

    return events;
  }

  return {
    match,
    step,
    shoot,
    passTo,
    bestPassTarget,
    doSub,
    nearestPlayer,
    goalCentreY,
    resetKickoff,
  };
}

// NOTE on goals: home attacks right, so a ball crossing the RIGHT line is a home goal
// (doGoal(0)) and crossing the LEFT line is an away goal (doGoal(1)) — the checks above
// call doGoal(1) for the left line and doGoal(0) for the right line, matching that.

/** Run a match to full-time with no rendering (tournament AI-vs-AI games). */
export function simulateMatch(api, maxSteps = 40000) {
  let events = 0;
  for (let i = 0; i < maxSteps; i += 1) {
    events |= api.step(STEP, {});
    if (api.match.phase === 'fulltime') break;
    // Half-time is timed (4 s of steps); never hold in a fast sim.
    api.match.hold = false;
  }
  return events;
}
