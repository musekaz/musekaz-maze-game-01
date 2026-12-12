// Lantern Maze — maze.js
// Maze generation and route-finding. A maze is a square grid of cells; each
// cell keeps its four walls. Recursive backtracker carves the passages, then
// breadth-first search finds the exit (the cell farthest from the start),
// the solution route, and the spots for the key, the spikes and the torches.

function cellKey(x, y) {
  return x + ',' + y;
}

// Carve a perfect maze (every cell reachable, exactly one route between any
// two cells) with the recursive backtracker, driven by the seeded PRNG.
function generateMazeWalls(size, rand) {
  const walls = [];
  for (let y = 0; y < size; y++) {
    const row = [];
    for (let x = 0; x < size; x++) row.push({ n: true, e: true, s: true, w: true });
    walls.push(row);
  }
  const visited = [];
  for (let y = 0; y < size; y++) visited.push(new Array(size).fill(false));

  const dirs = [
    { dx: 0, dy: -1, wall: 'n', opposite: 's' },
    { dx: 1, dy: 0, wall: 'e', opposite: 'w' },
    { dx: 0, dy: 1, wall: 's', opposite: 'n' },
    { dx: -1, dy: 0, wall: 'w', opposite: 'e' },
  ];
  const stack = [{ x: 0, y: 0 }];
  visited[0][0] = true;
  while (stack.length > 0) {
    const cell = stack[stack.length - 1];
    const options = shuffleArray(
      rand,
      dirs.filter((d) => {
        const nx = cell.x + d.dx;
        const ny = cell.y + d.dy;
        return nx >= 0 && nx < size && ny >= 0 && ny < size && !visited[ny][nx];
      }),
    );
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const d = options[0];
    const nx = cell.x + d.dx;
    const ny = cell.y + d.dy;
    walls[cell.y][cell.x][d.wall] = false;
    walls[ny][nx][d.opposite] = false;
    visited[ny][nx] = true;
    stack.push({ x: nx, y: ny });
  }
  return walls;
}

// Breadth-first search from (sx, sy): returns distance per cell and, for
// every cell, the cell before it on the shortest route from the start.
function bfsFrom(walls, size, sx, sy) {
  const dist = [];
  const parent = [];
  for (let y = 0; y < size; y++) {
    dist.push(new Array(size).fill(-1));
    parent.push(new Array(size).fill(null));
  }
  const queue = [{ x: sx, y: sy }];
  dist[sy][sx] = 0;
  const dirs = [
    { dx: 0, dy: -1, wall: 'n' },
    { dx: 1, dy: 0, wall: 'e' },
    { dx: 0, dy: 1, wall: 's' },
    { dx: -1, dy: 0, wall: 'w' },
  ];
  while (queue.length > 0) {
    const cell = queue.shift();
    for (const d of dirs) {
      if (walls[cell.y][cell.x][d.wall]) continue;
      const nx = cell.x + d.dx;
      const ny = cell.y + d.dy;
      if (nx < 0 || nx >= size || ny < 0 || ny >= size) continue;
      if (dist[ny][nx] !== -1) continue;
      dist[ny][nx] = dist[cell.y][cell.x] + 1;
      parent[ny][nx] = cell;
      queue.push({ x: nx, y: ny });
    }
  }
  return { dist, parent };
}

// The shortest route from (sx, sy) to (tx, ty), as a list of cells.
function solvePath(walls, size, sx, sy, tx, ty) {
  const { parent } = bfsFrom(walls, size, sx, sy);
  const path = [];
  let cell = { x: tx, y: ty };
  while (cell) {
    path.unshift(cell);
    cell = parent[cell.y][cell.x];
  }
  return path;
}

// True when the player may step from (x, y) in direction (dx, dy).
function canStep(walls, size, x, y, dx, dy) {
  const nx = x + dx;
  const ny = y + dy;
  if (nx < 0 || nx >= size || ny < 0 || ny >= size) return false;
  if (dx === 1) return !walls[y][x].e;
  if (dx === -1) return !walls[y][x].w;
  if (dy === 1) return !walls[y][x].s;
  if (dy === -1) return !walls[y][x].n;
  return false;
}

// Build one level's maze: walls, start, exit, and the placements for the
// level's key, spikes and torches, all chosen off the solution route so the
// level is always finishable.
function generateMaze(levelIndex) {
  const level = CONFIG.levels[levelIndex];
  const size = level.size;
  const rand = makeRandom(CONFIG.levelSeeds[levelIndex]);
  const walls = generateMazeWalls(size, rand);

  const start = { x: 0, y: 0 };
  const { dist } = bfsFrom(walls, size, start.x, start.y);
  let exit = { x: size - 1, y: size - 1 };
  let best = -1;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (dist[y][x] > best) {
        best = dist[y][x];
        exit = { x, y };
      }
    }
  }
  const solution = solvePath(walls, size, start.x, start.y, exit.x, exit.y);

  // The key sits on the solution route, about two thirds of the way along,
  // so the player must cross most of the maze before the gate will open.
  let keyCell = null;
  if (level.key) {
    const at = solution[Math.floor(solution.length * 0.66)];
    keyCell = { x: at.x, y: at.y };
  }

  // Spikes sit on side branches, never on the solution route and never on
  // the start or exit: a wrong turn is what costs you.
  const onSolution = new Set(solution.map((c) => cellKey(c.x, c.y)));
  const spikes = new Set();
  let guard = 0;
  while (spikes.size < level.spikes && guard < 400) {
    guard++;
    const x = Math.floor(rand() * size);
    const y = Math.floor(rand() * size);
    const k = cellKey(x, y);
    if (onSolution.has(k)) continue;
    if (x === start.x && y === start.y) continue;
    if (x === exit.x && y === exit.y) continue;
    if (keyCell && x === keyCell.x && y === keyCell.y) continue;
    spikes.add(k);
  }

  // Torches reward exploring: three on the route, two off it.
  const torches = [];
  const torchSpots = [];
  for (let i = 1; i < solution.length - 1; i++) {
    if (i % Math.max(3, Math.floor(solution.length / 4)) === 0) torchSpots.push(solution[i]);
  }
  guard = 0;
  while (torchSpots.length < 5 && guard < 200) {
    guard++;
    const x = Math.floor(rand() * size);
    const y = Math.floor(rand() * size);
    const k = cellKey(x, y);
    if (onSolution.has(k)) continue;
    if (spikes.has(k)) continue;
    if (x === start.x && y === start.y) continue;
    torchSpots.push({ x, y });
  }
  for (const spot of torchSpots.slice(0, 5)) {
    torches.push({ x: spot.x, y: spot.y, taken: false });
  }

  return { size, walls, start, exit, solution, keyCell, spikes, torches };
}
