// Tidebreak Tactics — game state, turn flow and input.
// Six heroes vs eight enemies on three maps that end. Click a unit, click a
// blue tile to move, click a red-ringed enemy to preview the shot (damage,
// hit %, high ground +2, flank +3, cover -30), click again to fire.
import { CLASSES, ENEMY_KINDS, MAPS } from './maps.js';
import { applyDamage, dist, hasLineOfSight, previewShot, reachableTiles, unitAt } from './combat.js';
import { planEnemyMove } from './ai.js';
import { BOARD, BUTTONS, drawGame, tileCenter } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
let rngState = (Number(params.get('seed')) || 7) >>> 0;
function roll() { // seeded, so screenshots and replays are deterministic
  rngState = (rngState + 0x6D2B79F5) >>> 0;
  let t = rngState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

let audio = null, muted = false;
function beep(freq, dur = 0.09, type = 'square') {
  if (muted) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0.05, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur);
    o.connect(g).connect(audio.destination);
    o.start(); o.stop(audio.currentTime + dur);
  } catch { /* sound is decoration */ }
}

const state = {
  mapIndex: 0, map: MAPS[0], units: [], turn: 1, phase: 'player',
  selectedId: null, previewId: null, preview: null, reachable: null, targets: [],
  cursor: { x: 1, y: 4 }, log: [], banner: null, floaters: [], flashId: null, kills: 0,
};
let nextId = 1;

function makeUnit(kind, side, x, y) {
  const base = side === 'player' ? CLASSES[kind] : ENEMY_KINDS[kind];
  return {
    id: nextId++, kind, side, x, y, label: base.label, glyph: base.glyph, color: base.color,
    hp: base.hp, maxHp: base.hp, move: base.move, range: base.range, dmg: base.dmg,
    hit: base.hit, speed: base.speed, ability: base.ability || null, abilityText: base.abilityText || '',
    shield: 0, acted: false, moved: false, cooldown: 0, pierce: false,
  };
}

function setupMap(index) {
  state.mapIndex = index;
  state.map = MAPS[index];
  state.units = [
    ...state.map.players.map(([k, x, y]) => makeUnit(k, 'player', x, y)),
    ...state.map.enemies.map(([k, x, y]) => makeUnit(k, 'enemy', x, y)),
  ];
  state.turn = 1; state.phase = 'player'; state.banner = null;
  state.previewId = null; state.preview = null; state.floaters = [];
  state.log = [`${state.map.name}: 6 heroes vs 8 enemies.`, 'Blue tiles = move. Red rings = in range.'];
  select(state.units.find((u) => u.side === 'player'));
}

const selected = () => state.units.find((u) => u.id === state.selectedId) || null;
const alive = (side) => state.units.filter((u) => u.side === side && u.hp > 0);
function log(line) { state.log.push(line); statusEl.textContent = line; }
function floater(unit, text, color) {
  const c = tileCenter(unit.x, unit.y);
  state.floaters.push({ px: c.px, py: c.py - 26, text, color, life: 1 });
}

function refreshOverlays() {
  const u = selected();
  state.reachable = null; state.targets = [];
  if (!u || u.hp <= 0 || state.phase !== 'player') return;
  if (!u.moved && !u.acted) state.reachable = reachableTiles(state.map, state.units, u, u.move);
  if (!u.acted) {
    state.targets = alive('enemy').filter((e) =>
      dist(u, e) <= u.range && (u.range === 1 || hasLineOfSight(state.map, u, e)));
  }
  if (state.previewId) {
    const t = state.units.find((e) => e.id === state.previewId);
    state.preview = t && t.hp > 0 ? previewShot(state.map, state.units, u, t, { ignoreCover: u.pierce }) : null;
    if (!state.preview) state.previewId = null;
  }
}

function select(unit) {
  if (!unit) return;
  state.selectedId = unit.id;
  state.previewId = null; state.preview = null;
  state.cursor = { x: unit.x, y: unit.y };
  refreshOverlays();
  draw();
}

