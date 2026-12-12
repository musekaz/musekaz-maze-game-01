// Lantern Maze — main.js
// The game itself: state machine, movement, pickups, level progression and
// the timer. The maze is walked one cell at a time with a smooth glide;
// clicking a lit tile walks there by the shortest open route.

const Game = {
  state: 'title',
  levelIndex: 0,
  maze: null,
  levelHasKey: false,
  hasKey: false,
  exitOpen: false,
  breaksLeft: 0,
  explored: new Set(),
  triggeredSpikes: new Set(),
  torchesGot: 0,
  steps: 0,
  score: 0,
  levelTimeMs: 0,
  timePenaltyMs: 0,
  totalTimeMs: 0,
  totalSteps: 0,
  totalTorches: 0,
  torchTotal: 0,
  animTime: 0,
  lastFrame: 0,
  autoPath: [],
  bufferedDir: null,
  stunUntil: 0,
  shakeUntil: 0,
  levelClearStats: null,
  victoryStats: null,
  titleMaze: null,
  player: { x: 0, y: 0, rx: 0, ry: 0, px: 0, py: 0, moving: false, fromX: 0, fromY: 0, toX: 0, toY: 0, moveT: 0, facing: { dx: 1, dy: 0 } },

  // ---- setup -------------------------------------------------------------

  init() {
    const canvas = document.getElementById('game');
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.titleMaze = generateMazeWalls(9, makeRandom(4242));
    this.titleMaze = { size: 9, walls: this.titleMaze };
    Input.attach(canvas, (px, py) => this.tileAt(px, py));
    const params = new URLSearchParams(window.location.search);
    if (params.get('debug') === '1') {
      window.__lantern = { game: this, solvePath, canStep, generateMaze };
    }
    if (params.get('shot')) {
      applyShotStaging(this, params.get('shot'));
    }
    this.lastFrame = performance.now();
    requestAnimationFrame((t) => this.frame(t));
  },

  startRun() {
    this.score = 0;
    this.totalTimeMs = 0;
    this.totalSteps = 0;
    this.totalTorches = 0;
    this.torchTotal = 0;
    this.levelsEntered = new Set();
    this.startLevel(0);
  },

  startLevel(index) {
    this.levelIndex = index;
    const level = CONFIG.levels[index];
    this.maze = generateMaze(index);
    this.levelHasKey = level.key;
    this.hasKey = false;
    this.exitOpen = !level.key;
    this.breaksLeft = level.breaks;
    this.explored = new Set();
    this.triggeredSpikes = new Set();
    this.torchesGot = 0;
    this.steps = 0;
    this.levelTimeMs = 0;
    this.timePenaltyMs = 0;
    this.autoPath = [];
    this.bufferedDir = null;
    if (!this.levelsEntered.has(index)) {
      this.levelsEntered.add(index);
      this.torchTotal += this.maze.torches.length;
    }
    const s = this.maze.start;
    const p = this.player;
    p.x = s.x; p.y = s.y;
    p.rx = s.x; p.ry = s.y;
    p.px = s.x; p.py = s.y;
    p.moving = false;
    p.facing = { dx: 1, dy: 0 };
    this.markExplored(s.x, s.y);
    this.state = 'playing';
  },

  // ---- map ---------------------------------------------------------------

  tileAt(px, py) {
    const { cell } = Render.mazePixel(this);
    const x = Math.floor((px - CONFIG.mazeOriginX) / cell);
    const y = Math.floor((py - CONFIG.mazeOriginY) / cell);
    if (x < 0 || x >= this.maze.size || y < 0 || y >= this.maze.size) return null;
    return { x, y };
  },

  markExplored(cx, cy) {
    const r = CONFIG.exploreRadius;
    for (let y = 0; y < this.maze.size; y++) {
      for (let x = 0; x < this.maze.size; x++) {
        const dx = x - cx;
        const dy = y - cy;
        if (dx * dx + dy * dy <= r * r) this.explored.add(cellKey(x, y));
      }
    }
  },

  // ---- movement ----------------------------------------------------------

  tryStep(dx, dy) {
    const p = this.player;
    if (p.moving || this.state !== 'playing') return false;
    if (performance.now() < this.stunUntil) return false;
    const nx = p.x + dx;
    const ny = p.y + dy;
    p.facing = { dx, dy };
    if (!canStep(this.maze.walls, this.maze.size, p.x, p.y, dx, dy)) {
      AudioFX.bump();
      return false;
    }
    // The exit stays shut until its key is carried.
    if (nx === this.maze.exit.x && ny === this.maze.exit.y && !this.exitOpen) {
      AudioFX.bump();
      return false;
    }
    p.moving = true;
    p.fromX = p.x; p.fromY = p.y;
    p.toX = nx; p.toY = ny;
    p.moveT = 0;
    return true;
  },

  finishStep() {
    const p = this.player;
    p.x = p.toX; p.y = p.toY;
    p.rx = p.x; p.ry = p.y;
    p.px = p.x; p.py = p.y;
    p.moving = false;
    this.steps++;
    this.totalSteps++;
    AudioFX.step();
    this.markExplored(p.x, p.y);
    this.enterCell(p.x, p.y);
    // Auto-walk: keep following the queued route.
    if (this.autoPath.length > 0) {
      const next = this.autoPath[0];
      const dx = Math.sign(next.x - p.x);
      const dy = Math.sign(next.y - p.y);
      if (dx !== 0 || dy !== 0) {
        if (this.tryStep(dx, dy)) this.autoPath.shift();
        else this.autoPath = [];
      } else {
        this.autoPath.shift();
      }
    }
  },

  enterCell(x, y) {
    const key = cellKey(x, y);
    // Torch pickup.
    for (const torch of this.maze.torches) {
      if (!torch.taken && torch.x === x && torch.y === y) {
        torch.taken = true;
        this.torchesGot++;
        this.totalTorches++;
        this.score += CONFIG.torchScore;
        AudioFX.torch();
      }
    }
    // The brass key opens the gate the moment it is carried.
    const kc = this.maze.keyCell;
    if (kc && !this.hasKey && kc.x === x && kc.y === y) {
      this.hasKey = true;
      this.exitOpen = true;
      AudioFX.key();
      setTimeout(() => AudioFX.unlock(), 250);
    }
    // A spike fires once: +8s on the clock, a short stun, a shake.
    if (this.maze.spikes.has(key) && !this.triggeredSpikes.has(key)) {
      this.triggeredSpikes.add(key);
      this.timePenaltyMs += CONFIG.spikePenaltySeconds * 1000;
      this.stunUntil = performance.now() + CONFIG.stunMillis;
      this.shakeUntil = performance.now() + 260;
      AudioFX.spike();
    }
    // Reaching the open gate clears the level.
    if (x === this.maze.exit.x && y === this.maze.exit.y && this.exitOpen) {
      this.clearLevel();
    }
  },

  breakWall() {
    const p = this.player;
    if (this.state !== 'playing' || p.moving || this.breaksLeft <= 0) return;
    if (performance.now() < this.stunUntil) return;
    const d = p.facing;
    const nx = p.x + d.dx;
    const ny = p.y + d.dy;
    if (nx < 0 || nx >= this.maze.size || ny < 0 || ny >= this.maze.size) {
      AudioFX.bump();
      return;
    }
    const wall = d.dx === 1 ? 'e' : d.dx === -1 ? 'w' : d.dy === 1 ? 's' : 'n';
    const opposite = d.dx === 1 ? 'w' : d.dx === -1 ? 'e' : d.dy === 1 ? 'n' : 's';
    if (!this.maze.walls[p.y][p.x][wall]) {
      AudioFX.bump();
      return;
    }
    this.maze.walls[p.y][p.x][wall] = false;
    this.maze.walls[ny][nx][opposite] = false;
    this.breaksLeft--;
    this.shakeUntil = performance.now() + 200;
    AudioFX.breakWall();
  },

  clearLevel() {
    const level = CONFIG.levels[this.levelIndex];
    const elapsedSeconds = (this.levelTimeMs + this.timePenaltyMs) / 1000;
    const timeBonus = Math.max(0, Math.floor(level.parSeconds - elapsedSeconds)) * CONFIG.levelClearTimeBonusPerSecond;
    const bonus = CONFIG.levelClearBase + timeBonus;
    this.score += bonus;
    this.totalTimeMs += this.levelTimeMs + this.timePenaltyMs;
    this.levelClearStats = {
      timeMs: this.levelTimeMs + this.timePenaltyMs,
      steps: this.steps,
      torches: this.torchesGot,
      bonus,
    };
    this.autoPath = [];
    if (this.levelIndex >= CONFIG.levels.length - 1) {
      this.victoryStats = {
        totalTimeMs: this.totalTimeMs,
        totalSteps: this.totalSteps,
        torches: this.totalTorches,
        torchTotal: this.torchTotal,
        score: this.score,
      };
      this.state = 'victory';
      AudioFX.victory();
    } else {
      this.state = 'levelClear';
      AudioFX.levelClear();
    }
  },

  // Start the queued auto-walk from idle: take the first step toward the
  // next cell on the route (later steps chain in finishStep).
  startAutoWalk() {
    if (this.player.moving || this.autoPath.length === 0) return;
    const next = this.autoPath[0];
    const dx = Math.sign(next.x - this.player.x);
    const dy = Math.sign(next.y - this.player.y);
    if (dx === 0 && dy === 0) {
      this.autoPath.shift();
      this.startAutoWalk();
      return;
    }
    if (this.tryStep(dx, dy)) this.autoPath.shift();
    else this.autoPath = [];
  },

  // ---- input -------------------------------------------------------------

  handleInput() {
    if (Input.clickTarget && (this.state === 'title' || this.state === 'levelClear' || this.state === 'victory')) {
      Input.clickTarget = null;
      AudioFX.ensure();
      if (this.state === 'title') this.startRun();
      else if (this.state === 'levelClear') this.startLevel(this.levelIndex + 1);
      else this.startRun();
      return;
    }
    if (Input.wasPressed('enter') || Input.wasPressed(' ')) {
      if (this.state === 'title') {
        AudioFX.ensure();
        this.startRun();
      } else if (this.state === 'levelClear') {
        this.startLevel(this.levelIndex + 1);
      } else if (this.state === 'victory') {
        this.startRun();
      }
      return;
    }
    if (Input.wasPressed('p') && (this.state === 'playing' || this.state === 'paused')) {
      this.state = this.state === 'playing' ? 'paused' : 'playing';
    }
    if (Input.wasPressed('m')) AudioFX.toggleMute();
    if (Input.wasPressed('r') && (this.state === 'playing' || this.state === 'paused')) {
      this.startLevel(this.levelIndex);
    }
    if (Input.wasPressed('e')) this.breakWall();
    if (this.state !== 'playing') return;

    // Click-to-walk: path to the clicked tile, if it is lit and reachable.
    if (Input.clickTarget) {
      const target = Input.clickTarget;
      Input.clickTarget = null;
      if (this.explored.has(cellKey(target.x, target.y))) {
        const path = solvePath(this.maze.walls, this.maze.size, this.player.x, this.player.y, target.x, target.y);
        if (path.length > 1) {
          this.autoPath = path.slice(1);
          this.startAutoWalk();
        }
      }
    }
    // A fresh tap steps at once, so a quick press answers on the next
    // frame even if the key is already up again.
    const tapDirs = [['w', 'arrowup'], ['s', 'arrowdown'], ['a', 'arrowleft'], ['d', 'arrowright']];
    for (const [k1, k2] of tapDirs) {
      if (Input.wasPressed(k1) || Input.wasPressed(k2)) {
        const dir = Input.directionOf(k1);
        if (this.tryStep(dir.dx, dir.dy)) this.autoPath = [];
        else this.bufferedDir = dir;
        break;
      }
    }
    // Keyboard: a held direction walks; a fresh press buffers over a glide.
    const dir = Input.heldDirection();
    if (dir) {
      if (!this.tryStep(dir.dx, dir.dy)) this.bufferedDir = dir;
      else this.autoPath = [];
    }
    if (this.bufferedDir && !this.player.moving) {
      const d = this.bufferedDir;
      this.bufferedDir = null;
      this.tryStep(d.dx, d.dy);
    }
  },

  // ---- frame -------------------------------------------------------------

  frame(now) {
    const dt = Math.min(100, Math.max(0, now - this.lastFrame));
    this.lastFrame = now;
    this.animTime += dt;
    if (this.state === 'playing') this.levelTimeMs += dt;

    this.handleInput();

    const p = this.player;
    if (p.moving) {
      p.moveT += dt / CONFIG.stepMillis;
      if (p.moveT >= 1) {
        this.finishStep();
      } else {
        const t = p.moveT;
        p.rx = p.fromX + (p.toX - p.fromX) * t;
        p.ry = p.fromY + (p.toY - p.fromY) * t;
        p.px = p.rx;
        p.py = p.ry;
      }
    }

    // Screen shake after a spike or a wall-break.
    let shakeX = 0;
    let shakeY = 0;
    if (now < this.shakeUntil) {
      shakeX = (Math.random() - 0.5) * 7;
      shakeY = (Math.random() - 0.5) * 7;
    }
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(shakeX, shakeY);
    Render.draw(ctx, this);
    ctx.restore();
    Input.endFrame();
    requestAnimationFrame((t) => this.frame(t));
  },
};

document.addEventListener('DOMContentLoaded', () => Game.init());
