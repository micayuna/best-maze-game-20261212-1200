// guards-ai.js — red guards patrol the corridors and chase the explorer
// with breadth-first pathfinding whenever he strays too close.

import { cellIndex } from './maze-generator.js';
import { bfsDistanceMap, bfsPath, openNeighbours } from './pathfinding.js';

export const GUARD_CHASE_RADIUS = 6;
export const GUARD_STEP_MS = 460;

export function spawnGuards(maze, count) {
  const dist = bfsDistanceMap(maze, maze.start);
  const farCells = maze.cells
    .filter((c) => dist[cellIndex(maze.cols, c.x, c.y)] >= 8)
    .filter((c) => !(c.x === maze.exit.x && c.y === maze.exit.y))
    .sort((a, b) => dist[cellIndex(maze.cols, b.x, b.y)] - dist[cellIndex(maze.cols, a.x, a.y)]);
  const guards = [];
  const stride = Math.max(1, Math.floor(farCells.length / Math.max(1, count * 3)));
  for (let i = 0; i < count && i * stride < farCells.length; i += 1) {
    const cell = farCells[i * stride];
    guards.push({
      x: cell.x, y: cell.y,
      px: cell.x, py: cell.y,
      fromX: cell.x, fromY: cell.y,
      moveStartedAt: 0,
      chasing: false,
      stunnedUntil: 0,
      lastX: -1, lastY: -1,
    });
  }
  return guards;
}

export function guardCanSeePlayer(maze, guard, player) {
  const dist = bfsDistanceMap(maze, guard);
  const d = dist[cellIndex(maze.cols, player.x, player.y)];
  return d >= 0 && d <= GUARD_CHASE_RADIUS;
}

export function chooseGuardStep(maze, guard, player, rng) {
  const distToPlayer = bfsDistanceMap(maze, guard)[cellIndex(maze.cols, player.x, player.y)];
  guard.chasing = distToPlayer >= 0 && distToPlayer <= GUARD_CHASE_RADIUS;
  if (guard.chasing) {
    const path = bfsPath(maze, guard, player);
    if (path && path.length > 0) return path[0];
  }
  const options = openNeighbours(maze, guard.x, guard.y)
    .filter((n) => !(n.x === guard.lastX && n.y === guard.lastY));
  const pool = options.length > 0 ? options : openNeighbours(maze, guard.x, guard.y);
  if (pool.length === 0) return null;
  return pool[Math.floor(rng() * pool.length)];
}

export function advanceGuard(maze, guard, player, rng, now) {
  const step = chooseGuardStep(maze, guard, player, rng);
  if (!step) return;
  guard.lastX = guard.x;
  guard.lastY = guard.y;
  guard.fromX = guard.x;
  guard.fromY = guard.y;
  guard.x = step.x;
  guard.y = step.y;
  guard.moveStartedAt = now;
}

export function guardPixelPosition(guard, now) {
  const t = Math.min(1, (now - guard.moveStartedAt) / GUARD_STEP_MS);
  return {
    px: guard.fromX + (guard.x - guard.fromX) * t,
    py: guard.fromY + (guard.y - guard.fromY) * t,
  };
}
