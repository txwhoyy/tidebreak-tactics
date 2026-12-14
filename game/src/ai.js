// Tidebreak Tactics — the enemy captain.
// Each enemy scores every tile it can reach: a shot it can take (damage and
// kill value), high ground, crate cover, and closing distance — then moves
// and fires, so positioning against it matters every single turn.
import { terrainAt } from './maps.js';
import { dist, hasLineOfSight, previewShot, reachableTiles } from './combat.js';

function bestTargetFrom(map, units, enemy, x, y) {
  const ghost = { ...enemy, x, y };
  let best = null;
  for (const p of units) {
    if (p.side !== 'player' || p.hp <= 0) continue;
    if (dist(ghost, p) > enemy.range) continue;
    if (enemy.range > 1 && !hasLineOfSight(map, ghost, p)) continue;
    const pv = previewShot(map, units, ghost, p);
    const score = pv.dmg * (pv.hit / 100) + (pv.kills ? 14 : 0) + (p.hp <= 8 ? 4 : 0);
    if (!best || score > best.score) best = { target: p, pv, score };
  }
  return best;
}

export function planEnemyMove(map, units, enemy) {
  const tiles = [{ x: enemy.x, y: enemy.y, cost: 0 }, ...reachableTiles(map, units, enemy, enemy.move).values()];
  const players = units.filter((u) => u.side === 'player' && u.hp > 0);
  let best = null;
  for (const tile of tiles) {
    const t = terrainAt(map, tile.x, tile.y);
    const shot = bestTargetFrom(map, units, enemy, tile.x, tile.y);
    const nearest = Math.min(...players.map((p) => dist(tile, p)));
    let score = -nearest * 1.6;
    if (shot) score += 30 + shot.score * 3;
    if (t.high) score += 5;
    if (t.cover) score += 4;
    if (enemy.range > 1 && nearest <= 1) score -= 6; // shooters dislike being pinned
    if (!best || score > best.score) best = { tile, shot, score };
  }
  return best;
}
