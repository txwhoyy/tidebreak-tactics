// Tidebreak Tactics — canvas rendering.
// The board stays readable under every overlay: move tiles are translucent
// blue, targets get a red ring, and the damage preview lives in the panel.
import { COLS, ROWS, terrainAt } from './maps.js';
import { key } from './combat.js';

export const BOARD = { x: 24, y: 92, tile: 64 };
export const BUTTONS = [
  { id: 'ability', label: 'Ability  [Q]', x: 828, y: 470, w: 196, h: 40 },
  { id: 'fire', label: 'FIRE  [F]', x: 1036, y: 470, w: 196, h: 40 },
  { id: 'end', label: 'End Turn  [Space]', x: 828, y: 520, w: 196, h: 44 },
  { id: 'restart', label: 'Restart Map  [R]', x: 1036, y: 520, w: 196, h: 44 },
];
export const tileCenter = (x, y) => ({ px: BOARD.x + x * BOARD.tile + BOARD.tile / 2, py: BOARD.y + y * BOARD.tile + BOARD.tile / 2 });

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawTerrain(ctx, state) {
  const { map } = state;
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const t = terrainAt(map, x, y);
    const px = BOARD.x + x * BOARD.tile, py = BOARD.y + y * BOARD.tile, s = BOARD.tile;
    ctx.fillStyle = (x + y) % 2 ? t.fill : shade(t.fill, -8);
    ctx.fillRect(px, py, s, s);
    ctx.strokeStyle = 'rgba(60,45,20,0.25)';
    ctx.strokeRect(px + 0.5, py + 0.5, s - 1, s - 1);
    const c = tileCenter(x, y);
    if (map.rows[y][x] === '~') {
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2;
      for (const dy of [-12, 2, 16]) {
        ctx.beginPath();
        ctx.arc(c.px - 12, c.py + dy, 9, Math.PI * 0.15, Math.PI * 0.85);
        ctx.arc(c.px + 10, c.py + dy, 9, Math.PI * 0.15, Math.PI * 0.85);
        ctx.stroke();
      }
    } else if (map.rows[y][x] === 'C') {
      ctx.fillStyle = '#9a7434'; ctx.fillRect(c.px - 19, c.py - 15, 38, 32);
      ctx.fillStyle = '#b8893f'; ctx.fillRect(c.px - 19, c.py - 15, 38, 9);
      ctx.strokeStyle = '#6e511f'; ctx.lineWidth = 2;
      ctx.strokeRect(c.px - 19, c.py - 15, 38, 32);
      ctx.beginPath(); ctx.moveTo(c.px - 19, c.py - 15); ctx.lineTo(c.px + 19, c.py + 17);
      ctx.moveTo(c.px + 19, c.py - 15); ctx.lineTo(c.px - 19, c.py + 17); ctx.stroke();
      ctx.fillStyle = '#fff3d6'; ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'center';
      ctx.fillText('COVER', c.px, c.py + 28);
    } else if (map.rows[y][x] === 'H') {
      ctx.fillStyle = 'rgba(146,104,20,0.85)';
      ctx.beginPath(); ctx.moveTo(c.px, c.py - 20); ctx.lineTo(c.px + 17, c.py + 8); ctx.lineTo(c.px - 17, c.py + 8); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#6e511f'; ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'center';
      ctx.fillText('HIGH +2', c.px, c.py + 26);
    } else if (map.rows[y][x] === '#') {
      ctx.fillStyle = '#46565f';
      ctx.beginPath();
      ctx.moveTo(c.px - 24, c.py + 20); ctx.lineTo(c.px - 12, c.py - 16); ctx.lineTo(c.px + 4, c.py - 24);
      ctx.lineTo(c.px + 22, c.py - 4); ctx.lineTo(c.px + 24, c.py + 20); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.moveTo(c.px - 12, c.py - 16); ctx.lineTo(c.px + 4, c.py - 24); ctx.lineTo(c.px + 8, c.py - 2); ctx.lineTo(c.px - 4, c.py + 4); ctx.closePath(); ctx.fill();
    }
  }
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (n & 255) + amt));
  return `rgb(${r},${g},${b})`;
}

