// SOLSTICE CUP — every tuning number, team, formation, weather and stadium in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the window, so no
// rule below depends on the screen size. All counts here are the census the title screen and
// the footer print: 8 teams, 128 players (88 starters + 40 subs), 4 formations, 4 weathers,
// 3 stadiums, 3 skills per player (384 ratings), 3 trophies, 3 medals, 2 modes, 6 sounds.

export const FIELD = { width: 1280, height: 720 };
// The pitch rect the match is played on (panels flank it, nothing overlaps it).
export const PITCH = { x: 212, y: 96, width: 856, height: 560 };
export const GOAL_MOUTH = 132; // goal mouth height, px, centred on the pitch

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;
/** Match minutes per real second at clock speed 1 (a full match lasts 90 s of play). */
export const CLOCK_RATE = 1;
export const HALF_MINUTES = 45;
export const STOPPAGE_MIN = 2;
export const SUBS_PER_TEAM = 3;
export const BENCH_SIZE = 5;

export const PALETTE = {
  backdrop: '#0b1020',
  panel: '#121a2e',
  panelEdge: '#2a3a5c',
  text: '#f2f5fb',
  muted: '#9aa8c4',
  gold: '#f2c94c',
  red: '#ff5a4e',
  green: '#57d977',
  sky: '#4fc3f7',
  amber: '#ff9f2e',
};

/** System font stack only — no webfont, no network. */
export const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

// ---------------------------------------------------------------------------
// Formations: 11 slots each (GK + 10 outfield), in attack-right coordinates.
// x runs 0 (own goal) to 1 (opponent goal), y runs 0 (top) to 1 (bottom).
// Squad order is GK, DFs, MFs, FWs, so slot i matches squad player i.
// ---------------------------------------------------------------------------
export const FORMATIONS = {
  '4-4-2': [
    [0.055, 0.5],
    [0.2, 0.14], [0.2, 0.38], [0.2, 0.62], [0.2, 0.86],
    [0.46, 0.14], [0.46, 0.38], [0.46, 0.62], [0.46, 0.86],
    [0.78, 0.35], [0.78, 0.65],
  ],
  '4-3-3': [
    [0.055, 0.5],
    [0.2, 0.14], [0.2, 0.38], [0.2, 0.62], [0.2, 0.86],
    [0.46, 0.26], [0.46, 0.5], [0.46, 0.74],
    [0.8, 0.2], [0.8, 0.5], [0.8, 0.8],
  ],
  '3-5-2': [
    [0.055, 0.5],
    [0.2, 0.2], [0.2, 0.5], [0.2, 0.8],
    [0.44, 0.12], [0.44, 0.32], [0.46, 0.5], [0.44, 0.68], [0.44, 0.88],
    [0.78, 0.35], [0.78, 0.65],
  ],
  '5-3-2': [
    [0.055, 0.5],
    [0.2, 0.1], [0.2, 0.3], [0.2, 0.5], [0.2, 0.7], [0.2, 0.9],
    [0.46, 0.26], [0.46, 0.5], [0.46, 0.74],
    [0.78, 0.35], [0.78, 0.65],
  ],
};
export const FORMATION_NAMES = Object.keys(FORMATIONS);

// ---------------------------------------------------------------------------
// Weather: each one changes the ball, the players and the picture.
// ---------------------------------------------------------------------------
export const WEATHERS = [
  {
    id: 'sunny', name: 'SUNNY', label: 'CLEAR SKIES · 24°C', temp: 24,
    ballFriction: 0.35, playerSpeed: 1.0, passError: 0.0, wind: 0,
    sky: '#7ec8f2', pitch: '#3a9e4d', mow: '#2f8a42', particle: null,
    note: 'Perfect football weather. The ball runs true.',
  },
  {
    id: 'rain', name: 'RAIN', label: 'RAIN · 14°C · BALL SKIDS', temp: 14,
    ballFriction: 0.16, playerSpeed: 0.96, passError: 0.04, wind: 0,
    sky: '#5d7ea6', pitch: '#2f8f46', mow: '#287c3c', particle: 'rain',
    note: 'Wet grass: the ball skids long, turns go wide.',
  },
  {
    id: 'storm', name: 'STORM', label: 'STORM · WIND +18 KM/H', temp: 11,
    ballFriction: 0.3, playerSpeed: 0.94, passError: 0.08, wind: 18,
    sky: '#4a5568', pitch: '#2c8a44', mow: '#257a3a', particle: 'storm',
    note: 'Gusts push the ball sideways. Aim into the wind.',
  },
  {
    id: 'snow', name: 'SNOW', label: 'SNOW · 2°C · HEAVY PITCH', temp: 2,
    ballFriction: 0.62, playerSpeed: 0.88, passError: 0.05, wind: 0,
    sky: '#aebfd4', pitch: '#5d8a6a', mow: '#527c5f', particle: 'snow',
    note: 'Heavy snow: legs tire fast, the ball dies early.',
  },
];

