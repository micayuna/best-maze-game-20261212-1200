// minimap-fog.js — fog of war: the treasure map fills in as the explorer
// walks, and explored corridors on the main board glow brighter.

import { cellIndex } from './maze-generator.js';

export function createFog(cols, rows) {
  return { explored: new Array(cols * rows).fill(false), cols, rows };
}

export function revealAround(fog, maze, x, y, radius) {
  let newlyRevealed = 0;
  for (let dy = -radius; dy <= radius; dy += 1) {
    for (let dx = -radius; dx <= radius; dx += 1) {
      if (Math.abs(dx) + Math.abs(dy) > radius + 1) continue;
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= maze.cols || ny >= maze.rows) continue;
      const idx = cellIndex(maze.cols, nx, ny);
      if (!fog.explored[idx]) {
        fog.explored[idx] = true;
        newlyRevealed += 1;
      }
    }
  }
  return newlyRevealed;
}

export function exploredPercent(fog) {
  const seen = fog.explored.filter(Boolean).length;
  return Math.round((seen / fog.explored.length) * 100);
}

export function isExplored(fog, maze, x, y) {
  return fog.explored[cellIndex(maze.cols, x, y)];
}

export function drawMinimap(ctx, state) {
  const { maze, fog, player, items, portals, guards, config } = state;
  const width = ctx.canvas.width;
  const height = ctx.canvas.height;
  const tile = Math.min(width / maze.cols, height / maze.rows);
  const offsetX = (width - tile * maze.cols) / 2;
  const offsetY = (height - tile * maze.rows) / 2;

  ctx.fillStyle = '#0a1e5e';
  ctx.fillRect(0, 0, width, height);
  // parchment dots on the unexplored sea
  ctx.fillStyle = 'rgba(255,210,63,0.25)';
  for (let i = 0; i < 40; i += 1) {
    const px = ((i * 73) % width);
    const py = ((i * 41) % height);
    ctx.fillRect(px, py, 2, 2);
  }

  for (const cell of maze.cells) {
    if (!isExplored(fog, maze, cell.x, cell.y)) continue;
    const sx = offsetX + cell.x * tile;
    const sy = offsetY + cell.y * tile;
    ctx.fillStyle = (cell.x + cell.y) % 2 === 0 ? '#ffe9a8' : '#ffd98a';
    ctx.fillRect(sx, sy, tile, tile);
    ctx.strokeStyle = config.wallDark;
    ctx.lineWidth = Math.max(1.4, tile * 0.22);
    ctx.beginPath();
    if (cell.walls.N) { ctx.moveTo(sx, sy); ctx.lineTo(sx + tile, sy); }
    if (cell.walls.S) { ctx.moveTo(sx, sy + tile); ctx.lineTo(sx + tile, sy + tile); }
    if (cell.walls.W) { ctx.moveTo(sx, sy); ctx.lineTo(sx, sy + tile); }
    if (cell.walls.E) { ctx.moveTo(sx + tile, sy); ctx.lineTo(sx + tile, sy + tile); }
    ctx.stroke();
  }

  function dot(x, y, colour, radiusScale) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(offsetX + (x + 0.5) * tile, offsetY + (y + 0.5) * tile, tile * radiusScale, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const portal of portals) {
    if (isExplored(fog, maze, portal.x, portal.y)) dot(portal.x, portal.y, '#e040fb', 0.3);
  }
  for (const item of items) {
    if (item.taken || !isExplored(fog, maze, item.x, item.y)) continue;
    if (item.kind === 'key') dot(item.x, item.y, '#ffb300', 0.38);
    else if (item.kind === 'gem') dot(item.x, item.y, item.colour, 0.28);
    else if (item.kind === 'chest') dot(item.x, item.y, '#8d4e00', 0.34);
    else if (item.kind === 'coin') dot(item.x, item.y, '#f9a825', 0.16);
  }
  for (const guard of guards) {
    if (isExplored(fog, maze, guard.x, guard.y)) dot(guard.x, guard.y, '#e53935', 0.34);
  }

  // exit always marked with a gold star — the goal is never a secret
  const ex = offsetX + (maze.exit.x + 0.5) * tile;
  const ey = offsetY + (maze.exit.y + 0.5) * tile;
  ctx.fillStyle = '#ffb300';
  ctx.strokeStyle = '#7a2d00';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 === 0 ? tile * 0.62 : tile * 0.28;
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const px = ex + Math.cos(a) * r;
    const py = ey + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // player marker with white ring
  dot(player.x, player.y, '#1565c0', 0.42);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(offsetX + (player.x + 0.5) * tile, offsetY + (player.y + 0.5) * tile, tile * 0.42, 0, Math.PI * 2);
  ctx.stroke();
}
