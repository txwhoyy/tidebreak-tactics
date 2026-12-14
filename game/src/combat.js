// Tidebreak Tactics — movement reach, line of sight and the damage preview.
// Every shot is previewed before it fires: base damage, high ground +2,
// flank +3, cover -30 hit, and the exact hit chance, all named in the panel.
import { COLS, ROWS, terrainAt } from './maps.js';

export const key = (x, y) => x + ',' + y;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function unitAt(units, x, y) {
  return units.find((u) => u.hp > 0 && u.x === x && u.y === y) || null;
}

// Dijkstra over terrain costs; occupied tiles and reef rock are impassable.
export function reachableTiles(map, units, unit, budget) {
  const seen = new Map([[key(unit.x, unit.y), { x: unit.x, y: unit.y, cost: 0, from: null }]]);
  const queue = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (x < 0 || y < 0 || x >= COLS || y >= ROWS) continue;
      const t = terrainAt(map, x, y);
      if (t.blocks) continue;
      const occ = unitAt(units, x, y);
      if (occ && occ !== unit) continue;
      const cost = cur.cost + t.cost;
      if (cost > budget) continue;
      const k = key(x, y);
      if (!seen.has(k) || seen.get(k).cost > cost) {
        seen.set(k, { x, y, cost, from: key(cur.x, cur.y) });
        queue.push({ x, y, cost });
      }
    }
  }
  seen.delete(key(unit.x, unit.y));
  return seen;
}

// Bresenham sight line; only reef rock breaks it (crates give cover instead).
export function hasLineOfSight(map, a, b) {
  let x = a.x, y = a.y;
  const dx = Math.abs(b.x - x), dy = Math.abs(b.y - y);
  const sx = x < b.x ? 1 : -1, sy = y < b.y ? 1 : -1;
  let err = dx - dy;
  for (let guard = 0; guard < 64; guard++) {
    if (x === b.x && y === b.y) return true;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
    if ((x !== b.x || y !== b.y) && terrainAt(map, x, y).blocks) return false;
  }
  return true;
}

// A flank is a friendly unit standing on the far side of the target.
export function isFlanked(units, attacker, target) {
  const dx = Math.sign(target.x - attacker.x), dy = Math.sign(target.y - attacker.y);
  return units.some((u) => u.hp > 0 && u.side === attacker.side && u !== attacker &&
    Math.abs(u.x - (target.x + dx)) + Math.abs(u.y - (target.y + dy)) <= 1 && dist(u, target) === 1);
}

// The full preview the panel shows before a shot: every modifier named.
export function previewShot(map, units, attacker, target, opts = {}) {
  const from = terrainAt(map, attacker.x, attacker.y);
  const onto = terrainAt(map, target.x, target.y);
  const lines = [];
  let dmg = attacker.dmg + (opts.dmgDelta || 0);
  lines.push(['Base damage', String(dmg)]);
  if (from.high) { dmg += 2; lines.push(['High ground', '+2 dmg, +10 hit']); }
  const flank = isFlanked(units, attacker, target);
  if (flank) { dmg += 3; lines.push(['Flanked!', '+3 dmg']); }
  let hit = attacker.hit + (from.high ? 10 : 0) + (flank ? 10 : 0);
  const cover = opts.ignoreCover ? 0 : onto.cover;
  if (onto.cover && !opts.ignoreCover) lines.push(['Crate cover', '-30 hit']);
  if (onto.cover && opts.ignoreCover) lines.push(['Pierce', 'cover ignored']);
  hit -= cover;
  const range = dist(attacker, target);
  if (range > attacker.range - 1 && attacker.range > 2) { hit -= 10; lines.push(['Long range', '-10 hit']); }
  hit = Math.max(5, Math.min(100, hit));
  const crit = flank ? 25 : 10;
  return { dmg, hit, crit, flank, high: from.high, cover, lines, kills: dmg >= target.hp + (target.shield || 0) };
}

export function applyDamage(target, amount) {
  let left = amount;
  if (target.shield > 0) {
    const soaked = Math.min(target.shield, left);
    target.shield -= soaked;
    left -= soaked;
  }
  target.hp = Math.max(0, target.hp - left);
  return left;
}