// ---------------------------------------------------------------------------
// Stadiums: capacity is real in the fiction and printed on the scoreboard.
// ---------------------------------------------------------------------------
export const STADIUMS = [
  {
    id: 'ember', name: 'EMBER PARK', capacity: 18400, flood: '#ffd9a0',
    note: 'Home of the Foxes. Tight ground, loud corners.',
  },
  {
    id: 'harbour', name: 'HARBOUR LIGHTS ARENA', capacity: 32750, flood: '#9fd4ff',
    note: 'Sea air off the stands. The lights hum blue.',
  },
  {
    id: 'mountain', name: 'MOUNTAIN BOWL', capacity: 48120, flood: '#ffffff',
    note: 'The big bowl. Thin air, long shadows, 48,120 voices.',
  },
];

// ---------------------------------------------------------------------------
// Teams. Squad lines: "Name|POS|number|SPD|SHO|DEF" — 11 starters each.
// Ratings are 60–96 and drive speed, shot power and tackling in the sim.
// ---------------------------------------------------------------------------
function squad(lines) {
  return lines.map((line) => {
    const [name, pos, num, spd, sho, def] = line.split('|');
    return { name, pos, num: Number(num), spd: Number(spd), sho: Number(sho), def: Number(def) };
  });
}

export const TEAMS = [
  {
    id: 'fox', name: 'Ember Foxes', short: 'FOX', formation: '4-3-3', stars: 4,
    primary: '#e8452c', secondary: '#ffffff', trim: '#ffb03a',
    motto: 'Burn bright, run late.',
    players: squad([
      'Bram Holloway|GK|1|62|40|88', 'Kit Marlowe|DF|2|78|55|82', 'Dara Quinn|DF|3|76|52|84',
      'Milo Ashford|DF|4|74|58|86', 'Theo Lindqvist|DF|5|80|54|81', 'Jago Ferrell|MF|6|82|68|76',
      'Rory Venn|MF|8|84|72|74', 'Sasha Petrov|MF|10|86|78|70', 'Finn Calloway|FW|7|90|84|58',
      'Leo Ashworth|FW|9|88|92|55', 'Nico Vane|FW|11|92|86|52',
    ]),
  },
  {
    id: 'gul', name: 'Harbour Gulls', short: 'GUL', formation: '4-4-2', stars: 3,
    primary: '#2e9bd6', secondary: '#ffffff', trim: '#bfe6ff',
    motto: 'Ride the wind home.',
    players: squad([
      'Owen Tidewell|GK|1|60|38|84', 'Caspian Rowe|DF|2|76|50|80', 'Hugo Marlin|DF|3|74|48|82',
      'Silas Crane|DF|4|72|52|83', 'Ezra Gulliver|DF|5|78|54|78', 'Pip Anselm|MF|6|82|64|72',
      'Noah Breakwater|MF|7|84|66|70', 'Jude Fairweather|MF|8|80|70|72', 'Amos Kettle|MF|10|78|68|74',
      'Finn Harbormaster|FW|9|86|82|54', 'Kai Shoreline|FW|11|88|80|52',
    ]),
  },
  {
    id: 'wol', name: 'Mountain Wolves', short: 'WOL', formation: '3-5-2', stars: 4,
    primary: '#4a7c59', secondary: '#d8d8d8', trim: '#a8c686',
    motto: 'The pack never walks.',
    players: squad([
      'Aldous Pine|GK|1|61|39|87', 'Ridge Calloway|DF|3|76|50|85', 'Stone Merrick|DF|4|73|52|86',
      'Briar Holt|DF|5|78|55|83', 'Ash Timberline|MF|6|84|66|76', 'Fern Alder|MF|7|86|70|72',
      'Rowan Peak|MF|8|82|72|74', 'Sage Vallejo|MF|10|84|74|70', 'Wolf Garridan|MF|11|88|76|68',
      'Hunter Frost|FW|9|90|88|54', 'Scout Rainer|FW|19|89|84|56',
    ]),
  },
  {
    id: 'fal', name: 'Solar Falcons', short: 'FAL', formation: '4-3-3', stars: 5,
    primary: '#e8a91c', secondary: '#1a1a1a', trim: '#fff3c4',
    motto: 'Fast as light, twice as proud.',
    players: squad([
      'Sol Marchetti|GK|1|64|42|90', 'Ray Delgado|DF|2|82|58|85', 'Luca Brightwell|DF|3|80|56|87',
      'Ivo Sunjata|DF|4|79|60|88', 'Marco Halcyon|DF|5|83|57|84', 'Dario Lumen|MF|6|86|74|78',
      'Felix Aurelio|MF|8|88|78|74', 'Tomas Raynor|MF|10|87|82|72', 'Ezio Solano|FW|7|93|90|58',
      'Dante Corona|FW|9|91|94|55', 'Rico Stellan|FW|11|94|89|54',
    ]),
  },
  {
    id: 'shk', name: 'Coral Sharks', short: 'SHK', formation: '5-3-2', stars: 3,
    primary: '#12a5a0', secondary: '#ff7f6b', trim: '#c8fff8',
    motto: 'Smell blood at eighty minutes.',
    players: squad([
      'Marina Deeps|GK|1|62|40|85', 'Coral Finch|DF|2|77|52|82', 'Reef Santana|DF|3|75|50|84',
      'Tide Kowalski|DF|4|74|54|83', 'Pearl Okafor|DF|5|78|53|81', 'Finn Barracuda|DF|6|76|55|80',
      'Dylan Current|MF|7|83|66|73', 'Wade Undertow|MF|8|82|70|72', 'Brook Laguna|MF|10|84|72|70',
      'Jaws Moreno|FW|9|88|84|55', 'Gill Ferreira|FW|11|87|82|56',
    ]),
  },
  {
    id: 'elh', name: 'Ivory Elephants', short: 'ELH', formation: '4-4-2', stars: 3,
    primary: '#efe7d3', secondary: '#2e6b34', trim: '#c9a227',
    motto: 'Slow to anger, impossible to move.',
    players: squad([
      'Tusk Adeyemi|GK|1|58|38|86', 'Ivory Mensah|DF|2|74|50|84', 'Sable Osei|DF|3|73|52|85',
      'Kofi Bamba|DF|4|72|48|86', 'Zola Nkosi|DF|5|76|54|82', 'Amara Diallo|MF|6|82|68|76',
      'Yusuf Traore|MF|7|84|70|72', 'Nia Kamara|MF|8|81|66|74', 'Chidi Okonkwo|MF|10|83|72|72',
      'Sefu Mbeki|FW|9|86|84|56', 'Kwame Asante|FW|11|88|82|54',
    ]),
  },
  {
    id: 'com', name: 'Crimson Comets', short: 'COM', formation: '3-5-2', stars: 4,
    primary: '#c2183a', secondary: '#ffd166', trim: '#ffffff',
    motto: 'We fall from nowhere, fast.',
    players: squad([
      'Vega Romano|GK|1|63|41|88', 'Comet Alvarez|DF|3|78|56|84', 'Nova Ferreira|DF|4|76|54|86',
      'Lyra Costa|DF|5|80|58|82', 'Orion Hale|MF|6|85|70|74', 'Cassio Vega|MF|7|87|74|72',
      'Anders Meteor|MF|8|84|72|74', 'Stella Rivas|MF|10|86|78|70', 'Halley Duarte|MF|11|88|76|68',
      'Perseus Kane|FW|9|91|90|54', 'Draco Lindt|FW|19|90|86|56',
    ]),
  },
  {
    id: 'dol', name: 'Azure Dolphins', short: 'DOL', formation: '4-3-3', stars: 4,
    primary: '#2456c8', secondary: '#7fe3f0', trim: '#ffffff',
    motto: 'Play beautiful or not at all.',
    players: squad([
      'Marino Costa|GK|1|62|40|87', 'Azul Ferreira|DF|2|79|56|83', 'Caspian Blue|DF|3|77|54|85',
      'Delfino Marino|DF|4|76|52|86', 'Kai Azulay|DF|5|81|57|81', 'Nemo Vasquez|MF|6|85|72|75',
      'Coral Delmar|MF|8|86|76|73', 'Marina Azul|MF|10|87|80|71', 'Splash Moreau|FW|7|92|87|55',
      'Wave Santana|FW|9|90|91|54', 'Surf Delgado|FW|11|93|88|53',
    ]),
  },
];