function drawOverlays(ctx, state) {
  const s = BOARD.tile;
  if (state.reachable) for (const t of state.reachable.values()) {
    ctx.fillStyle = 'rgba(47,140,255,0.38)';
    ctx.fillRect(BOARD.x + t.x * s + 3, BOARD.y + t.y * s + 3, s - 6, s - 6);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.arc(BOARD.x + t.x * s + s / 2, BOARD.y + t.y * s + s / 2, 4, 0, 7); ctx.fill();
  }
  for (const u of state.targets || []) {
    const c = tileCenter(u.x, u.y);
    ctx.strokeStyle = '#e63b2e'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(c.px, c.py, 27, 0, 7); ctx.stroke();
    ctx.fillStyle = '#e63b2e'; ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('TARGET', c.px, c.py - 32);
  }
  const sel = state.units.find((u) => u.id === state.selectedId);
  if (sel && sel.hp > 0) {
    const c = tileCenter(sel.x, sel.y);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
    ctx.strokeRect(BOARD.x + sel.x * s + 3, BOARD.y + sel.y * s + 3, s - 6, s - 6);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('▼ SELECTED', c.px, BOARD.y + sel.y * s - 4);
  }
  const pv = state.units.find((u) => u.id === state.previewId);
  if (sel && pv && pv.hp > 0) {
    const a = tileCenter(sel.x, sel.y), b = tileCenter(pv.x, pv.y);
    ctx.strokeStyle = 'rgba(230,59,46,0.9)'; ctx.lineWidth = 3; ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.moveTo(a.px, a.py); ctx.lineTo(b.px, b.py); ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(b.px, b.py, 31, 0, 7); ctx.stroke();
  }
  if (state.cursor) {
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2;
    ctx.strokeRect(BOARD.x + state.cursor.x * s + 1, BOARD.y + state.cursor.y * s + 1, s - 2, s - 2);
  }
}

function drawUnit(ctx, u, state) {
  if (u.hp <= 0) {
    const c = tileCenter(u.x, u.y);
    ctx.fillStyle = 'rgba(40,40,40,0.55)'; ctx.font = 'bold 26px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('✕', c.px, c.py + 9);
    return;
  }
  const c = tileCenter(u.x, u.y);
  const done = u.side === 'player' && u.acted;
  ctx.globalAlpha = done ? 0.55 : 1;
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(c.px, c.py + 21, 20, 6, 0, 0, 7); ctx.fill();
  // Distinct silhouette per class: shield, spear, bow-arc, wave, keg, hood.
  ctx.fillStyle = u.color; ctx.strokeStyle = u.side === 'player' ? '#bfe0ff' : '#ffc4b8'; ctx.lineWidth = 3;
  ctx.beginPath();
  if (u.kind === 'vanguard' || u.kind === 'warden') {
    ctx.moveTo(c.px, c.py - 24); ctx.lineTo(c.px + 19, c.py - 15); ctx.lineTo(c.px + 16, c.py + 12);
    ctx.lineTo(c.px, c.py + 24); ctx.lineTo(c.px - 16, c.py + 12); ctx.lineTo(c.px - 19, c.py - 15);
  } else if (u.kind === 'lancer' || u.kind === 'raider') {
    ctx.moveTo(c.px, c.py - 26); ctx.lineTo(c.px + 18, c.py + 18); ctx.lineTo(c.px - 18, c.py + 18);
  } else if (u.kind === 'archer' || u.kind === 'slinger') {
    ctx.arc(c.px, c.py, 21, 0, 7);
  } else if (u.kind === 'sapper' || u.kind === 'brute') {
    ctx.rect(c.px - 19, c.py - 19, 38, 38);
  } else {
    ctx.moveTo(c.px, c.py - 24); ctx.lineTo(c.px + 21, c.py + 4); ctx.lineTo(c.px + 10, c.py + 22);
    ctx.lineTo(c.px - 10, c.py + 22); ctx.lineTo(c.px - 21, c.py + 4);
  }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 21px system-ui'; ctx.textAlign = 'center';
  ctx.fillText(u.glyph, c.px, c.py + 7);
  ctx.globalAlpha = 1;
  // HP bar + numbers, readable at thumbnail size.
  const w = 48, frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillRect(c.px - w / 2, c.py + 24, w, 9);
  ctx.fillStyle = u.side === 'player' ? '#35d07f' : '#e63b2e';
  ctx.fillRect(c.px - w / 2 + 1, c.py + 25, (w - 2) * frac, 7);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 10px system-ui';
  ctx.fillText(`${u.hp}/${u.maxHp}${u.shield ? ' +' + u.shield + '🛡' : ''}`, c.px, c.py + 32);
  if (done) { ctx.fillStyle = '#dff3ff'; ctx.font = 'bold 13px system-ui'; ctx.fillText('✓ done', c.px, c.py - 27); }
  if (state.flashId === u.id) {
    ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(c.px, c.py, 30, 0, 7); ctx.stroke();
  }
}

