// Tidebreak Tactics — maps, terrain and rosters.
// Terrain letters: . sand   ~ shallow water (cost 2)   C crate cover (-30 to be hit)
//                  H high ground (+2 damage, +10 hit, cost 2)   # reef rock (blocks move + sight)
export const COLS = 12;
export const ROWS = 9;

export const TERRAIN = {
  '.': { name: 'Sand', cost: 1, cover: 0, high: false, blocks: false, fill: '#d9c08a', edge: '#bfa26e' },
  '~': { name: 'Shallows', cost: 2, cover: 0, high: false, blocks: false, fill: '#3e8ea6', edge: '#2f7288' },
  'C': { name: 'Crate cover', cost: 1, cover: 30, high: false, blocks: false, fill: '#c8ab72', edge: '#a98a52' },
  'H': { name: 'High ground', cost: 2, cover: 0, high: true, blocks: false, fill: '#e8d49c', edge: '#c9a94f' },
  '#': { name: 'Reef rock', cost: 99, cover: 0, high: false, blocks: true, fill: '#5d6b73', edge: '#42525a' },
};

// Six player classes: silhouette letter, stats, and one named ability each (Q).
export const CLASSES = {
  vanguard:   { label: 'Vanguard',   glyph: 'V', hp: 30, move: 4, range: 1, dmg: 9,  hit: 90, speed: 6,  color: '#2f6fd0', ability: 'Bulwark',   abilityText: 'Gain 8 shield' },
  lancer:     { label: 'Lancer',     glyph: 'L', hp: 24, move: 5, range: 2, dmg: 8,  hit: 85, speed: 8,  color: '#7a4fd0', ability: 'Pierce',    abilityText: 'Next shot ignores cover' },
  archer:     { label: 'Archer',     glyph: 'A', hp: 18, move: 4, range: 5, dmg: 7,  hit: 80, speed: 7,  color: '#1f9d6b', ability: 'Volley',    abilityText: 'Two shots at -2 damage' },
  tidecaller: { label: 'Tidecaller', glyph: 'T', hp: 20, move: 4, range: 4, dmg: 6,  hit: 85, speed: 5,  color: '#1593a8', ability: 'Mend Tide', abilityText: 'Heal lowest ally +10' },
  sapper:     { label: 'Sapper',     glyph: 'S', hp: 22, move: 4, range: 3, dmg: 6,  hit: 80, speed: 4,  color: '#d07a1f', ability: 'Powder Keg', abilityText: 'Blast: 5 dmg to target + neighbours' },
  scout:      { label: 'Scout',      glyph: 'K', hp: 19, move: 6, range: 3, dmg: 6,  hit: 88, speed: 10, color: '#c23b6e', ability: 'Slip Away', abilityText: '+3 move, refresh move' },
};

export const ENEMY_KINDS = {
  brute:   { label: 'Reef Brute', glyph: 'B', hp: 26, move: 3, range: 1, dmg: 8, hit: 82, speed: 3, color: '#b03a2e' },
  raider:  { label: 'Raider',     glyph: 'R', hp: 18, move: 5, range: 1, dmg: 7, hit: 86, speed: 9, color: '#c0392b' },
  slinger: { label: 'Slinger',    glyph: 'G', hp: 15, move: 4, range: 4, dmg: 6, hit: 78, speed: 6, color: '#922b21' },
  hexer:   { label: 'Hexer',      glyph: 'X', hp: 16, move: 4, range: 4, dmg: 7, hit: 82, speed: 5, color: '#7d2a4e' },
  warden:  { label: 'Warden',     glyph: 'W', hp: 30, move: 3, range: 2, dmg: 7, hit: 84, speed: 2, color: '#8a3324' },
};

// Three maps that end: clear all 8 enemies to sail to the next shore.
export const MAPS = [
  {
    name: 'Map 1/3 — Salt Flat Landing',
    brief: 'Take the crates, hold the dune. High ground +2, flanks +3.',
    rows: [
      '....C...C...',
      '.C....##....',
      '....H....C..',
      '..~~....~~..',
      '.C.~~.HH..C.',
      '....~~......',
      '..C....##.C.',
      '....H.......',
      '.C....C...C.',
    ],
    players: [['vanguard', 1, 4], ['lancer', 2, 6], ['archer', 0, 2], ['tidecaller', 0, 5], ['sapper', 1, 7], ['scout', 2, 3]],
    enemies: [['raider', 9, 2], ['slinger', 10, 1], ['brute', 9, 4], ['slinger', 11, 4], ['raider', 9, 6], ['hexer', 10, 7], ['brute', 10, 5], ['warden', 11, 7]],
  },
  {
    name: 'Map 2/3 — Broken Pier',
    brief: 'The pier splits the field. Shallows cost 2 — flank over the planks.',
    rows: [
      '..C..~~..C..',
      '....H~~.....',
      '.##..~~..##.',
      '.....~~..C..',
      '.C.H.~~.H.C.',
      '.....~~.....',
      '..C..~~..##.',
      '....H~~..C..',
      '.C...~~.....',
    ],
    players: [['vanguard', 1, 4], ['lancer', 2, 2], ['archer', 0, 6], ['tidecaller', 0, 3], ['sapper', 1, 7], ['scout', 3, 5]],
    enemies: [['raider', 8, 2], ['slinger', 10, 1], ['brute', 8, 4], ['hexer', 11, 3], ['raider', 9, 6], ['slinger', 11, 6], ['warden', 10, 4], ['brute', 9, 7]],
  },
  {
    name: 'Map 3/3 — Lighthouse Reef',
    brief: 'Last shore. Rocks break sight lines — preview every shot before you fire.',
    rows: [
      '....#..C....',
      '.C..#....H..',
      '....##......',
      '..H....##.C.',
      '.C..~~......',
      '....~~..#...',
      '..C....##.H.',
      '.H....#.....',
      '....C....C..',
    ],
    players: [['vanguard', 1, 4], ['lancer', 2, 6], ['archer', 0, 2], ['tidecaller', 0, 5], ['sapper', 1, 7], ['scout', 2, 3]],
    enemies: [['warden', 10, 4], ['raider', 9, 2], ['slinger', 11, 1], ['hexer', 10, 6], ['brute', 9, 5], ['raider', 8, 7], ['slinger', 11, 7], ['brute', 10, 3]],
  },
];

export function terrainAt(map, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return TERRAIN['#'];
  return TERRAIN[map.rows[y][x]] || TERRAIN['.'];
}
