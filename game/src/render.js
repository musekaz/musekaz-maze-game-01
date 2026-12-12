// Lantern Maze — render.js
// Every pixel the game draws. The maze is drawn in three tiers of light:
// lit cells around the lantern at full brightness, explored cells dim, and
// unexplored cells under near-black fog. A minimap in the side panel fills
// in as the player explores, so the map is always worth looking at.

const Render = {
  fogCanvas: null,

  cellSize(game) {
    const maze = game.maze;
    const byWidth = Math.floor(CONFIG.mazeAreaWidth / maze.size);
    const byHeight = Math.floor(CONFIG.mazeAreaHeight / maze.size);
    return Math.max(18, Math.min(56, byWidth, byHeight));
  },

  mazePixel(game) {
    const cell = this.cellSize(game);
    return { cell, w: cell * game.maze.size, h: cell * game.maze.size };
  },

  cellCenter(game, x, y) {
    const { cell } = this.mazePixel(game);
    return {
      x: CONFIG.mazeOriginX + x * cell + cell / 2,
      y: CONFIG.mazeOriginY + y * cell + cell / 2,
    };
  },

  formatTime(ms) {
    const totalSeconds = Math.floor(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return minutes + ':' + String(seconds).padStart(2, '0');
  },

  draw(ctx, game) {
    const C = CONFIG.colors;
    ctx.fillStyle = C.page;
    ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);
    if (game.state === 'title') {
      this.drawTitle(ctx, game);
      return;
    }
    this.drawHud(ctx, game);
    this.drawMaze(ctx, game);
    this.drawSidePanel(ctx, game);
    this.drawBottomHint(ctx, game);
    if (game.state === 'paused') this.drawPaused(ctx, game);
    if (game.state === 'levelClear') this.drawLevelClear(ctx, game);
    if (game.state === 'victory') this.drawVictory(ctx, game);
  },

  drawHud(ctx, game) {
    const C = CONFIG.colors;
    const level = CONFIG.levels[game.levelIndex];
    ctx.fillStyle = C.panel;
    ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.hudHeight);
    ctx.fillStyle = C.panelEdge;
    ctx.fillRect(0, CONFIG.hudHeight - 2, CONFIG.canvasWidth, 2);

    ctx.textBaseline = 'middle';
    ctx.fillStyle = C.text;
    ctx.font = 'bold 23px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText('🏮 LANTERN MAZE', 24, 32);
    ctx.font = '16px Georgia, serif';
    ctx.fillStyle = C.textDim;
    ctx.fillText('Level ' + (game.levelIndex + 1) + ' of ' + CONFIG.levels.length + ' — ' + level.name, 292, 33);

    const right = (label, value, x) => {
      ctx.textAlign = 'right';
      ctx.fillStyle = C.textDim;
      ctx.font = '13px Georgia, serif';
      ctx.fillText(label, x - 4, 22);
      ctx.fillStyle = C.text;
      ctx.font = 'bold 22px Georgia, serif';
      ctx.fillText(value, x - 4, 46);
    };
    right('TIME', this.formatTime(game.levelTimeMs + game.timePenaltyMs), 700);
    right('STEPS', String(game.steps), 830);
    right('TORCHES', game.torchesGot + '/' + game.maze.torches.length, 990);
    right('SCORE', String(game.score), 1150);

    // Key and wall-break charges, drawn as small badges.
    let bx = 1210;
    if (game.levelHasKey) {
      ctx.font = '22px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = game.hasKey ? C.key : '#5a5f7d';
      ctx.fillText('🔑', bx, 32);
      bx += 30;
    }
    if (game.breaksLeft > 0) {
      ctx.font = 'bold 16px Georgia, serif';
      ctx.fillStyle = C.text;
      ctx.fillText('⛏×' + game.breaksLeft, bx, 33);
    }
  },

  drawMaze(ctx, game) {
    const C = CONFIG.colors;
    const maze = game.maze;
    const { cell, w, h } = this.mazePixel(game);
    const ox = CONFIG.mazeOriginX;
    const oy = CONFIG.mazeOriginY;

    // Floor: a quiet checker so corridors read instantly.
    for (let y = 0; y < maze.size; y++) {
      for (let x = 0; x < maze.size; x++) {
        const explored = game.explored.has(cellKey(x, y));
        ctx.fillStyle = explored
          ? (x + y) % 2 === 0 ? C.floorA : C.floorB
          : (x + y) % 2 === 0 ? C.exploredFloorA : C.exploredFloorB;
        ctx.fillRect(ox + x * cell, oy + y * cell, cell, cell);
      }
    }

    // Torches, key, spikes, exit door — only where the lantern has been.
    for (const torch of maze.torches) {
      if (torch.taken) continue;
      if (!game.explored.has(cellKey(torch.x, torch.y))) continue;
      const c = this.cellCenter(game, torch.x, torch.y);
      this.drawTorchIcon(ctx, c.x, c.y, cell * 0.3);
    }
    if (maze.keyCell && !game.hasKey && game.explored.has(cellKey(maze.keyCell.x, maze.keyCell.y))) {
      const c = this.cellCenter(game, maze.keyCell.x, maze.keyCell.y);
      ctx.font = Math.floor(cell * 0.55) + 'px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🔑', c.x, c.y + 1);
    }
    for (const key of maze.spikes) {
      const [sx, sy] = key.split(',').map(Number);
      if (!game.explored.has(cellKey(sx, sy))) continue;
      if (game.triggeredSpikes.has(key)) continue;
      const c = this.cellCenter(game, sx, sy);
      this.drawSpikes(ctx, c.x, c.y, cell * 0.34);
    }

    // The exit: a glowing gate, always faintly visible through the fog.
    const exit = maze.exit;
    const ec = this.cellCenter(game, exit.x, exit.y);
    const pulse = 0.5 + 0.5 * Math.sin(game.animTime / 350);
    ctx.save();
    ctx.globalAlpha = 0.25 + 0.2 * pulse;
    ctx.fillStyle = C.exit;
    ctx.beginPath();
    ctx.arc(ec.x, ec.y, cell * (0.42 + 0.06 * pulse), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = C.exit;
    ctx.lineWidth = 3;
    ctx.strokeRect(ox + exit.x * cell + 3, oy + exit.y * cell + 3, cell - 6, cell - 6);
    ctx.fillStyle = C.exit;
    ctx.font = 'bold ' + Math.floor(cell * 0.42) + 'px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(game.exitOpen ? '➶' : '🔒', ec.x, ec.y + 1);

    // Walls: thick bars with a lit top edge.
    ctx.fillStyle = C.wall;
    for (let y = 0; y < maze.size; y++) {
      for (let x = 0; x < maze.size; x++) {
        const wl = maze.walls[y][x];
        const px = ox + x * cell;
        const py = oy + y * cell;
        if (wl.n) ctx.fillRect(px, py - 2, cell, 5);
        if (wl.w) ctx.fillRect(px - 2, py, 5, cell);
        if (y === maze.size - 1 && wl.s) ctx.fillRect(px, py + cell - 3, cell, 5);
        if (x === maze.size - 1 && wl.e) ctx.fillRect(px + cell - 3, py, 5, cell);
      }
    }
    ctx.fillStyle = C.wallTop;
    for (let y = 0; y < maze.size; y++) {
      for (let x = 0; x < maze.size; x++) {
        const wl = maze.walls[y][x];
        const px = ox + x * cell;
        const py = oy + y * cell;
        if (wl.n) ctx.fillRect(px, py - 2, cell, 2);
        if (wl.w) ctx.fillRect(px - 2, py, 2, cell);
      }
    }

    // The player: an explorer with a lantern.
    const pc = this.cellCenter(game, game.player.px, game.player.py);
    const bob = Math.sin(game.animTime / 180) * cell * 0.03;
    ctx.save();
    ctx.shadowColor = C.player;
    ctx.shadowBlur = 22;
    ctx.fillStyle = C.player;
    ctx.beginPath();
    ctx.arc(pc.x, pc.y + bob, cell * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = C.playerRing;
    ctx.beginPath();
    ctx.arc(pc.x - cell * 0.08, pc.y + bob - cell * 0.08, cell * 0.1, 0, Math.PI * 2);
    ctx.fill();
    // Facing tick, so the player reads as a character, not a dot.
    ctx.strokeStyle = '#7a5b12';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pc.x, pc.y + bob);
    ctx.lineTo(pc.x + game.player.facing.dx * cell * 0.3, pc.y + bob + game.player.facing.dy * cell * 0.3);
    ctx.stroke();

    // Fog of war, on its own canvas: solid over the unexplored, lifted a
    // little over explored cells, and a hole around the lantern.
    this.drawFog(ctx, game, ox, oy, cell, w, h, pc);
  },

  drawFog(ctx, game, ox, oy, cell, w, h, playerCenter) {
    const C = CONFIG.colors;
    if (!this.fogCanvas) {
      this.fogCanvas = document.createElement('canvas');
      this.fogCanvas.width = CONFIG.canvasWidth;
      this.fogCanvas.height = CONFIG.canvasHeight;
    }
    const fctx = this.fogCanvas.getContext('2d');
    fctx.clearRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);
    fctx.globalCompositeOperation = 'source-over';
    fctx.fillStyle = C.fog;
    fctx.fillRect(ox, oy, w, h);
    // Explored but unlit cells: thin the fog so the map stays readable.
    fctx.globalCompositeOperation = 'destination-out';
    const lit = new Set();
    const pr = CONFIG.lightRadius;
    for (let y = 0; y < game.maze.size; y++) {
      for (let x = 0; x < game.maze.size; x++) {
        const dx = x - game.player.px;
        const dy = y - game.player.py;
        if (dx * dx + dy * dy <= pr * pr) lit.add(cellKey(x, y));
      }
    }
    fctx.globalAlpha = 0.7;
    for (const key of game.explored) {
      if (lit.has(key)) continue;
      const [ex, ey] = key.split(',').map(Number);
      fctx.fillRect(ox + ex * cell, oy + ey * cell, cell, cell);
    }
    // The lantern hole: a soft radial gradient around the player.
    const gradient = fctx.createRadialGradient(
      playerCenter.x, playerCenter.y, cell * 0.8,
      playerCenter.x, playerCenter.y, cell * (CONFIG.lightRadius + 0.6),
    );
    gradient.addColorStop(0, 'rgba(0,0,0,1)');
    gradient.addColorStop(0.75, 'rgba(0,0,0,0.9)');
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    fctx.globalAlpha = 1;
    fctx.fillStyle = gradient;
    fctx.fillRect(ox, oy, w, h);
    ctx.drawImage(this.fogCanvas, 0, 0);
  },

  drawTorchIcon(ctx, x, y, r) {
    const flicker = 0.8 + 0.2 * Math.sin(Date.now() / 120 + x);
    ctx.save();
    ctx.globalAlpha = flicker;
    ctx.fillStyle = CONFIG.colors.torch;
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.quadraticCurveTo(x + r * 0.7, y, x, y + r);
    ctx.quadraticCurveTo(x - r * 0.7, y, x, y - r);
    ctx.fill();
    ctx.restore();
  },

  drawSpikes(ctx, x, y, r) {
    ctx.fillStyle = CONFIG.colors.spike;
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const bx = x - r + (i * 2 * r) / 2;
      ctx.moveTo(bx - r * 0.35, y + r * 0.6);
      ctx.lineTo(bx, y - r * 0.7);
      ctx.lineTo(bx + r * 0.35, y + r * 0.6);
      ctx.closePath();
    }
    ctx.fill();
  },

  drawSidePanel(ctx, game) {
    const C = CONFIG.colors;
    const x = CONFIG.sidePanelX;
    const w = CONFIG.sidePanelWidth;
    let y = CONFIG.mazeOriginY;

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = C.text;
    ctx.font = 'bold 17px Georgia, serif';
    ctx.fillText('MAP — fills as you explore', x, y);
    y += 10;
    const mapSize = 250;
    this.drawMinimap(ctx, game, x, y, mapSize);
    y += mapSize + 18;

    // Compass: an arrow pointing from the player toward the exit.
    ctx.fillStyle = C.text;
    ctx.font = 'bold 15px Georgia, serif';
    ctx.fillText('EXIT COMPASS', x, y);
    const dx = game.maze.exit.x - game.player.px;
    const dy = game.maze.exit.y - game.player.py;
    const angle = Math.atan2(dy, dx);
    const cx = x + 30;
    const cy = y + 26;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.fillStyle = C.exit;
    ctx.beginPath();
    ctx.moveTo(26, 0);
    ctx.lineTo(-12, -11);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-12, 11);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = C.textDim;
    ctx.font = '14px Georgia, serif';
    ctx.fillText(game.exitOpen ? 'The gate stands open — go!' : 'The gate is locked — find the key first.', x + 62, y + 22);
    ctx.fillText('Distance: ' + (Math.abs(dx) + Math.abs(dy)) + ' cells as the crow flies.', x + 62, y + 42);
    y += 78;

    ctx.fillStyle = C.text;
    ctx.font = 'bold 15px Georgia, serif';
    ctx.fillText('HOW TO PLAY', x, y);
    y += 22;
    ctx.fillStyle = C.textDim;
    ctx.font = '14px Georgia, serif';
    const lines = [
      'WASD / arrows — walk the corridors',
      'Click a lit tile — walk there for you',
      'E — break a wall (⛏ charges, later levels)',
      '🔑 opens the locked gate · 🔥 torches score',
      '⚠ spikes cost +' + CONFIG.spikePenaltySeconds + 's — a wrong turn hurts',
      'P pause · M mute · R restart the level',
    ];
    for (const line of lines) {
      ctx.fillText('• ' + line, x, y);
      y += 20;
    }
  },

  drawMinimap(ctx, game, x, y, size) {
    const C = CONFIG.colors;
    const maze = game.maze;
    const cell = size / maze.size;
    ctx.fillStyle = '#05070f';
    ctx.fillRect(x - 4, y - 4, size + 8, size + 8);
    ctx.strokeStyle = C.panelEdge;
    ctx.lineWidth = 1;
    ctx.strokeRect(x - 4, y - 4, size + 8, size + 8);
    for (let my = 0; my < maze.size; my++) {
      for (let mx = 0; mx < maze.size; mx++) {
        if (!game.explored.has(cellKey(mx, my))) continue;
        ctx.fillStyle = (mx + my) % 2 === 0 ? '#2b3768' : '#323d75';
        ctx.fillRect(x + mx * cell, y + my * cell, cell, cell);
      }
    }
    // Exit, key and player markers on the map.
    ctx.fillStyle = C.exit;
    ctx.fillRect(x + maze.exit.x * cell, y + maze.exit.y * cell, cell, cell);
    if (maze.keyCell && !game.hasKey) {
      ctx.fillStyle = C.key;
      ctx.beginPath();
      ctx.arc(x + maze.keyCell.x * cell + cell / 2, y + maze.keyCell.y * cell + cell / 2, cell * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = C.player;
    ctx.beginPath();
    ctx.arc(x + game.player.px * cell + cell / 2, y + game.player.py * cell + cell / 2, cell * 0.55, 0, Math.PI * 2);
    ctx.fill();
  },

  drawBottomHint(ctx, game) {
    const C = CONFIG.colors;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = C.textDim;
    ctx.font = '14px Georgia, serif';
    const hint = game.state === 'playing'
      ? 'Find the glowing gate. The map only shows where your lantern has been.'
      : game.state === 'levelClear'
        ? 'Press Enter for the next maze.'
        : game.state === 'victory'
          ? 'Press Enter to play again.'
          : game.state === 'paused'
            ? 'Paused — press P to carry on.'
            : 'Press Enter to begin.';
    ctx.fillText(hint, CONFIG.canvasWidth / 2, CONFIG.canvasHeight - 18);
  },

  drawTitle(ctx, game) {
    const C = CONFIG.colors;
    const cx = CONFIG.canvasWidth / 2;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // A decorative maze silhouette behind the title.
    ctx.save();
    ctx.globalAlpha = 0.35;
    const mini = game.titleMaze;
    const cell = 26;
    const ox = cx - (mini.size * cell) / 2;
    const oy = 190;
    for (let y = 0; y < mini.size; y++) {
      for (let x = 0; x < mini.size; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? C.floorA : C.floorB;
        ctx.fillRect(ox + x * cell, oy + y * cell, cell, cell);
      }
    }
    ctx.fillStyle = C.wall;
    for (let y = 0; y < mini.size; y++) {
      for (let x = 0; x < mini.size; x++) {
        const wl = mini.walls[y][x];
        if (wl.n) ctx.fillRect(ox + x * cell, oy + y * cell - 1, cell, 3);
        if (wl.w) ctx.fillRect(ox + x * cell - 1, oy + y * cell, 3, cell);
      }
    }
    ctx.restore();

    ctx.fillStyle = C.player;
    ctx.font = '64px Georgia, serif';
    ctx.fillText('🏮', cx, 120);
    ctx.fillStyle = C.text;
    ctx.font = 'bold 64px Georgia, serif';
    ctx.fillText('LANTERN MAZE', cx, 165);
    ctx.fillStyle = C.textDim;
    ctx.font = '20px Georgia, serif';
    ctx.fillText('Five mazes. One lantern. Find the glowing gate.', cx, 480);
    ctx.fillText('Your map only shows where you have already been.', cx, 510);
    ctx.fillStyle = C.text;
    ctx.font = 'bold 22px Georgia, serif';
    const blink = 0.6 + 0.4 * Math.sin(game.animTime / 300);
    ctx.globalAlpha = blink;
    ctx.fillText('Press Enter or click to begin', cx, 580);
    ctx.globalAlpha = 1;
    ctx.fillStyle = C.textDim;
    ctx.font = '15px Georgia, serif';
    ctx.fillText('WASD / arrows to walk · click a lit tile to walk there · E breaks a wall', cx, 640);
    ctx.fillText('Keys open locked gates · spikes cost +' + CONFIG.spikePenaltySeconds + 's · torches score', cx, 665);
  },

  drawPaused(ctx, game) {
    this.drawBanner(ctx, 'PAUSED', 'Press P to carry on, or R to restart this level.');
  },

  drawLevelClear(ctx, game) {
    const s = game.levelClearStats;
    this.drawBanner(
      ctx,
      'LEVEL ' + (game.levelIndex + 1) + ' CLEAR — ' + CONFIG.levels[game.levelIndex].name,
      'Time ' + this.formatTime(s.timeMs) + '  ·  Steps ' + s.steps + '  ·  Torches ' + s.torches + '  ·  +' + s.bonus + ' bonus',
      'Press Enter for the next maze.',
    );
  },

  drawVictory(ctx, game) {
    const s = game.victoryStats;
    this.drawBanner(
      ctx,
      '🏮 RUN COMPLETE — YOU ESCAPED THE DARK 🏮',
      'Total time ' + this.formatTime(s.totalTimeMs) + '  ·  Total steps ' + s.totalSteps + '  ·  Torches ' + s.torches + ' of ' + s.torchTotal,
      'Final score ' + s.score + ' — press Enter to play again.',
    );
  },

  drawBanner(ctx, title, line1, line2) {
    const C = CONFIG.colors;
    const cx = CONFIG.canvasWidth / 2;
    const cy = CONFIG.canvasHeight / 2;
    ctx.fillStyle = C.banner;
    ctx.fillRect(0, cy - 110, CONFIG.canvasWidth, 220);
    ctx.fillStyle = C.panelEdge;
    ctx.fillRect(0, cy - 110, CONFIG.canvasWidth, 2);
    ctx.fillRect(0, cy + 108, CONFIG.canvasWidth, 2);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = C.text;
    ctx.font = 'bold 34px Georgia, serif';
    ctx.fillText(title, cx, cy - 52);
    ctx.fillStyle = C.textDim;
    ctx.font = '20px Georgia, serif';
    ctx.fillText(line1, cx, cy + 2);
    if (line2) {
      ctx.fillStyle = C.player;
      ctx.font = 'bold 18px Georgia, serif';
      ctx.fillText(line2, cx, cy + 52);
    }
  },
};