function drawTopBar(ctx, state) {
  ctx.fillStyle = '#10222f'; ctx.fillRect(0, 0, 1280, 84);
  ctx.fillStyle = '#ffd23e'; ctx.font = 'bold 30px system-ui'; ctx.textAlign = 'left';
  ctx.fillText('🌊 TIDEBREAK TACTICS', 24, 36);
  ctx.fillStyle = '#cfe8f5'; ctx.font = '15px system-ui';
  ctx.fillText(`${state.map.name} · Turn ${state.turn} · ${state.phase === 'player' ? 'YOUR MOVE' : state.phase === 'enemy' ? 'ENEMY TURN…' : ''}`, 24, 62);
  // Turn-order bar: every living unit by speed, blue yours, red theirs.
  ctx.fillStyle = '#8fb8cc'; ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'left';
  ctx.fillText('TURN ORDER (speed)', 560, 22);
  const order = state.units.filter((u) => u.hp > 0).sort((a, b) => b.speed - a.speed);
  order.forEach((u, i) => {
    const x = 560 + i * 50, y = 30;
    ctx.fillStyle = u.color; roundRect(ctx, x, y, 42, 42, 8); ctx.fill();
    ctx.strokeStyle = u.id === state.selectedId ? '#ffffff' : u.side === 'player' ? '#7fc4ff' : '#ff9a8a';
    ctx.lineWidth = u.id === state.selectedId ? 4 : 2; roundRect(ctx, x, y, 42, 42, 8); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 19px system-ui'; ctx.textAlign = 'center';
    ctx.fillText(u.glyph, x + 21, y + 22);
    ctx.font = 'bold 11px system-ui'; ctx.fillText(String(u.hp), x + 21, y + 37);
  });
}

function drawPanel(ctx, state) {
  const x = 812, w = 444;
  ctx.fillStyle = '#132a3a'; roundRect(ctx, x, 92, w, 576, 14); ctx.fill();
  ctx.strokeStyle = '#2c4d63'; ctx.lineWidth = 2; roundRect(ctx, x, 92, w, 576, 14); ctx.stroke();
  const enemies = state.units.filter((u) => u.side === 'enemy' && u.hp > 0).length;
  const heroes = state.units.filter((u) => u.side === 'player' && u.hp > 0).length;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd23e'; ctx.font = 'bold 21px system-ui';
  ctx.fillText(`⚔ Defeat all 8 enemies`, x + 16, 124);
  ctx.fillStyle = '#e8f4fa'; ctx.font = 'bold 18px system-ui';
  ctx.fillText(`Your squad ${heroes}/6    Enemies left ${enemies}/8`, x + 16, 150);
  ctx.fillStyle = '#a9c9da'; ctx.font = '14px system-ui';
  wrapText(ctx, state.map.brief, x + 16, 174, w - 32, 19);

  const sel = state.units.find((u) => u.id === state.selectedId);
  let y = 222;
  if (sel) {
    ctx.fillStyle = sel.color; roundRect(ctx, x + 16, y - 20, 34, 34, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 20px system-ui'; ctx.textAlign = 'center';
    ctx.fillText(sel.glyph, x + 33, y + 4); ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 20px system-ui';
    ctx.fillText(`${sel.label}  HP ${sel.hp}/${sel.maxHp}${sel.shield ? ' +' + sel.shield + ' shield' : ''}`, x + 60, y + 2);
    ctx.fillStyle = '#cfe8f5'; ctx.font = '15px system-ui';
    ctx.fillText(`Move ${sel.move} · Range ${sel.range} · Damage ${sel.dmg} · Hit ${sel.hit}%`, x + 16, y + 28);
    ctx.fillText(`Ability [Q] ${sel.ability || '—'}: ${sel.abilityText || ''}${sel.cooldown ? ` (ready in ${sel.cooldown})` : ''}`, x + 16, y + 50);
    y += 76;
  }
  const pv = state.preview;
  const target = state.units.find((u) => u.id === state.previewId);
  if (pv && target && sel) {
    ctx.fillStyle = '#3a1d16'; roundRect(ctx, x + 16, y - 8, w - 32, 128, 10); ctx.fill();
    ctx.strokeStyle = '#e63b2e'; ctx.lineWidth = 2; roundRect(ctx, x + 16, y - 8, w - 32, 128, 10); ctx.stroke();
    ctx.fillStyle = '#ffb3a7'; ctx.font = 'bold 17px system-ui';
    ctx.fillText(`🎯 PREVIEW: ${sel.label} → ${target.label} (HP ${target.hp})`, x + 28, y + 18);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 22px system-ui';
    ctx.fillText(`${pv.dmg} damage · ${pv.hit}% hit · ${pv.crit}% crit${pv.kills ? ' · KILLS!' : ''}`, x + 28, y + 50);
    ctx.font = '13px system-ui'; ctx.fillStyle = '#f2d7d2';
    wrapText(ctx, pv.lines.map((l) => `${l[0]} ${l[1]}`).join('  ·  '), x + 28, y + 72, w - 56, 17);
    ctx.fillStyle = '#ffd23e'; ctx.font = 'bold 15px system-ui';
    ctx.fillText('Click target again or press F to FIRE — Esc to hold.', x + 28, y + 102);
    y += 140;
  } else {
    ctx.fillStyle = '#9fc3d6'; ctx.font = '15px system-ui';
    wrapText(ctx, 'Click a blue unit → blue tiles are its move. Red-ringed enemies are in range: click one to preview damage before every shot.', x + 16, y + 14, w - 32, 21);
    y += 76;
  }
  for (const b of BUTTONS) {
    const enabled = b.id === 'end' || b.id === 'restart' || (b.id === 'ability' && sel && !sel.acted && !sel.cooldown) || (b.id === 'fire' && pv);
    ctx.fillStyle = b.id === 'fire' && pv ? '#c0392b' : enabled ? '#1f4d6b' : '#1a2f3d';
    roundRect(ctx, b.x, b.y, b.w, b.h, 9); ctx.fill();
    ctx.strokeStyle = enabled ? '#7fc4ff' : '#33505f'; ctx.lineWidth = 2; roundRect(ctx, b.x, b.y, b.w, b.h, 9); ctx.stroke();
    ctx.fillStyle = enabled ? '#ffffff' : '#6f8b99'; ctx.font = 'bold 16px system-ui'; ctx.textAlign = 'center';
    ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 6); ctx.textAlign = 'left';
  }
  ctx.fillStyle = '#8fb8cc'; ctx.font = 'bold 13px system-ui';
  ctx.fillText('BATTLE LOG', x + 16, 592);
  ctx.font = '14px system-ui'; ctx.fillStyle = '#dceef7';
  state.log.slice(-4).forEach((line, i) => ctx.fillText('• ' + line, x + 16, 614 + i * 19));
}

