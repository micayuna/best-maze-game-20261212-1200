// pathfinding.js — breadth-first search over the open maze corridors.
// Powers click-to-walk, guard chasing, par calculation and item placement.

import { DIRECTIONS, cellIndex } from './maze-generator.js';

export function openNeighbours(maze, x, y) {
  const cell = maze.cells[cellIndex(maze.cols, x, y)];
  const result = [];
  for (const dir of DIRECTIONS) {
    if (cell.walls[dir.wall]) continue;
    const nx = x + dir.dx;
    const ny = y + dir.dy;
    if (nx < 0 || ny < 0 || nx >= maze.cols || ny >= maze.rows) continue;
    result.push({ x: nx, y: ny, dir });
  }
  return result;
}

export function canStep(maze, x, y, dir) {
  const cell = maze.cells[cellIndex(maze.cols, x, y)];
  if (cell.walls[dir.wall]) return false;
  const nx = x + dir.dx;
  const ny = y + dir.dy;
  return nx >= 0 && ny >= 0 && nx < maze.cols && ny < maze.rows;
}

export function bfsDistanceMap(maze, from) {
  const dist = new Array(maze.cols * maze.rows).fill(-1);
  const queue = [from];
  dist[cellIndex(maze.cols, from.x, from.y)] = 0;
  for (let head = 0; head < queue.length; head += 1) {
    const cur = queue[head];
    const d = dist[cellIndex(maze.cols, cur.x, cur.y)];
    for (const next of openNeighbours(maze, cur.x, cur.y)) {
      const idx = cellIndex(maze.cols, next.x, next.y);
      if (dist[idx] === -1) {
        dist[idx] = d + 1;
        queue.push(next);
      }
    }
  }
  return dist;
}

export function bfsPath(maze, from, to) {
  if (from.x === to.x && from.y === to.y) return [];
  const cameFrom = new Map();
  const queue = [from];
  cameFrom.set(cellIndex(maze.cols, from.x, from.y), null);
  for (let head = 0; head < queue.length; head += 1) {
    const cur = queue[head];
    if (cur.x === to.x && cur.y === to.y) break;
    for (const next of openNeighbours(maze, cur.x, cur.y)) {
      const idx = cellIndex(maze.cols, next.x, next.y);
      if (!cameFrom.has(idx)) {
        cameFrom.set(idx, cur);
        queue.push(next);
      }
    }
  }
  const goalIdx = cellIndex(maze.cols, to.x, to.y);
  if (!cameFrom.has(goalIdx)) return null;
  const path = [];
  let cursor = { x: to.x, y: to.y };
  while (cursor && !(cursor.x === from.x && cursor.y === from.y)) {
    path.unshift({ x: cursor.x, y: cursor.y });
    cursor = cameFrom.get(cellIndex(maze.cols, cursor.x, cursor.y));
  }
  return path;
}

export function shortestRouteLength(maze, from, to) {
  const dist = bfsDistanceMap(maze, from);
  return dist[cellIndex(maze.cols, to.x, to.y)];
}