function checkEnd() {
  if (alive('enemy').length === 0) {
    if (state.mapIndex >= MAPS.length - 1) {
      state.phase = 'campaign';
      state.banner = { title: '🏆 CAMPAIGN WON!', sub: `All 3 shores cleared in ${state.turn} turns · ${alive('player').length}/6 heroes standing`, hint: 'Press R or click Restart to play the campaign again.' };
    } else {
      state.phase = 'won';
      state.banner = { title: '⚓ MAP CLEARED!', sub: `${state.map.name} is yours — ${alive('player').length}/6 heroes standing`, hint: 'Click anywhere (or press Enter) to sail to the next map.' };
    }
    beep(660, 0.18, 'triangle'); setTimeout(() => beep(880, 0.22, 'triangle'), 160);
    refreshOverlays(); draw();
    return true;
  }
  if (alive('player').length === 0) {
    state.phase = 'lost';
    state.banner = { title: '🌊 SQUAD LOST', sub: `The tide takes ${state.map.name} on turn ${state.turn}.`, hint: 'Press R to retry this map — take cover, flank, preview.' };
    refreshOverlays(); draw();
    return true;
  }
  return false;
}

function fireAt(attacker, target, opts = {}) {
  const pv = previewShot(state.map, state.units, attacker, target, opts);
  const hitRoll = Math.floor(roll() * 100) + 1;
  state.flashId = target.id;
  if (hitRoll > pv.hit) {
    const why = pv.cover ? `crate cover ate the shot (${hitRoll} > ${pv.hit}%)` : `rolled ${hitRoll} vs ${pv.hit}%`;
    log(`${attacker.label} MISSES ${target.label} — ${why}.`);
    floater(target, 'MISS', '#ffffff');
    beep(180, 0.12, 'sawtooth');
    return false;
  }
  let dmg = pv.dmg;
  const crit = Math.floor(roll() * 100) + 1 <= pv.crit;
  if (crit) dmg += 4;
  const dealt = applyDamage(target, dmg);
  log(`${attacker.label} hits ${target.label} for ${dmg}${crit ? ' CRIT!' : ''}${pv.flank ? ' (flank +3)' : ''}${pv.high ? ' (high +2)' : ''} — HP ${target.hp}/${target.maxHp}.`);
  floater(target, `-${dmg}${crit ? ' CRIT' : ''}`, crit ? '#ffd23e' : '#ff6b5e');
  beep(crit ? 920 : 520, 0.1);
  if (target.hp <= 0) {
    log(`💀 ${target.label} is down!`);
    floater(target, 'DOWN!', '#ffd23e');
    if (attacker.side === 'player') state.kills++;
  }
  return dealt > 0;
}

function afterAction(unit) {
  unit.acted = true;
  state.previewId = null; state.preview = null;
  if (checkEnd()) return;
  const next = alive('player').find((u) => !u.acted);
  if (next) select(next); else { refreshOverlays(); draw(); }
}

function useAbility() {
  const u = selected();
  if (!u || u.acted || u.cooldown > 0 || state.phase !== 'player') return;
  const target = state.units.find((e) => e.id === state.previewId);
  if (u.kind === 'vanguard') {
    u.shield += 8; u.cooldown = 3;
    log(`🛡 Vanguard Bulwark: +8 shield (now ${u.shield}).`);
    floater(u, '+8 SHIELD', '#7fc4ff'); beep(440, 0.12, 'triangle');
  } else if (u.kind === 'lancer') {
    u.pierce = true; u.cooldown = 3;
    log('🗡 Lancer Pierce: next shot ignores crate cover.');
    floater(u, 'PIERCE!', '#c9a7ff'); beep(700, 0.1);
  } else if (u.kind === 'tidecaller') {
    const hurt = alive('player').sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    hurt.hp = Math.min(hurt.maxHp, hurt.hp + 10); u.cooldown = 3;
    log(`🌊 Mend Tide heals ${hurt.label} +10 (HP ${hurt.hp}/${hurt.maxHp}).`);
    floater(hurt, '+10 HP', '#35d07f'); beep(560, 0.14, 'sine');
  } else if (u.kind === 'scout') {
    u.moved = false; u.cooldown = 3;
    log('💨 Scout Slip Away: move refreshed — reposition for a flank!');
    floater(u, 'SLIP AWAY', '#ff9ec4'); beep(800, 0.08);
  } else if (u.kind === 'archer') {
    if (!target) { log('🏹 Volley needs a target: click a red-ringed enemy first.'); draw(); return; }
    u.cooldown = 3;
    log('🏹 Archer Volley: two shots at -2 damage!');
    fireAt(u, target, { dmgDelta: -2 });
    if (target.hp > 0) fireAt(u, target, { dmgDelta: -2 });
    afterAction(u); return;
  } else if (u.kind === 'sapper') {
    if (!target) { log('🧨 Powder Keg needs a target: click a red-ringed enemy first.'); draw(); return; }
    u.cooldown = 3;
    const blast = alive('enemy').filter((e) => dist(e, target) <= 1);
    log(`🧨 Powder Keg blasts ${blast.length} enemies for 5!`);
    for (const e of blast) { applyDamage(e, 5); floater(e, '-5 BLAST', '#ffb35e'); if (e.hp <= 0) log(`💀 ${e.label} is down!`); }
    beep(120, 0.25, 'sawtooth');
    afterAction(u); return;
  }
  refreshOverlays(); draw();
}