// Bench pools (deterministic): 5 subs per team are drawn from these names with a seeded
// random pick, so every team fields 16 players (11 starters + 5 subs) = 128 in all.
export const BENCH_FIRST = [
  'Ash', 'Beau', 'Cleo', 'Dax', 'Elif', 'Faye', 'Gus', 'Hana', 'Iker', 'Juno',
  'Kian', 'Lena', 'Milo', 'Nora', 'Otis', 'Pia', 'Quinn', 'Remy', 'Sana', 'Tove',
];
export const BENCH_LAST = [
  'Aldana', 'Berg', 'Costa', 'Duarte', 'Ellis', 'Frost', 'Grange', 'Hale', 'Ivers',
  'Jansen', 'Kaur', 'Lind', 'Marsh', 'Novak', 'Osei', 'Petrov', 'Quill', 'Reyes',
  'Sorensen', 'Voss',
];
export const BENCH_ROLES = ['GK', 'DF', 'MF', 'MF', 'FW'];

// Trophies and medals: the cabinet on the title screen and the trophy screen.
export const TROPHIES = [
  { id: 'cup', name: 'SOLSTICE CUP', note: 'Win the 8-team cup.' },
  { id: 'boot', name: 'GOLDEN BOOT', note: 'Top scorer of the cup.' },
  { id: 'fair', name: 'FAIR PLAY SHIELD', note: 'Fewest cards in the cup.' },
];
export const MEDALS = ['GOLD', 'SILVER', 'BRONZE'];

