// render-treasure-maze.js — drawing the bright, dense treasure board:
// sand-checker floors, teal/violet walls with gold trim, a glowing golden
// exit door, the hatted explorer, red guards and every treasure sprite.

import { isExplored } from './minimap-fog.js';
import { guardPixelPosition } from './guards-ai.js';

export function boardGeometryFor(canvas, maze) {
  const tile = Math.min(canvas.width / maze.cols, canvas.height / maze.rows);
  return {
    tile,
    offsetX: (canvas.width - tile * maze.cols) / 2,
    offsetY: (canvas.height - tile * maze.rows) / 2,
  };
}

function tileCenter(geo, x, y) {
  return { cx: geo.offsetX + (x + 0.5) * geo.tile, cy: geo.offsetY + (y + 0.5) * geo.tile };
}

function drawFloorTiles(ctx, state, geo) {
  const { maze, fog, config, trail } = state;
  for (const cell of maze.cells) {
    const sx = geo.offsetX + cell.x * geo.tile;
    const sy = geo.offsetY + cell.y * geo.tile;
    const explored = isExplored(fog, maze, cell.x, cell.y);
    if (explored) {
      ctx.fillStyle = (cell.x + cell.y) % 2 === 0 ? config.floorA : config.floorB;
    } else {
      ctx.fillStyle = (cell.x + cell.y) % 2 === 0 ? '#7fb3b0' : '#6ea3a8';
    }
    ctx.fillRect(sx, sy, geo.tile + 0.5, geo.tile + 0.5);
    // carpet dots + pebble sparkle keep every tile busy, never empty
    ctx.fillStyle = explored ? 'rgba(180,83,0,0.20)' : 'rgba(10,60,80,0.25)';
    const dotR = Math.max(1.2, geo.tile * 0.045);
    ctx.beginPath();
    ctx.arc(sx + geo.tile * 0.24, sy + geo.tile * 0.26, dotR, 0, Math.PI * 2);
    ctx.arc(sx + geo.tile * 0.76, sy + geo.tile * 0.74, dotR, 0, Math.PI * 2);
    ctx.fill();
    if ((cell.x * 7 + cell.y * 13) % 11 === 0) {
      ctx.fillStyle = explored ? 'rgba(229,57,53,0.55)' : 'rgba(38,80,90,0.6)';
      ctx.beginPath();
      ctx.arc(sx + geo.tile * 0.5, sy + geo.tile * 0.5, geo.tile * 0.09, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // footprint trail of where the explorer has walked
  ctx.fillStyle = 'rgba(122,45,0,0.5)';
  for (const step of trail) {
    const { cx, cy } = tileCenter(geo, step.x, step.y);
    ctx.beginPath();
    ctx.ellipse(cx - geo.tile * 0.12, cy, geo.tile * 0.07, geo.tile * 0.11, 0.4, 0, Math.PI * 2);
    ctx.ellipse(cx + geo.tile * 0.12, cy + geo.tile * 0.08, geo.tile * 0.07, geo.tile * 0.11, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWallsWithGoldTrim(ctx, state, geo) {
  const { maze, fog, config } = state;
  const wallWidth = Math.max(4, geo.tile * 0.24);
  ctx.lineCap = 'round';
  for (const pass of [0, 1]) {
    for (const cell of maze.cells) {
      const explored = isExplored(fog, maze, cell.x, cell.y);
      const sx = geo.offsetX + cell.x * geo.tile;
      const sy = geo.offsetY + cell.y * geo.tile;
      const segments = [];
      if (cell.walls.N) segments.push([sx, sy, sx + geo.tile, sy]);
      if (cell.walls.S) segments.push([sx, sy + geo.tile, sx + geo.tile, sy + geo.tile]);
      if (cell.walls.W) segments.push([sx, sy, sx, sy + geo.tile]);
      if (cell.walls.E) segments.push([sx + geo.tile, sy, sx + geo.tile, sy + geo.tile]);
      for (const [x1, y1, x2, y2] of segments) {
        if (pass === 0) {
          ctx.strokeStyle = explored ? config.wallDark : '#33565e';
          ctx.lineWidth = wallWidth + 3;
        } else {
          ctx.strokeStyle = explored ? config.wall : '#4d7a80';
          ctx.lineWidth = wallWidth;
        }
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        if (pass === 1 && explored) {
          ctx.strokeStyle = 'rgba(255,210,63,0.85)';
          ctx.lineWidth = Math.max(1.2, geo.tile * 0.045);
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
      }
    }
  }
}

function drawCoin(ctx, cx, cy, tile, now) {
  const squash = 0.72 + 0.28 * Math.abs(Math.sin(now / 320 + cx));
  ctx.fillStyle = '#ffd23f';
  ctx.strokeStyle = '#b35400';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(cx, cy, tile * 0.24 * squash, tile * 0.24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#b35400';
  ctx.font = `bold ${Math.max(9, tile * 0.3)}px Trebuchet MS, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('$', cx, cy + 1);
}

function drawGem(ctx, cx, cy, tile, colour, now) {
  const bob = Math.sin(now / 380 + cx * 0.1) * tile * 0.05;
  const r = tile * 0.3;
  ctx.fillStyle = colour;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r + bob);
  ctx.lineTo(cx + r * 0.8, cy - r * 0.1 + bob);
  ctx.lineTo(cx, cy + r + bob);
  ctx.lineTo(cx - r * 0.8, cy - r * 0.1 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.arc(cx - r * 0.25, cy - r * 0.3 + bob, r * 0.16, 0, Math.PI * 2);
  ctx.fill();
}

function drawChest(ctx, cx, cy, tile) {
  const w = tile * 0.72;
  const h = tile * 0.56;
  ctx.fillStyle = '#8d4e00';
  ctx.strokeStyle = '#4e2600';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(cx - w / 2, cy - h / 2, w, h, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffd23f';
  ctx.fillRect(cx - w / 2, cy - 2, w, 4);
  ctx.fillRect(cx - 3, cy - h / 2, 6, h);
  ctx.beginPath();
  ctx.arc(cx, cy, tile * 0.11, 0, Math.PI * 2);
  ctx.fillStyle = '#fff176';
  ctx.fill();
  ctx.stroke();
}

function drawSpikeTrap(ctx, cx, cy, tile, now) {
  ctx.fillStyle = '#5d4037';
  ctx.beginPath();
  ctx.ellipse(cx, cy + tile * 0.22, tile * 0.4, tile * 0.14, 0, 0, Math.PI * 2);
  ctx.fill();
  const lift = 0.75 + 0.25 * Math.sin(now / 240 + cx);
  ctx.fillStyle = '#eceff1';
  ctx.strokeStyle = '#607d8b';
  ctx.lineWidth = 1.2;
  for (const dx of [-0.26, 0, 0.26]) {
    ctx.beginPath();
    ctx.moveTo(cx + tile * dx - tile * 0.11, cy + tile * 0.24);
    ctx.lineTo(cx + tile * dx, cy - tile * 0.3 * lift);
    ctx.lineTo(cx + tile * dx + tile * 0.11, cy + tile * 0.24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

function drawPortal(ctx, cx, cy, tile, now) {
  for (let ring = 3; ring >= 1; ring -= 1) {
    ctx.strokeStyle = ring % 2 ? '#e040fb' : '#00e5ff';
    ctx.lineWidth = Math.max(2, tile * 0.07);
    ctx.beginPath();
    const start = now / 300 + ring;
    ctx.arc(cx, cy, tile * 0.13 * ring, start, start + Math.PI * 1.5);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx, cy, tile * 0.07, 0, Math.PI * 2);
  ctx.fill();
}

const POWERUP_ICONS = { boots: '👟', torch: '🔦', compass: '🧭', shield: '🛡️', key: '🗝️' };

function drawItemsAndPortals(ctx, state, geo, now) {
  const { maze, fog, items, portals } = state;
  for (const portal of portals) {
    if (!isExplored(fog, maze, portal.x, portal.y)) continue;
    const { cx, cy } = tileCenter(geo, portal.x, portal.y);
    drawPortal(ctx, cx, cy, geo.tile, now);
  }
  for (const item of items) {
    if (item.taken || !isExplored(fog, maze, item.x, item.y)) continue;
    const { cx, cy } = tileCenter(geo, item.x, item.y);
    if (item.kind === 'coin') drawCoin(ctx, cx, cy, geo.tile, now);
    else if (item.kind === 'gem') drawGem(ctx, cx, cy, geo.tile, item.colour, now);
    else if (item.kind === 'chest') drawChest(ctx, cx, cy, geo.tile);
    else if (item.kind === 'trap') drawSpikeTrap(ctx, cx, cy, geo.tile, now);
    else {
      // key + power-ups sit in a glowing bubble so they read instantly
      const pulse = 1 + 0.1 * Math.sin(now / 260);
      ctx.fillStyle = item.kind === 'key' ? 'rgba(255,213,79,0.95)' : 'rgba(178,255,210,0.95)';
      ctx.strokeStyle = item.kind === 'key' ? '#b35400' : '#00897b';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(cx, cy, geo.tile * 0.38 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.font = `${Math.max(13, geo.tile * 0.52)}px "Segoe UI Emoji", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(POWERUP_ICONS[item.kind] || '★', cx, cy + 1);
    }
  }
}

function drawGoldenExitDoor(ctx, state, geo, now) {
  const { maze, config, hasKey } = state;
  const { cx, cy } = tileCenter(geo, maze.exit.x, maze.exit.y);
  const tile = geo.tile;
  const locked = config.needsKey && !hasKey;
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, tile * 1.15);
  glow.addColorStop(0, 'rgba(255,224,130,0.95)');
  glow.addColorStop(1, 'rgba(255,179,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - tile * 1.2, cy - tile * 1.2, tile * 2.4, tile * 2.4);

  const w = tile * 0.78;
  const h = tile * 0.92;
  ctx.fillStyle = locked ? '#8d6e00' : '#ffb300';
  ctx.strokeStyle = '#7a2d00';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - w / 2, cy + h / 2);
  ctx.lineTo(cx - w / 2, cy - h * 0.12);
  ctx.arc(cx, cy - h * 0.12, w / 2, Math.PI, 0);
  ctx.lineTo(cx + w / 2, cy + h / 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(122,45,0,0.75)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy - h * 0.5);
  ctx.lineTo(cx, cy + h / 2);
  ctx.stroke();
  ctx.fillStyle = '#fff176';
  ctx.beginPath();
  ctx.arc(cx - w * 0.14, cy + h * 0.08, tile * 0.07, 0, Math.PI * 2);
  ctx.arc(cx + w * 0.14, cy + h * 0.08, tile * 0.07, 0, Math.PI * 2);
  ctx.fill();

  if (locked) {
    ctx.font = `${Math.max(15, tile * 0.6)}px "Segoe UI Emoji", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🔒', cx, cy + tile * 0.08);
  }
  // bouncing EXIT arrow + label: the goal is impossible to miss, clamped
  // inside the canvas so the corner exit never clips off-screen
  const bounce = Math.sin(now / 240) * tile * 0.09;
  const arrowX = Math.min(cx, ctx.canvas.width - tile * 0.45);
  const arrowTipY = Math.max(tile * 0.42, cy - h * 0.78 + bounce);
  ctx.fillStyle = '#e53935';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(arrowX, arrowTipY);
  ctx.lineTo(arrowX - tile * 0.3, Math.max(4, arrowTipY - tile * 0.4));
  ctx.lineTo(arrowX + tile * 0.3, Math.max(4, arrowTipY - tile * 0.4));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.font = `bold ${Math.max(11, tile * 0.42)}px Trebuchet MS, sans-serif`;
  ctx.textAlign = 'center';
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#7a2d00';
  const label = locked ? 'EXIT 🔒' : 'EXIT!';
  const labelX = Math.min(cx, ctx.canvas.width - tile * 0.85);
  ctx.strokeText(label, labelX, cy + h * 0.72);
  ctx.fillStyle = '#ffe45e';
  ctx.fillText(label, labelX, cy + h * 0.72);
}

function drawStartFlag(ctx, state, geo) {
  const { cx, cy } = tileCenter(geo, state.maze.start.x, state.maze.start.y);
  const tile = geo.tile;
  ctx.strokeStyle = '#5d4037';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - tile * 0.25, cy + tile * 0.35);
  ctx.lineTo(cx - tile * 0.25, cy - tile * 0.4);
  ctx.stroke();
  ctx.fillStyle = '#00c853';
  ctx.beginPath();
  ctx.moveTo(cx - tile * 0.25, cy - tile * 0.4);
  ctx.lineTo(cx + tile * 0.35, cy - tile * 0.22);
  ctx.lineTo(cx - tile * 0.25, cy - tile * 0.04);
  ctx.closePath();
  ctx.fill();
  ctx.font = `bold ${Math.max(9, tile * 0.3)}px Trebuchet MS, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#1b5e20';
  ctx.fillText('START', cx, cy + tile * 0.48);
}

function drawExplorer(ctx, cx, cy, tile, facing, now, shieldUp, invulnerable) {
  if (invulnerable && Math.floor(now / 120) % 2 === 0) ctx.globalAlpha = 0.45;
  const bob = Math.sin(now / 150) * tile * 0.03;
  // shadow + body (safari jacket)
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + tile * 0.42, tile * 0.3, tile * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#00897b';
  ctx.strokeStyle = '#004d40';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(cx - tile * 0.27, cy + tile * 0.02 + bob, tile * 0.54, tile * 0.42, tile * 0.14);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffd23f';
  ctx.fillRect(cx - tile * 0.27, cy + tile * 0.3 + bob, tile * 0.54, tile * 0.09);
  // face
  ctx.fillStyle = '#ffcc99';
  ctx.beginPath();
  ctx.arc(cx, cy - tile * 0.16 + bob, tile * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8d5a00';
  ctx.stroke();
  ctx.fillStyle = '#263238';
  const lookX = facing.dx * tile * 0.07;
  const lookY = facing.dy * tile * 0.05;
  ctx.beginPath();
  ctx.arc(cx - tile * 0.09 + lookX, cy - tile * 0.18 + lookY + bob, tile * 0.035, 0, Math.PI * 2);
  ctx.arc(cx + tile * 0.09 + lookX, cy - tile * 0.18 + lookY + bob, tile * 0.035, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8d5a00';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx + lookX, cy - tile * 0.08 + bob, tile * 0.1, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  // explorer hat
  ctx.fillStyle = '#c17900';
  ctx.strokeStyle = '#7a2d00';
  ctx.beginPath();
  ctx.ellipse(cx, cy - tile * 0.34 + bob, tile * 0.42, tile * 0.13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#e8a33d';
  ctx.beginPath();
  ctx.roundRect(cx - tile * 0.24, cy - tile * 0.58 + bob, tile * 0.48, tile * 0.28, tile * 0.1);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#e53935';
  ctx.fillRect(cx - tile * 0.24, cy - tile * 0.38 + bob, tile * 0.48, tile * 0.08);
  if (shieldUp) {
    ctx.strokeStyle = 'rgba(0,229,255,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy + bob, tile * 0.52, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawGuard(ctx, cx, cy, tile, chasing, now) {
  const bob = Math.sin(now / 170 + cx) * tile * 0.03;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + tile * 0.42, tile * 0.3, tile * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  // spear
  ctx.strokeStyle = '#6d4c41';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx + tile * 0.38, cy + tile * 0.42);
  ctx.lineTo(cx + tile * 0.38, cy - tile * 0.5);
  ctx.stroke();
  ctx.fillStyle = '#eceff1';
  ctx.beginPath();
  ctx.moveTo(cx + tile * 0.38, cy - tile * 0.68);
  ctx.lineTo(cx + tile * 0.28, cy - tile * 0.46);
  ctx.lineTo(cx + tile * 0.48, cy - tile * 0.46);
  ctx.closePath();
  ctx.fill();
  // red uniform
  ctx.fillStyle = '#c62828';
  ctx.strokeStyle = '#6d0000';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(cx - tile * 0.27, cy + tile * 0.02 + bob, tile * 0.54, tile * 0.42, tile * 0.12);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffd23f';
  ctx.fillRect(cx - tile * 0.27, cy + tile * 0.3 + bob, tile * 0.54, tile * 0.09);
  ctx.beginPath();
  ctx.arc(cx, cy + tile * 0.18 + bob, tile * 0.08, 0, Math.PI * 2);
  ctx.fill();
  // face + cap
  ctx.fillStyle = '#ffcc99';
  ctx.beginPath();
  ctx.arc(cx, cy - tile * 0.16 + bob, tile * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8d5a00';
  ctx.stroke();
  ctx.fillStyle = '#263238';
  ctx.beginPath();
  ctx.arc(cx - tile * 0.09, cy - tile * 0.16 + bob, tile * 0.04, 0, Math.PI * 2);
  ctx.arc(cx + tile * 0.09, cy - tile * 0.16 + bob, tile * 0.04, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#263238';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(cx - tile * 0.16, cy - tile * 0.3 + bob);
  ctx.lineTo(cx - tile * 0.03, cy - tile * 0.24 + bob);
  ctx.moveTo(cx + tile * 0.16, cy - tile * 0.3 + bob);
  ctx.lineTo(cx + tile * 0.03, cy - tile * 0.24 + bob);
  ctx.stroke();
  ctx.fillStyle = '#8e0000';
  ctx.beginPath();
  ctx.roundRect(cx - tile * 0.27, cy - tile * 0.52 + bob, tile * 0.54, tile * 0.2, tile * 0.08);
  ctx.fill();
  ctx.fillStyle = '#ffd23f';
  ctx.fillRect(cx - tile * 0.27, cy - tile * 0.36 + bob, tile * 0.54, tile * 0.06);
  if (chasing) {
    ctx.font = `bold ${Math.max(14, tile * 0.55)}px Trebuchet MS, sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#ffffff';
    ctx.strokeText('!', cx, cy - tile * 0.72 + bob);
    ctx.fillStyle = '#e53935';
    ctx.fillText('!', cx, cy - tile * 0.72 + bob);
  }
}

function drawClickPathPreview(ctx, state, geo) {
  ctx.fillStyle = 'rgba(21,101,192,0.75)';
  for (const step of state.clickPath) {
    const { cx, cy } = tileCenter(geo, step.x, step.y);
    ctx.beginPath();
    ctx.arc(cx, cy, geo.tile * 0.11, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCompassArrow(ctx, state, geo, now) {
  if (!(state.powerUntil.compass > now)) return;
  const target = (state.config.needsKey && !state.hasKey)
    ? state.items.find((i) => i.kind === 'key' && !i.taken) || state.maze.exit
    : state.maze.exit;
  const from = tileCenter(geo, state.player.px, state.player.py);
  const to = tileCenter(geo, target.x, target.y);
  const angle = Math.atan2(to.cy - from.cy, to.cx - from.cx);
  const ax = from.cx + Math.cos(angle) * geo.tile * 0.85;
  const ay = from.cy + Math.sin(angle) * geo.tile * 0.85;
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(angle);
  ctx.fillStyle = '#00e676';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(geo.tile * 0.34, 0);
  ctx.lineTo(-geo.tile * 0.2, -geo.tile * 0.2);
  ctx.lineTo(-geo.tile * 0.2, geo.tile * 0.2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawTreasureBoard(ctx, state, now) {
  const geo = boardGeometryFor(ctx.canvas, state.maze);
  state.boardGeometry = geo;
  // patterned sand margin so any letterbox space still looks like treasure ground
  ctx.fillStyle = '#f7d774';
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.fillStyle = 'rgba(180,83,0,0.35)';
  for (let y = 10; y < ctx.canvas.height; y += 26) {
    for (let x = (y % 52 === 10 ? 12 : 25); x < ctx.canvas.width; x += 26) {
      ctx.beginPath();
      ctx.arc(x, y, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  drawFloorTiles(ctx, state, geo);
  drawClickPathPreview(ctx, state, geo);
  drawItemsAndPortals(ctx, state, geo, now);
  drawWallsWithGoldTrim(ctx, state, geo);
  drawStartFlag(ctx, state, geo);
  drawGoldenExitDoor(ctx, state, geo, now);
  for (const guard of state.guards) {
    const pos = guardPixelPosition(guard, now);
    const { cx, cy } = tileCenter(geo, pos.px, pos.py);
    drawGuard(ctx, cx, cy, geo.tile, guard.chasing, now);
  }
  const playerCentre = tileCenter(geo, state.player.px, state.player.py);
  drawExplorer(ctx, playerCentre.cx, playerCentre.cy, geo.tile, state.facing, now,
    state.shieldUp, state.invulnerableUntil > now);
  drawCompassArrow(ctx, state, geo, now);
  if (state.paused) {
    ctx.fillStyle = 'rgba(18,20,80,0.45)';
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.font = 'bold 54px Trebuchet MS, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#7a2d00';
    ctx.strokeText('⏸ PAUSED', ctx.canvas.width / 2, ctx.canvas.height / 2);
    ctx.fillStyle = '#ffe45e';
    ctx.fillText('⏸ PAUSED', ctx.canvas.width / 2, ctx.canvas.height / 2);
  }
  return geo;
}
