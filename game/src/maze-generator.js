// maze-generator.js — seeded procedural maze carving with loop braiding.
// Same seed always builds the same maze, so every run is fair and the
// screenshot staging modes can reproduce exact game states.

export function seededRandom(seed) {
  let state = seed >>> 0;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const DIRECTIONS = [
  { name: 'north', dx: 0, dy: -1, wall: 'N', opposite: 'S' },
  { name: 'east', dx: 1, dy: 0, wall: 'E', opposite: 'W' },
  { name: 'south', dx: 0, dy: 1, wall: 'S', opposite: 'N' },
  { name: 'west', dx: -1, dy: 0, wall: 'W', opposite: 'E' },
];

export function cellIndex(cols, x, y) {
  return y * cols + x;
}

export function makeEmptyCells(cols, rows) {
  const cells = [];
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      cells.push({ x, y, walls: { N: true, E: true, S: true, W: true }, visited: false });
    }
  }
  return cells;
}

export function carvePerfectMaze(cells, cols, rows, rng) {
  const stack = [cells[0]];
  cells[0].visited = true;
  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const options = DIRECTIONS
      .map((dir) => ({ dir, next: cells[cellIndex(cols, current.x + dir.dx, current.y + dir.dy)] }))
      .filter(({ dir, next }) => next && !next.visited &&
        current.x + dir.dx >= 0 && current.x + dir.dx < cols &&
        current.y + dir.dy >= 0 && current.y + dir.dy < rows);
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const pick = options[Math.floor(rng() * options.length)];
    current.walls[pick.dir.wall] = false;
    pick.next.walls[pick.dir.opposite] = false;
    pick.next.visited = true;
    stack.push(pick.next);
  }
  return cells;
}

// Braiding knocks down extra walls so the maze gains loops: more than one
// route to the exit, shortcuts for the brave, escape routes from guards.
export function braidMazeLoops(cells, cols, rows, braidRatio, rng) {
  const removable = [];
  for (const cell of cells) {
    if (cell.x < cols - 1 && cell.walls.E) removable.push({ cell, dir: DIRECTIONS[1] });
    if (cell.y < rows - 1 && cell.walls.S) removable.push({ cell, dir: DIRECTIONS[2] });
  }
  const knockDownCount = Math.floor(removable.length * braidRatio);
  for (let i = 0; i < knockDownCount && removable.length > 0; i += 1) {
    const at = Math.floor(rng() * removable.length);
    const { cell, dir } = removable.splice(at, 1)[0];
    const neighbour = cells[cellIndex(cols, cell.x + dir.dx, cell.y + dir.dy)];
    cell.walls[dir.wall] = false;
    neighbour.walls[dir.opposite] = false;
  }
  return cells;
}

export function generateMaze(config) {
  const rng = seededRandom(config.seed);
  const cells = makeEmptyCells(config.cols, config.rows);
  carvePerfectMaze(cells, config.cols, config.rows, rng);
  braidMazeLoops(cells, config.cols, config.rows, config.braid, rng);
  return {
    cols: config.cols,
    rows: config.rows,
    cells,
    rng,
    start: { x: 0, y: config.rows - 1 },
    exit: { x: config.cols - 1, y: 0 },
  };
}