// Six synthesised sounds — no audio files, all WebAudio.
export const SOUNDS = ['whistle', 'kick', 'pass', 'goal', 'save', 'click'];

// The one rule every screen prints, in one line.
export const RULE_LINE = 'PASS WIDE = SPACE OPENS · SHOOT LOW = BEAT THE KEEPER';
// The system census every screen prints (counts verified in world.js / render.js).
export const CENSUS_LINE =
  '8 TEAMS × 128 PLAYERS · 4 FORMATIONS · 4 WEATHERS · 3 STADIUMS · 384 SKILL RATINGS · 3 TROPHIES · 3 MEDALS · 2 MODES · 6 SOUNDS';

// Named match events the banner can carry (one is always live in a match).
export const EVENT_BANNERS = [
  { min: 10, text: 'DERBY NIGHT — RIVALRY ×2 · CROWD AT FULL VOICE' },
  { min: 25, text: 'STORM FRONT IN 10′ — WIND GUSTS +18 KM/H · BALL DRIFTS' },
  { min: 40, text: 'GOLDEN BOOT RACE — ASHWORTH 3 · CORONA 3 · TIED AT THE TOP' },
  { min: 60, text: 'TIRED LEGS — STAMINA BELOW 50% · SUBS OPEN · PRESS C' },
  { min: 75, text: 'LATE DRAMA — 15′ LEFT · NEXT GOAL WINS THE CROWD' },
];

export const BEST_KEY = 'solstice-cup.best';
export const TROPHY_KEY = 'solstice-cup.trophies';
