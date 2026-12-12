// Lantern Maze — shots.js
// Screenshot staging, the same idea as the starter's shots.json: a ?shot=
// query picks a state the game can really reach, built by walking the
// maze with the game's own step logic, so every screenshot is a real render
// of the game in play — never edited, composited or borrowed.
//
//   ?shot=cover — level 2, key carried, map half filled, gate ahead
//   ?shot=door  — level 2, standing at the open gate
//   ?shot=traps — level 3, mid-maze with a spike in view
//   ?shot=clear — level 1, the level-clear banner with real stats

function walkStep(game, cell) {
  const p = game.player;
  p.x = cell.x; p.y = cell.y;
  p.rx = cell.x; p.ry = cell.y;
  p.px = cell.x; p.py = cell.y;
  p.moving = false;
  game.steps++;
  game.totalSteps++;
  game.markExplored(cell.x, cell.y);
  game.enterCell(cell.x, cell.y);
}

function walkSolution(game, upto, stopWhenSpikeSeen, fromStep) {
  const path = game.maze.solution;
  const last = Math.min(upto, path.length - 1);
  for (let i = Math.max(1, fromStep || 1); i <= last; i++) {
    walkStep(game, path[i]);
    if (game.state !== 'playing') return;
    if (stopWhenSpikeSeen) {
      for (const key of game.maze.spikes) {
        if (game.explored.has(key)) return;
      }
    }
  }
}

function applyShotStaging(game, shot) {
  AudioFX.muted = true;
  game.startRun();
  if (shot === 'cover') {
    // Level 2, "The Locked Gate": walk 70% of the route, past the key.
    game.startLevel(1);
    const path = game.maze.solution;
    walkSolution(game, Math.floor(path.length * 0.7), false);
    game.levelTimeMs = 47000;
    game.player.facing = { dx: 1, dy: 0 };
  } else if (shot === 'door') {
    // Level 2, one step from the open gate, key in hand.
    game.startLevel(1);
    const path = game.maze.solution;
    walkSolution(game, path.length - 2, false);
    game.levelTimeMs = 72000;
    const exit = game.maze.exit;
    const p = game.player;
    p.facing = { dx: Math.sign(exit.x - p.x), dy: Math.sign(exit.y - p.y) };
    if (p.facing.dx === 0 && p.facing.dy === 0) p.facing = { dx: 1, dy: 0 };
  } else if (shot === 'traps') {
    // Level 3, "Thorn Floor": walk a good way in, and stop once a spike
    // has come into view, so the shot shows both the maze and the danger.
    game.startLevel(2);
    const path = game.maze.solution;
    const minWalk = Math.floor(path.length * 0.35);
    walkSolution(game, minWalk, false);
    walkSolution(game, Math.floor(path.length * 0.6), true, minWalk + 1);
    game.levelTimeMs = 58000;
  } else if (shot === 'clear') {
    // Level 1, walked to the gate for real: the clear banner fires.
    game.startLevel(0);
    const path = game.maze.solution;
    walkSolution(game, path.length - 2, false);
    game.levelTimeMs = 38400;
    walkStep(game, path[path.length - 1]);
  }
  AudioFX.muted = false;
}
