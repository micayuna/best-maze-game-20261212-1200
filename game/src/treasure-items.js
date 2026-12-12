// treasure-items.js — scattering coins, gems, chests, the gold key, spike
// traps, portal pairs and power-ups through the maze, away from the start.

import { cellIndex } from './maze-generator.js';
import { bfsDistanceMap } from './pathfinding.js';

export const ITEM_SCORES = { coin: 25, gem: 150, chest: 400, key: 200 };
export const GEM_COLOURS = ['#e040fb', '#00e5ff', '#69f0ae', '#ff5252', '#ffd740', '#7c4dff'];
export const POWERUP_KINDS = ['boots', 'torch', 'compass', 'shield'];

function shuffledCellsByDistance(maze, rng, minDistance) {
  const dist = bfsDistanceMap(maze, maze.start);
  const pool = maze.cells
    .filter((c) => dist[cellIndex(maze.cols, c.x, c.y)] >= minDistance)
    .filter((c) => !(c.x === maze.exit.x && c.y === maze.exit.y));
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return { pool, dist };
}

export function placeTreasureAndHazards(maze, config) {
  const { pool, dist } = shuffledCellsByDistance(maze, maze.rng, 3);
  const taken = new Set();
  const items = [];
  let cursor = 0;

  function claimCell(preferFar) {
    if (preferFar) {
      let best = null;
      let bestDist = -1;
      for (let i = cursor; i < Math.min(pool.length, cursor + 24); i += 1) {
        const c = pool[i];
        const key = `${c.x},${c.y}`;
        if (taken.has(key)) continue;
        const d = dist[cellIndex(maze.cols, c.x, c.y)];
        if (d > bestDist) { bestDist = d; best = c; }
      }
      if (best) {
        taken.add(`${best.x},${best.y}`);
        return best;
      }
    }
    while (cursor < pool.length) {
      const c = pool[cursor];
      cursor += 1;
      const key = `${c.x},${c.y}`;
      if (!taken.has(key)) {
        taken.add(key);
        return c;
      }
    }
    return null;
  }

  function scatter(kind, count, extra) {
    for (let i = 0; i < count; i += 1) {
      const cell = claimCell(kind === 'key' || kind === 'chest');
      if (!cell) break;
      items.push({ kind, x: cell.x, y: cell.y, taken: false, ...(extra ? extra(i) : {}) });
    }
  }

  if (config.needsKey) scatter('key', 1);
  scatter('chest', config.chests);
  scatter('gem', config.gems, (i) => ({ colour: GEM_COLOURS[i % GEM_COLOURS.length] }));
  scatter('coin', config.coins);
  scatter('trap', config.traps);
  for (const kind of POWERUP_KINDS) scatter(kind, 1);

  const portals = [];
  for (let pair = 0; pair < config.portals; pair += 1) {
    const a = claimCell(false);
    const b = claimCell(true);
    if (a && b) {
      portals.push({ id: pair, x: a.x, y: a.y, pairX: b.x, pairY: b.y });
      portals.push({ id: pair, x: b.x, y: b.y, pairX: a.x, pairY: a.y });
    }
  }

  return { items, portals };
}

export function itemAt(items, x, y) {
  return items.find((item) => !item.taken && item.x === x && item.y === y) || null;
}

export function portalAt(portals, x, y) {
  return portals.find((portal) => portal.x === x && portal.y === y) || null;
}

export function countRemaining(items, kind) {
  return items.filter((item) => item.kind === kind && !item.taken).length;
}