function wrapText(ctx, text, x, y, maxW, lh) {
  const words = text.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    if (ctx.measureText(line + word).width > maxW && line) { ctx.fillText(line, x, yy); yy += lh; line = ''; }
    line += word + ' ';
  }
  if (line) ctx.fillText(line.trim(), x, yy);
  return yy;
}

export function drawGame(ctx, state) {
  ctx.fillStyle = '#0b1620'; ctx.fillRect(0, 0, 1280, 720);
  drawTopBar(ctx, state);
  drawTerrain(ctx, state);
  drawOverlays(ctx, state);
  for (const u of state.units) drawUnit(ctx, u, state);
  drawPanel(ctx, state);
  ctx.fillStyle = '#a9c9da'; ctx.font = '14px system-ui'; ctx.textAlign = 'left';
  ctx.fillText('Click unit → move → click enemy to preview → click again to fire · Tab next unit · Q ability · Space end turn · Arrows+Enter keyboard play · M mute', 24, 700);
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.max(0, f.life);
    ctx.fillStyle = f.color; ctx.font = 'bold 26px system-ui'; ctx.textAlign = 'center';
    ctx.fillText(f.text, f.px, f.py - (1 - f.life) * 44);
    ctx.globalAlpha = 1;
  }
  if (state.banner) {
    ctx.fillStyle = 'rgba(8,20,30,0.72)'; ctx.fillRect(0, 250, 800, 170);
    ctx.fillStyle = '#ffd23e'; ctx.font = 'bold 46px system-ui'; ctx.textAlign = 'center';
    ctx.fillText(state.banner.title, 400, 322);
    ctx.fillStyle = '#e8f4fa'; ctx.font = 'bold 20px system-ui';
    ctx.fillText(state.banner.sub, 400, 360);
    ctx.font = '16px system-ui'; ctx.fillStyle = '#a9c9da';
    ctx.fillText(state.banner.hint, 400, 392);
  }
}
