// SOLSTICE CUP — drawing only: the view in, pixels out. The 1280x720 playfield is scaled
// to fit the window and centred, the margin filled with the backdrop colour. Every screen
// carries the champion grammar: big progression numbers in the header, 4–6 panels that all
// hold numbers, one named event banner, one rule in one line, and the system-census footer.

import {
  CENSUS_LINE, FIELD, FORMATIONS, GOAL_MOUTH, MEDALS, PALETTE, PITCH, RULE_LINE,
  STADIUMS, TEAMS, TROPHIES, WEATHERS,
} from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_SELECT = 'select';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_HALF = 'half';
export const SCREEN_OVER = 'over';
export const SCREEN_BRACKET = 'bracket';
export const SCREEN_HELP = 'help';

const BALL_R = 7;

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align = 'left', weight = '') {
    const key = `${weight}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? `${weight} ` : ''}${size}px ${'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function rr(x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    context.beginPath();
    context.moveTo(x + rad, y);
    context.arcTo(x + w, y, x + w, y + h, rad);
    context.arcTo(x + w, y + h, x, y + h, rad);
    context.arcTo(x, y + h, x, y, rad);
    context.arcTo(x, y, x + w, y, rad);
    context.closePath();
  }

  function panel(x, y, w, h, fill = 'rgba(10,16,32,0.88)') {
    rr(x, y, w, h, 8);
    context.fillStyle = fill;
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    context.stroke();
  }

  function bar(x, y, w, h, frac, color, bg = '#232c42') {
    rr(x, y, w, h, h / 2);
    context.fillStyle = bg;
    context.fill();
    if (frac > 0) {
      rr(x, y, Math.max(h, w * clamp(frac, 0, 1)), h, h / 2);
      context.fillStyle = color;
      context.fill();
    }
  }

  function stars(n) {
    return '★'.repeat(n) + '☆'.repeat(5 - n);
  }

  function clockText(match) {
    const min = Math.floor(match.minute);
    const half = match.half === 1 ? '1ST HALF' : '2ND HALF';
    if (match.phase === 'fulltime') return 'FT';
    if (match.phase === 'halftime') return 'HT';
    return `${min}′ ${half}`;
  }

  // ---------------------------------------------------------------- pitch ---

  function drawPitch(match) {
    const w = match.weather;
    const px = PITCH.x;
    const py = PITCH.y;
    const pw = PITCH.width;
    const ph = PITCH.height;
    // Mowing stripes.
    const stripes = 10;
    for (let i = 0; i < stripes; i += 1) {
      context.fillStyle = i % 2 === 0 ? w.pitch : w.mow;
      context.fillRect(px + (i * pw) / stripes, py, pw / stripes + 1, ph);
    }
    // Snow dusts the stripes white-ish.
    if (w.id === 'snow') {
      context.fillStyle = 'rgba(230,238,244,0.25)';
      context.fillRect(px, py, pw, ph);
    }
    context.strokeStyle = 'rgba(255,255,255,0.85)';
    context.lineWidth = 2;
    context.strokeRect(px, py, pw, ph);
    // Halfway line + centre circle + spot.
    context.beginPath();
    context.moveTo(px + pw / 2, py);
    context.lineTo(px + pw / 2, py + ph);
    context.stroke();
    context.beginPath();
    context.arc(px + pw / 2, py + ph / 2, 62, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = 'rgba(255,255,255,0.85)';
    context.beginPath();
    context.arc(px + pw / 2, py + ph / 2, 3, 0, Math.PI * 2);
    context.fill();
    // Penalty boxes, six-yard boxes and arcs, both ends.
    for (const side of [0, 1]) {
      const left = side === 0;
      const bx = left ? px : px + pw;
      const dir = left ? 1 : -1;
      context.strokeRect(left ? px : px + pw - 120, py + ph / 2 - 150, 120, 300);
      context.strokeRect(left ? px : px + pw - 48, py + ph / 2 - 78, 48, 156);
      context.beginPath();
      context.arc(bx + dir * 120, py + ph / 2, 62, left ? -Math.PI / 3 : Math.PI * 2 / 3, left ? Math.PI / 3 : Math.PI * 4 / 3);
      context.stroke();
      // Corner arcs.
      for (const cy of [py, py + ph]) {
        context.beginPath();
        context.arc(bx, cy, 12, 0, Math.PI * 2);
        context.stroke();
      }
      // Goal: posts + net, outside the pitch line.
      const gy = py + ph / 2 - GOAL_MOUTH / 2;
      context.fillStyle = 'rgba(255,255,255,0.9)';
      context.fillRect(bx + (left ? -8 : 0), gy - 4, 8, GOAL_MOUTH + 8);
      context.strokeStyle = 'rgba(255,255,255,0.45)';
      context.lineWidth = 1;
      for (let i = 1; i < 5; i += 1) {
        context.beginPath();
        context.moveTo(bx + dir * (i * 4), gy);
        context.lineTo(bx + dir * (i * 4), gy + GOAL_MOUTH);
        context.stroke();
      }
      context.beginPath();
      context.moveTo(bx + dir * 20, gy);
      context.lineTo(bx + dir * 20, gy + GOAL_MOUTH);
      context.stroke();
      context.strokeStyle = 'rgba(255,255,255,0.85)';
      context.lineWidth = 2;
    }
  }

  function drawCrowd(match, time, celebrating) {
    // A strip of supporters above the pitch (hidden while the event banner shows).
    if (match.banner && match.minute < 88) return;
    const y0 = 68;
    for (let i = 0; i < 220; i += 1) {
      const x = PITCH.x + ((i * 97) % PITCH.width);
      const jump = celebrating ? Math.abs(Math.sin(time * 9 + i * 1.7)) * 7 : 0;
      const y = y0 + ((i * 53) % 26) - jump;
      const hue = (i * 47) % 360;
      context.fillStyle = `hsl(${hue}, 55%, ${55 + ((i * 13) % 20)}%)`;
      context.beginPath();
      context.arc(x, y, 3.4, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawWeather(match, time) {
    const w = match.weather;
    if (w.id === 'sunny') return;
    if (w.id === 'rain' || w.id === 'storm') {
      context.strokeStyle = 'rgba(190,215,245,0.5)';
      context.lineWidth = 1;
      for (let i = 0; i < 90; i += 1) {
        const x = (i * 137 + time * (w.id === 'storm' ? 900 : 420)) % (FIELD.width + 40) - 20;
        const y = (i * 211 + time * 900) % FIELD.height;
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(x - (w.id === 'storm' ? 14 : 4), y + 16);
        context.stroke();
      }
    }
    if (w.id === 'snow') {
      context.fillStyle = 'rgba(255,255,255,0.85)';
      for (let i = 0; i < 70; i += 1) {
        const x = (i * 173 + Math.sin(time * 0.7 + i) * 22 + FIELD.width) % FIELD.width;
        const y = (i * 251 + time * 55) % FIELD.height;
        context.beginPath();
        context.arc(x, y, 2.4, 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  function drawPlayers(match, time) {
    for (const side of match.teams) {
      for (const p of side.players) {
        if (!p.onPitch) continue;
        // Shadow.
        context.fillStyle = 'rgba(0,0,0,0.28)';
        context.beginPath();
        context.ellipse(p.x, p.y + 10, 12, 4.5, 0, 0, Math.PI * 2);
        context.fill();
        // Body.
        context.fillStyle = p.isGK ? side.cfg.trim : side.cfg.primary;
        context.beginPath();
        context.arc(p.x, p.y, 11, 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = 'rgba(255,255,255,0.9)';
        context.lineWidth = 1.5;
        context.stroke();
        text(String(p.num), p.x, p.y + 4, 10, '#ffffff', 'center', 'bold');
        // Controlled player: gold ring + name.
        if (p.controlled) {
          const pulse = 2 + Math.sin(time * 6) * 1;
          context.strokeStyle = PALETTE.gold;
          context.lineWidth = 2.5;
          context.beginPath();
          context.arc(p.x, p.y, 15 + pulse, 0, Math.PI * 2);
          context.stroke();
          text(p.name.toUpperCase(), p.x, p.y - 20, 11, PALETTE.gold, 'center', 'bold');
        }
        // Yellow card dot above a booked player.
        if (p.yellow > 0 && !p.controlled) {
          context.fillStyle = PALETTE.gold;
          context.fillRect(p.x - 3, p.y - 22, 6, 8);
        }
      }
    }
  }

  function drawBall(match) {
    const b = match.ball;
    for (let i = 0; i < b.trail.length; i += 1) {
      const t = b.trail[i];
      const alpha = (i / b.trail.length) * 0.35;
      context.fillStyle = `rgba(255,255,255,${alpha})`;
      context.beginPath();
      context.arc(t.x, t.y, 3 + i * 0.4, 0, Math.PI * 2);
      context.fill();
    }
    context.fillStyle = 'rgba(0,0,0,0.3)';
    context.beginPath();
    context.ellipse(b.x, b.y + 8, 8, 3, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#ffffff';
    context.beginPath();
    context.arc(b.x, b.y, BALL_R, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#222';
    context.lineWidth = 1;
    context.stroke();
    context.fillStyle = '#222';
    context.beginPath();
    context.arc(b.x - 1, b.y - 1, 2.4, 0, Math.PI * 2);
    context.fill();
  }

  function drawConfetti(confetti) {
    for (const c of confetti) {
      context.fillStyle = c.color;
      context.save();
      context.translate(c.x, c.y);
      context.rotate(c.rot);
      context.fillRect(-3, -2, 6, 4);
      context.restore();
    }
  }

  // ------------------------------------------------------------------- HUD ---

  function drawTopBar(match, modeLabel) {
    panel(8, 6, 1264, 56, 'rgba(10,16,32,0.92)');
    text('SOLSTICE CUP', 22, 30, 20, PALETTE.gold, 'left', 'bold');
    text(`${match.stadium.name} · ${match.attendance.toLocaleString('en-US')} IN`, 200, 30, 14, PALETTE.muted);
    text(`${match.weather.name} ${match.weather.temp}°C`, FIELD.width - 200, 30, 14, PALETTE.sky, 'right', 'bold');
    text(modeLabel, FIELD.width - 22, 30, 14, PALETTE.muted, 'right');
    // Scoreboard, centred: clock on its own line above the score, never over it.
    const home = match.teams[0];
    const away = match.teams[1];
    const cx = FIELD.width / 2;
    text(clockText(match), cx, 24, 12, PALETTE.muted, 'center', 'bold');
    text(home.cfg.short, cx - 108, 54, 24, home.cfg.primary === '#efe7d3' ? '#ffffff' : home.cfg.primary, 'right', 'bold');
    text(`${home.score} — ${away.score}`, cx, 56, 32, PALETTE.text, 'center', 'bold');
    text(away.cfg.short, cx + 108, 54, 24, away.cfg.primary, 'left', 'bold');
  }

  function drawBanner(match) {
    if (!match.banner || match.phase === 'fulltime') return;
    const y = 66;
    rr(320, y, 640, 28, 6);
    context.fillStyle = 'rgba(255,159,46,0.92)';
    context.fill();
    text(match.banner.text, FIELD.width / 2, y + 19, 14, '#1a1206', 'center', 'bold');
  }

  function drawStatsPanel(match) {
    const x = 8;
    const y = 96;
    const w = 196;
    const h = 226;
    panel(x, y, w, h);
    text('MATCH STATS', x + 12, y + 22, 13, PALETTE.muted, 'left', 'bold');
    const s0 = match.stats[0];
    const s1 = match.stats[1];
    const poss0 = s0.possSec + s1.possSec > 0 ? s0.possSec / (s0.possSec + s1.possSec) : 0.5;
    text('POSSESSION', x + 12, y + 48, 12, PALETTE.text);
    text(`${Math.round(poss0 * 100)}% — ${Math.round((1 - poss0) * 100)}%`, x + w - 12, y + 48, 12, PALETTE.text, 'right', 'bold');
    bar(x + 12, y + 56, w - 24, 8, poss0, match.teams[0].cfg.primary);
    const rows = [
      ['SHOTS', s0.shots, s1.shots],
      ['ON TARGET', s0.onTarget, s1.onTarget],
      ['PASSES', s0.passes, s1.passes],
      ['FOULS', s0.fouls, s1.fouls],
      ['CORNERS', s0.corners, s1.corners],
      ['SAVES', s0.saves, s1.saves],
    ];
    rows.forEach(([label, a, b], i) => {
      const ry = y + 84 + i * 22;
      text(label, x + 12, ry, 12, PALETTE.muted);
      text(`${a} — ${b}`, x + w - 12, ry, 12, PALETTE.text, 'right', 'bold');
    });
  }

  function drawPlayerCard(match) {
    const x = 1076;
    const y = 96;
    const w = 196;
    const h = 226;
    panel(x, y, w, h);
    text('PLAYER CARD', x + 12, y + 22, 13, PALETTE.muted, 'left', 'bold');
    const p = match.controlled
      || match.teams[0].players.find((q) => q.pos === 'FW' && q.onPitch)
      || match.teams[0].players[0];
    if (!p) return;
    const team = match.teams[p.team];
    text(`${p.name.toUpperCase()}`, x + 12, y + 48, 15, PALETTE.text, 'left', 'bold');
    text(`#${p.num} · ${p.pos} · ${team.cfg.short}`, x + 12, y + 68, 12, PALETTE.muted);
    const skills = [
      ['SPD', p.spd, PALETTE.sky],
      ['SHO', p.sho, PALETTE.gold],
      ['DEF', p.def, PALETTE.green],
    ];
    skills.forEach(([label, val, color], i) => {
      const ry = y + 92 + i * 26;
      text(label, x + 12, ry, 12, PALETTE.text, 'left', 'bold');
      bar(x + 52, ry - 10, w - 92, 10, val / 100, color);
      text(String(val), x + w - 12, ry, 12, PALETTE.text, 'right', 'bold');
    });
    text('STAMINA', x + 12, y + 176, 12, PALETTE.text, 'left', 'bold');
    bar(x + 76, y + 166, w - 116, 10, p.stamina / 100, p.stamina < 30 ? PALETTE.red : PALETTE.green);
    text(`${Math.round(p.stamina)}%`, x + w - 12, y + 176, 12, PALETTE.text, 'right', 'bold');
    text(`GOALS ${p.goals} · ASSISTS ${p.assists}${p.yellow ? ` · 🟨 ${p.yellow}` : ''}`, x + 12, y + 204, 12, PALETTE.muted);
  }

  function drawFeed(match) {
    const x = 8;
    const y = 332;
    const w = 196;
    const h = 324;
    panel(x, y, w, h);
    text('EVENT FEED', x + 12, y + 22, 13, PALETTE.muted, 'left', 'bold');
    const events = match.events.slice(-9);
    events.forEach((ev, i) => {
      const ey = y + 48 + i * 30;
      const color = ev.kind === 'goal' ? PALETTE.gold : ev.kind === 'red' ? PALETTE.red
        : ev.kind === 'yellow' || ev.kind === 'card' ? PALETTE.amber
        : ev.kind === 'save' ? PALETTE.sky : PALETTE.muted;
      context.fillStyle = color;
      context.beginPath();
      context.arc(x + 16, ey - 4, 4, 0, Math.PI * 2);
      context.fill();
      const short = ev.text.length > 30 ? ev.text.slice(0, 29) + '…' : ev.text;
      text(short, x + 28, ey, 11, PALETTE.text);
    });
    if (events.length === 0) text('Kick-off — no events yet.', x + 12, y + 48, 12, PALETTE.muted);
    text('SUBS', x + 12, y + h - 34, 12, PALETTE.muted);
    text(`${match.teams[0].cfg.short} ${match.teams[0].subsUsed}/3 · ${match.teams[1].cfg.short} ${match.teams[1].subsUsed}/3`, x + 12, y + h - 14, 12, PALETTE.text, 'left', 'bold');
  }

  function drawSideTable(match, table) {
    const x = 1076;
    const y = 332;
    const w = 196;
    const h = 324;
    panel(x, y, w, h);
    text(table.title, x + 12, y + 22, 13, PALETTE.muted, 'left', 'bold');
    table.rows.forEach((row, i) => {
      const ry = y + 48 + i * 26;
      text(row[0], x + 12, ry, 12, PALETTE.text, 'left', 'bold');
      text(row[1], x + w - 12, ry, 12, PALETTE.text, 'right');
    });
    if (table.rows.length === 0) text('No goals yet.', x + 12, y + 48, 12, PALETTE.muted);
    text(table.footer, x + 12, y + h - 14, 11, PALETTE.muted);
  }

  function drawFooter() {
    text(CENSUS_LINE, FIELD.width / 2, 684, 13, PALETTE.muted, 'center');
    text(RULE_LINE, FIELD.width / 2, 706, 13, PALETTE.gold, 'center', 'bold');
  }

  function drawGoalFlash(match) {
    if (match.phase !== 'celebrate' || !match.celebration) return;
    const c = match.celebration;
    const scorer = c.scorer ? c.scorer.name.toUpperCase() : match.teams[c.team].cfg.short;
    panel(390, 250, 500, 130, 'rgba(10,16,32,0.92)');
    text('GOAL!', FIELD.width / 2, 300, 44, PALETTE.gold, 'center', 'bold');
    text(`${scorer} · ${c.min}′`, FIELD.width / 2, 332, 20, PALETTE.text, 'center', 'bold');
    text(`${match.teams[0].cfg.short} ${match.teams[0].score} — ${match.teams[1].score} ${match.teams[1].cfg.short}`, FIELD.width / 2, 360, 16, PALETTE.muted, 'center');
  }

  // -------------------------------------------------------------- screens ---

  function drawTitle(view) {
    context.fillStyle = '#0b1020';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Floodlight glow + sun emblem.
    const glow = context.createRadialGradient(640, 150, 10, 640, 150, 260);
    glow.addColorStop(0, 'rgba(242,201,76,0.35)');
    glow.addColorStop(1, 'rgba(242,201,76,0)');
    context.fillStyle = glow;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.gold;
    context.beginPath();
    context.arc(640, 150, 44, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.gold;
    context.lineWidth = 5;
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2;
      context.beginPath();
      context.moveTo(640 + Math.cos(a) * 56, 150 + Math.sin(a) * 56);
      context.lineTo(640 + Math.cos(a) * 74, 150 + Math.sin(a) * 74);
      context.stroke();
    }
    text('SOLSTICE CUP', FIELD.width / 2, 300, 72, PALETTE.text, 'center', 'bold');
    text('8 TEAMS · 128 PLAYERS · ONE CUP · 2 × 45 MINUTES', FIELD.width / 2, 336, 18, PALETTE.gold, 'center', 'bold');
    text(CENSUS_LINE, FIELD.width / 2, 366, 13, PALETTE.muted, 'center');
    // Trophy cabinet.
    const earned = view.trophies || {};
    TROPHIES.forEach((t, i) => {
      const x = 340 + i * 200;
      panel(x, 396, 180, 84, earned[t.id] ? 'rgba(242,201,76,0.16)' : 'rgba(10,16,32,0.88)');
      text(earned[t.id] ? '🏆' : '·', x + 90, 432, 26, earned[t.id] ? PALETTE.gold : PALETTE.muted, 'center');
      text(t.name, x + 90, 458, 13, earned[t.id] ? PALETTE.gold : PALETTE.muted, 'center', 'bold');
      text(t.note, x + 90, 474, 10, PALETTE.muted, 'center');
    });
    // Menu.
    const items = ['KICK-OFF — ONE MATCH', 'CUP TOURNAMENT — 8 TEAMS', 'HOW TO PLAY'];
    items.forEach((label, i) => {
      const y = 516 + i * 44;
      const selected = view.menuIndex === i;
      if (selected) {
        rr(440, y - 26, 400, 36, 8);
        context.fillStyle = 'rgba(242,201,76,0.18)';
        context.fill();
        context.strokeStyle = PALETTE.gold;
        context.lineWidth = 1.5;
        context.stroke();
      }
      text(`${selected ? '▶ ' : '   '}${label}`, FIELD.width / 2, y, 18, selected ? PALETTE.gold : PALETTE.text, 'center', selected ? 'bold' : '');
    });
    text('WASD / ARROWS move · SPACE shoot · X pass · C substitute · CLICK a teammate to pass · P pause · M mute', FIELD.width / 2, 668, 13, PALETTE.muted, 'center');
    text(RULE_LINE, FIELD.width / 2, 692, 13, PALETTE.gold, 'center', 'bold');
  }

  function drawHelp() {
    panel(140, 60, 1000, 600, 'rgba(10,16,32,0.96)');
    text('HOW TO PLAY', FIELD.width / 2, 110, 34, PALETTE.gold, 'center', 'bold');
    const lines = [
      ['KEYBOARD', 'WASD or ARROW KEYS — run with the ringed player'],
      ['', 'SPACE — shoot at the goal (aims at a corner)'],
      ['', 'X — pass to the best-placed teammate'],
      ['', 'C — substitute your most tired player (3 per match)'],
      ['', 'P — pause · M — mute · ENTER — confirm'],
      ['MOUSE', 'CLICK a teammate — pass the ball to them'],
      ['', 'CLICK the opponent goal — shoot'],
      ['', 'CLICK anywhere else — send your player there'],
      ['', 'CLICK every menu button — it all works by mouse too'],
      ['THE MATCH', '2 × 45 minutes · 1 real second = 1 match minute'],
      ['', 'Goals, assists, fouls, yellow/red cards, corners,'],
      ['', 'substitutions and stamina all count. Win the cup'],
      ['', 'to lift the Solstice Cup, the Golden Boot and the'],
      ['', 'Fair Play Shield. Weather changes the ball: rain'],
      ['', 'skids it, storm wind pushes it, snow slows it.'],
    ];
    lines.forEach(([head, line], i) => {
      const y = 146 + i * 30;
      if (head) text(head, 200, y, 15, PALETTE.gold, 'left', 'bold');
      text(line, head ? 360 : 200, y, 15, PALETTE.text);
    });
    text('Press ESC / click BACK to return', FIELD.width / 2, 628, 14, PALETTE.muted, 'center');
  }

  function drawSelect(view) {
    context.fillStyle = '#0b1020';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    text('PICK YOUR TEAM', FIELD.width / 2, 44, 30, PALETTE.text, 'center', 'bold');
    text(`${view.mode === 'cup' ? 'CUP TOURNAMENT — WIN 3 KNOCKOUT ROUNDS' : 'KICK-OFF — ONE MATCH, 2 × 45 MINUTES'}`, FIELD.width / 2, 70, 14, PALETTE.gold, 'center', 'bold');
    // Team cards: 4 columns x 2 rows.
    const cw = 292;
    const ch = 148;
    const gx = 40;
    const gy = 92;
    TEAMS.forEach((team, i) => {
      const col = i % 4;
      const row = Math.floor(i / 4);
      const x = gx + col * (cw + 12);
      const y = gy + row * (ch + 12);
      const selected = view.sel.teamIdx === i;
      panel(x, y, cw, ch, selected ? 'rgba(242,201,76,0.14)' : 'rgba(18,26,46,0.92)');
      if (selected) {
        context.strokeStyle = PALETTE.gold;
        context.lineWidth = 2.5;
        rr(x, y, cw, ch, 8);
        context.stroke();
      }
      context.fillStyle = team.primary;
      context.fillRect(x, y, cw, 10);
      text(team.name.toUpperCase(), x + 14, y + 38, 19, PALETTE.text, 'left', 'bold');
      text(team.short, x + cw - 14, y + 38, 19, team.primary === '#efe7d3' ? '#ffffff' : team.primary, 'right', 'bold');
      text(`${team.formation} · ${stars(team.stars)}`, x + 14, y + 64, 13, PALETTE.muted);
      const top = [...team.players].sort((a, b) => b.sho - a.sho)[0];
      text(`TOP: ${top.name} · SHO ${top.sho}`, x + 14, y + 88, 13, PALETTE.text);
      const avg = Math.round(team.players.reduce((s, p) => s + p.spd + p.sho + p.def, 0) / (team.players.length * 3));
      text(`SQUAD ${avg} · 11 + 5 SUBS`, x + 14, y + 112, 12, PALETTE.muted);
      text(`“${team.motto}”`, x + 14, y + 134, 11, PALETTE.muted);
    });
    // Stadium picker.
    text('STADIUM', 40, 446, 14, PALETTE.muted, 'left', 'bold');
    STADIUMS.forEach((st, i) => {
      const x = 40 + i * 308;
      const selected = view.sel.stadiumIdx === i;
      panel(x, 456, 296, 56, selected ? 'rgba(79,195,247,0.16)' : 'rgba(18,26,46,0.92)');
      if (selected) {
        context.strokeStyle = PALETTE.sky;
        context.lineWidth = 2;
        rr(x, 456, 296, 56, 8);
        context.stroke();
      }
      text(st.name, x + 14, 480, 15, PALETTE.text, 'left', 'bold');
      text(`${st.capacity.toLocaleString('en-US')} SEATS`, x + 282, 480, 12, PALETTE.muted, 'right');
      text(st.note, x + 14, 500, 11, PALETTE.muted);
    });
    // Weather picker.
    text('WEATHER', 40, 524, 14, PALETTE.muted, 'left', 'bold');
    WEATHERS.forEach((w, i) => {
      const x = 40 + i * 232;
      const selected = view.sel.weatherIdx === i;
      panel(x, 534, 220, 56, selected ? 'rgba(255,159,46,0.16)' : 'rgba(18,26,46,0.92)');
      if (selected) {
        context.strokeStyle = PALETTE.amber;
        context.lineWidth = 2;
        rr(x, 534, 220, 56, 8);
        context.stroke();
      }
      text(w.name, x + 14, 558, 15, PALETTE.text, 'left', 'bold');
      text(w.label, x + 14, 578, 11, PALETTE.muted);
    });
    // Selected team detail + START button.
    const team = TEAMS[view.sel.teamIdx];
    const top3 = [...team.players].sort((a, b) => (b.sho + b.spd) - (a.sho + a.spd)).slice(0, 3);
    text(
      `${team.name.toUpperCase()} · ${team.formation} · ${stars(team.stars)} · KEY MEN: ${top3.map((p) => `${p.name.split(' ')[0]} ${p.sho}`).join(' · ')}`,
      FIELD.width / 2, 612, 14, PALETTE.text, 'center',
    );
    rr(540, 624, 200, 36, 8);
    context.fillStyle = PALETTE.gold;
    context.fill();
    text('▶  START MATCH', FIELD.width / 2, 648, 16, '#1a1206', 'center', 'bold');
    text('CLICK a team, stadium and weather — or press SPACE', FIELD.width / 2, 680, 12, PALETTE.muted, 'center');
    text(CENSUS_LINE, FIELD.width / 2, 702, 12, PALETTE.muted, 'center');
  }

  function drawBracket(view) {
    context.fillStyle = '#0b1020';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    text('SOLSTICE CUP — BRACKET', FIELD.width / 2, 48, 30, PALETTE.text, 'center', 'bold');
    const t = view.tournament;
    const rounds = [
      { name: 'QUARTER-FINALS', ties: t.qf, x: 60 },
      { name: 'SEMI-FINALS', ties: t.sf, x: 480 },
      { name: 'FINAL', ties: t.f, x: 900 },
    ];
    rounds.forEach((round) => {
      text(round.name, round.x + 150, 92, 15, PALETTE.gold, 'center', 'bold');
      round.ties.forEach((tie, i) => {
        const y = 120 + i * 130;
        panel(round.x, y, 300, 104);
        const a = tie.a;
        const b = tie.b;
        const done = tie.played;
        text(a ? a.cfg.short : '???', round.x + 14, y + 30, 16, a && a.cfg.short === TEAMS[view.sel.teamIdx].short ? PALETTE.gold : PALETTE.text, 'left', 'bold');
        text(b ? b.cfg.short : '???', round.x + 14, y + 58, 16, b && b.cfg.short === TEAMS[view.sel.teamIdx].short ? PALETTE.gold : PALETTE.text, 'left', 'bold');
        text(done ? `${tie.scoreA} — ${tie.scoreB}` : '—', round.x + 286, y + 30, 16, PALETTE.text, 'right', 'bold');
        text(done ? (tie.winner === a ? 'WINNER: ' + a.cfg.short : 'WINNER: ' + b.cfg.short) : tie.note || 'NOT PLAYED', round.x + 14, y + 88, 11, PALETTE.muted);
      });
    });
    const userAlive = t.alive;
    text(
      userAlive ? 'YOUR TEAM IS STILL IN IT — PRESS SPACE TO PLAY THE NEXT ROUND' : 'YOUR CUP RUN IS OVER — PRESS SPACE FOR THE TITLE',
      FIELD.width / 2, 640, 16, PALETTE.gold, 'center', 'bold',
    );
    text(CENSUS_LINE, FIELD.width / 2, 692, 12, PALETTE.muted, 'center');
  }

  function drawHalf(view) {
    const match = view.match;
    panel(340, 180, 600, 320, 'rgba(10,16,32,0.96)');
    text('HALF-TIME', FIELD.width / 2, 232, 36, PALETTE.gold, 'center', 'bold');
    text(`${match.teams[0].cfg.name} ${match.teams[0].score} — ${match.teams[1].score} ${match.teams[1].cfg.name}`, FIELD.width / 2, 276, 22, PALETTE.text, 'center', 'bold');
    text(`POSSESSION ${Math.round((match.stats[0].possSec / Math.max(1, match.stats[0].possSec + match.stats[1].possSec)) * 100)}% — ${Math.round((match.stats[1].possSec / Math.max(1, match.stats[0].possSec + match.stats[1].possSec)) * 100)}%`, FIELD.width / 2, 312, 14, PALETTE.muted, 'center');
    text(`SHOTS ${match.stats[0].shots} — ${match.stats[1].shots} · FOULS ${match.stats[0].fouls} — ${match.stats[1].fouls}`, FIELD.width / 2, 338, 14, PALETTE.muted, 'center');
    const tired = match.teams[match.userTeam ?? 0].players.filter((p) => p.onPitch && p.stamina < 45).length;
    text(tired > 0 ? `${tired} OF YOUR PLAYERS ARE BELOW 45% STAMINA — SUBS ARE OPEN (C)` : 'YOUR SQUAD IS FRESH — NO SUBS NEEDED YET', FIELD.width / 2, 372, 14, PALETTE.text, 'center');
    text('PRESS SPACE TO START THE SECOND HALF', FIELD.width / 2, 452, 16, PALETTE.gold, 'center', 'bold');
  }

  function drawOver(view) {
    const match = view.match;
    const m = match;
    panel(240, 80, 800, 560, 'rgba(10,16,32,0.96)');
    const home = m.teams[0];
    const away = m.teams[1];
    const winner = home.score === away.score ? null : home.score > away.score ? home : away;
    text('FULL-TIME', FIELD.width / 2, 128, 30, PALETTE.gold, 'center', 'bold');
    text(`${home.cfg.name} ${home.score} — ${away.score} ${away.cfg.name}`, FIELD.width / 2, 168, 26, PALETTE.text, 'center', 'bold');
    text(`${m.stadium.name} · ${m.attendance.toLocaleString('en-US')} IN · ${m.weather.name}`, FIELD.width / 2, 194, 13, PALETTE.muted, 'center');
    if (winner) text(`${winner.cfg.name.toUpperCase()} WIN — ${winner.cfg.motto}`, FIELD.width / 2, 222, 15, PALETTE.gold, 'center', 'bold');
    else text('A DRAW — NOTHING SEPARATES THEM', FIELD.width / 2, 222, 15, PALETTE.gold, 'center', 'bold');
    // Scorers.
    text('SCORERS', 280, 258, 13, PALETTE.muted, 'left', 'bold');
    if (m.scorers.length === 0) text('No goals in this one.', 280, 282, 13, PALETTE.text);
    m.scorers.slice(0, 6).forEach((s, i) => {
      text(`${s.min}′ ${s.player.name} (${m.teams[s.team].cfg.short})${s.assist ? ` — assist ${s.assist.name}` : ''}`, 280, 282 + i * 22, 13, PALETTE.text);
    });
    // Stats table.
    text('MATCH STATS', 700, 258, 13, PALETTE.muted, 'left', 'bold');
    const rows = [
      ['SHOTS', m.stats[0].shots, m.stats[1].shots],
      ['ON TARGET', m.stats[0].onTarget, m.stats[1].onTarget],
      ['PASSES', m.stats[0].passes, m.stats[1].passes],
      ['FOULS', m.stats[0].fouls, m.stats[1].fouls],
      ['CORNERS', m.stats[0].corners, m.stats[1].corners],
      ['SAVES', m.stats[0].saves, m.stats[1].saves],
    ];
    rows.forEach(([label, a, b], i) => {
      text(label, 700, 282 + i * 22, 13, PALETTE.muted);
      text(`${a} — ${b}`, 1000, 282 + i * 22, 13, PALETTE.text, 'right', 'bold');
    });
    // Man of the match.
    const motm = m.motm;
    if (motm) {
      text('MAN OF THE MATCH', 280, 430, 13, PALETTE.muted, 'left', 'bold');
      text(`${motm.name} · #${motm.num} ${motm.pos} · ${m.teams[motm.team].cfg.short}`, 280, 456, 16, PALETTE.text, 'left', 'bold');
      text(`GOALS ${motm.goals} · ASSISTS ${motm.assists} · SPD ${motm.spd} SHO ${motm.sho} DEF ${motm.def}`, 280, 480, 13, PALETTE.muted);
    }
    // Trophy.
    if (view.trophyWon) {
      text('🏆', FIELD.width / 2, 540, 40, PALETTE.gold, 'center');
      text(view.trophyWon, FIELD.width / 2, 572, 18, PALETTE.gold, 'center', 'bold');
    }
    text(view.trophyWon ? 'PRESS SPACE — LIFT IT AND CONTINUE' : 'PRESS SPACE — BACK TO THE TITLE', FIELD.width / 2, 612, 15, PALETTE.gold, 'center', 'bold');
  }

  function drawPaused() {
    panel(440, 260, 400, 160, 'rgba(10,16,32,0.95)');
    text('PAUSED', FIELD.width / 2, 316, 34, PALETTE.text, 'center', 'bold');
    text('P / ESC to resume · M to mute', FIELD.width / 2, 352, 14, PALETTE.muted, 'center');
    text(RULE_LINE, FIELD.width / 2, 388, 12, PALETTE.gold, 'center', 'bold');
  }

  function drawPlay(view, time) {
    const match = view.match;
    const celebrating = match.phase === 'celebrate';
    context.fillStyle = '#0b1020';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    drawTopBar(match, view.mode === 'cup' ? 'CUP' : 'KICK-OFF');
    if (match.banner) drawBanner(match);
    else drawCrowd(match, time, celebrating);
    drawPitch(match);
    drawPlayers(match, time);
    drawBall(match);
    drawWeather(match, time);
    drawConfetti(view.confetti || []);
    drawStatsPanel(match);
    drawPlayerCard(match);
    drawFeed(match);
    drawSideTable(match, view.sideTable);
    drawGoalFlash(match);
    drawFooter();
  }

  /** Paint one frame for the given view. */
  function draw(view, time) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    switch (view.screen) {
      case SCREEN_TITLE:
        drawTitle(view);
        break;
      case SCREEN_HELP:
        drawTitle(view);
        drawHelp();
        break;
      case SCREEN_SELECT:
        drawSelect(view);
        break;
      case SCREEN_BRACKET:
        drawBracket(view);
        break;
      case SCREEN_PLAY:
        drawPlay(view, time);
        break;
      case SCREEN_PAUSED:
        drawPlay(view, time);
        drawPaused();
        break;
      case SCREEN_HALF:
        drawPlay(view, time);
        drawHalf(view);
        break;
      case SCREEN_OVER:
        drawPlay(view, time);
        drawConfetti(view.confetti || []);
        drawOver(view);
        break;
      default:
        drawTitle(view);
        break;
    }
  }

  resize();
  window.addEventListener('resize', resize);

  /** Convert canvas-pixel coordinates (as input.js reports them) to logical 1280x720. */
  function toLogical(x, y) {
    return { x: (x - view.x) / view.scale, y: (y - view.y) / view.scale };
  }

  /** Hit-test the title menu (canvas pixels): the menu item index, or -1. */
  function hitTitle(x, y) {
    for (let i = 0; i < 3; i += 1) {
      const top = 516 + i * 44 - 26;
      if (x >= 440 && x <= 840 && y >= top && y <= top + 36) return i;
    }
    return -1;
  }

  /** Hit-test the select screen (canvas pixels). */
  function hitSelect(x, y) {
    const cw = 292;
    const ch = 148;
    for (let i = 0; i < 8; i += 1) {
      const col = i % 4;
      const row = Math.floor(i / 4);
      const cx = 40 + col * (cw + 12);
      const cy = 92 + row * (ch + 12);
      if (x >= cx && x <= cx + cw && y >= cy && y <= cy + ch) return { kind: 'team', index: i };
    }
    for (let i = 0; i < 3; i += 1) {
      const sx = 40 + i * 308;
      if (x >= sx && x <= sx + 296 && y >= 456 && y <= 512) return { kind: 'stadium', index: i };
    }
    for (let i = 0; i < 4; i += 1) {
      const wx = 40 + i * 232;
      if (x >= wx && x <= wx + 220 && y >= 534 && y <= 590) return { kind: 'weather', index: i };
    }
    if (x >= 540 && x <= 740 && y >= 624 && y <= 660) return { kind: 'start' };
    return null;
  }

  return { draw, resize, hitTitle, hitSelect, toLogical };
}