function endTurn() {
  if (state.phase !== 'player') return;
  state.phase = 'enemy';
  state.previewId = null; state.preview = null;
  log(`— Enemy turn ${state.turn}: the Reef crew advances…`);
  refreshOverlays(); draw();
  const queue = alive('enemy').sort((a, b) => b.speed - a.speed);
  let i = 0;
  const step = () => {
    if (checkEnd()) return;
    if (i >= queue.length) {
      state.turn++;
      state.phase = 'player';
      for (const u of alive('player')) { u.acted = false; u.moved = false; u.pierce = false; if (u.cooldown > 0) u.cooldown--; }
      log(`— Your turn ${state.turn}. ${alive('enemy').length} enemies left.`);
      const first = alive('player')[0];
      if (first) select(first); else draw();
      return;
    }
    const enemy = queue[i++];
    if (enemy.hp <= 0) { step(); return; }
    const plan = planEnemyMove(state.map, state.units, enemy);
    enemy.x = plan.tile.x; enemy.y = plan.tile.y;
    state.flashId = enemy.id;
    draw();
    setTimeout(() => {
      if (plan.shot && plan.shot.target.hp > 0) fireAt(enemy, plan.shot.target);
      draw();
      setTimeout(step, 340);
    }, 300);
  };
  setTimeout(step, 420);
}

function clickTile(x, y) {
  if (state.phase === 'won') { setupMap(state.mapIndex + 1); draw(); return; }
  if (state.phase !== 'player') return;
  if (state.banner) state.banner = null;
  state.cursor = { x, y };
  const clicked = unitAt(state.units, x, y);
  const u = selected();
  if (clicked && clicked.side === 'player' && !clicked.acted) { select(clicked); beep(600, 0.05); return; }
  if (clicked && clicked.side === 'enemy' && u && !u.acted) {
    if (state.previewId === clicked.id) { // second click fires the previewed shot
      const ignoreCover = u.pierce;
      u.pierce = false;
      fireAt(u, clicked, { ignoreCover });
      afterAction(u);
      return;
    }
    if (state.targets.includes(clicked)) {
      state.previewId = clicked.id;
      refreshOverlays();
      log(`Preview: ${u.label} → ${clicked.label}: ${state.preview.dmg} dmg, ${state.preview.hit}% hit. Click again to fire.`);
      beep(760, 0.06);
      draw();
      return;
    }
    log(`${clicked.label} is out of ${u.label}'s range (${dist(u, clicked)} > ${u.range}) or sight is blocked by reef rock.`);
    draw();
    return;
  }
  if (u && !u.moved && !u.acted && state.reachable) {
    const dest = state.reachable.get(x + ',' + y);
    if (dest) {
      u.x = x; u.y = y; u.moved = true;
      state.previewId = null; state.preview = null;
      log(`${u.label} moves (cost ${dest.cost}/${u.move}). ${state.targets.length ? '' : ''}Now pick a red-ringed target, or Tab to the next hero.`);
      beep(420, 0.06, 'triangle');
      refreshOverlays(); draw();
      return;
    }
  }
  draw();
}

function canvasPos(evt) {
  const r = canvas.getBoundingClientRect();
  return { px: (evt.clientX - r.left) * (1280 / r.width), py: (evt.clientY - r.top) * (720 / r.height) };
}

canvas.addEventListener('pointerdown', (evt) => {
  const { px, py } = canvasPos(evt);
  for (const b of BUTTONS) {
    if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) {
      if (b.id === 'end') endTurn();
      else if (b.id === 'ability') useAbility();
      else if (b.id === 'restart') { setupMap(state.phase === 'campaign' ? 0 : state.mapIndex); draw(); }
      else if (b.id === 'fire') {
        const t = state.units.find((e) => e.id === state.previewId);
        if (t) clickTile(t.x, t.y);
      }
      return;
    }
  }
  const x = Math.floor((px - BOARD.x) / BOARD.tile);
  const y = Math.floor((py - BOARD.y) / BOARD.tile);
  if (x >= 0 && y >= 0 && x < 12 && y < 9) clickTile(x, y);
  else if (state.phase === 'won') clickTile(0, 0);
});

window.addEventListener('keydown', (evt) => {
  const k = evt.key.toLowerCase();
  if (k === ' ') { evt.preventDefault(); endTurn(); }
  else if (k === 'tab') {
    evt.preventDefault();
    const ready = alive('player').filter((u) => !u.acted);
    const idx = ready.findIndex((u) => u.id === state.selectedId);
    if (ready.length) select(ready[(idx + 1) % ready.length]);
  }
  else if (k === 'q') useAbility();
  else if (k === 'f') { const t = state.units.find((e) => e.id === state.previewId); if (t) clickTile(t.x, t.y); }
  else if (k === 'r') { setupMap(state.phase === 'campaign' ? 0 : state.mapIndex); draw(); }
  else if (k === 'm') { muted = !muted; log(muted ? 'Sound off.' : 'Sound on.'); draw(); }
  else if (k === 'escape') { state.previewId = null; state.preview = null; state.banner = null; refreshOverlays(); draw(); }
  else if (k === 'enter') clickTile(state.cursor.x, state.cursor.y);
  else if (k.startsWith('arrow')) {
    evt.preventDefault();
    const d = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k];
    state.cursor.x = Math.max(0, Math.min(11, state.cursor.x + d[0]));
    state.cursor.y = Math.max(0, Math.min(8, state.cursor.y + d[1]));
    draw();
  }
});

function draw() { drawGame(ctx, state); }
setInterval(() => {
  if (!state.floaters.length) return;
  for (const f of state.floaters) f.life -= 0.04;
  state.floaters = state.floaters.filter((f) => f.life > 0);
  draw();
}, 50);

// Screenshot staging (?shot=start|play|end): real game states, posed mid-battle.
function stageShot(shot) {
  if (shot === 'start') {
    setupMap(0);
    select(state.units.find((u) => u.kind === 'scout'));
    state.banner = {
      title: '🌊 TIDEBREAK TACTICS',
      sub: '6 heroes vs 8 enemies · 3 maps that end · click a blue unit',
      hint: 'High ground +2 · Flanks +3 · Crate cover -30 hit · Preview before every shot',
    };
  } else if (shot === 'play') {
    setupMap(1);
    state.turn = 4;
    const put = (kind, side, x, y, hp) => {
      const u = state.units.find((e) => e.kind === kind && e.side === side && e.hp > 0);
      u.x = x; u.y = y; if (hp) u.hp = hp; return u;
    };
    put('vanguard', 'player', 5, 4, 22).shield = 8;
    put('lancer', 'player', 6, 2, 17);
    const archer = put('archer', 'player', 8, 4, 18); // on the high-ground tile
    put('tidecaller', 'player', 4, 6, 14);
    put('sapper', 'player', 5, 7, 20);
    put('scout', 'player', 10, 4, 13); // far side of the brute = flank
    const brute = put('brute', 'enemy', 9, 4, 12);
    put('raider', 'enemy', 8, 2, 11);
    put('slinger', 'enemy', 10, 1, 15);
    put('hexer', 'enemy', 11, 3, 16);
    put('warden', 'enemy', 10, 5, 24);
    state.units.find((e) => e.kind === 'raider' && e.x === 9).hp = 0;
    state.log = [
      'Archer takes the high ground (+2 dmg, +10 hit).',
      'Scout slips behind the Brute — FLANK +3!',
      'Preview: 12 dmg, 100% hit. Click again to fire.',
    ];
    select(archer);
    state.previewId = brute.id;
    refreshOverlays();
  } else if (shot === 'end') {
    setupMap(2);
    state.turn = 9;
    for (const e of alive('enemy')) e.hp = 0;
    const hurt = [26, 19, 12, 15, 20, 9];
    alive('player').forEach((u, i) => { u.hp = hurt[i]; u.x += 4; });
    state.phase = 'campaign';
    state.banner = {
      title: '🏆 CAMPAIGN WON!',
      sub: 'All 3 shores cleared · 6/6 heroes standing · 24 enemies defeated',
      hint: 'High ground, flanks and previews won the reef. Press R to play again.',
    };
    state.log = ['💀 Warden is down!', '⚓ Lighthouse Reef is yours.', '🏆 Campaign complete — 3/3 maps cleared.'];
    refreshOverlays();
  }
  draw();
}

const shot = params.get('shot');
if (shot) stageShot(shot);
else {
  setupMap(0);
  state.banner = {
    title: '🌊 TIDEBREAK TACTICS',
    sub: '6 heroes vs 8 enemies · 3 maps that end · click a blue unit',
    hint: 'High ground +2 · Flanks +3 · Crate cover -30 hit · Preview before every shot',
  };
  draw();
}
