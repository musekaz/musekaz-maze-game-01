// Lantern Maze — input.js
// Keyboard and mouse, kept apart from the game rules. Keyboard moves the
// explorer one cell at a time; clicking a lit tile asks the game to walk
// there by the shortest open route (breadth-first search over the maze).

const Input = {
  keys: new Set(),
  // The last direction key pressed, so holding two keys still walks somewhere.
  lastDirection: null,
  // A tile the player clicked, waiting for the game to path to it.
  clickTarget: null,
  // One-shot actions, consumed by the game loop each frame.
  pressed: new Set(),

  attach(canvas, toTile) {
    window.addEventListener('keydown', (event) => {
      const key = event.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
        event.preventDefault();
      }
      if (!event.repeat) this.pressed.add(key);
      this.keys.add(key);
      const dir = Input.directionOf(key);
      if (dir) this.lastDirection = dir;
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.key.toLowerCase());
    });
    canvas.addEventListener('mousedown', (event) => {
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      const px = (event.clientX - rect.left) * scaleX;
      const py = (event.clientY - rect.top) * scaleY;
      const tile = toTile(px, py);
      if (tile) this.clickTarget = tile;
    });
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  },

  directionOf(key) {
    if (key === 'w' || key === 'arrowup') return { dx: 0, dy: -1 };
    if (key === 's' || key === 'arrowdown') return { dx: 0, dy: 1 };
    if (key === 'a' || key === 'arrowleft') return { dx: -1, dy: 0 };
    if (key === 'd' || key === 'arrowright') return { dx: 1, dy: 0 };
    return null;
  },

  // A direction currently held, preferring the most recently pressed key.
  heldDirection() {
    if (this.lastDirection) {
      const key = this.keyOf(this.lastDirection);
      if (this.keys.has(key)) return this.lastDirection;
    }
    for (const key of ['w', 'arrowup', 's', 'arrowdown', 'a', 'arrowleft', 'd', 'arrowright']) {
      if (this.keys.has(key)) return Input.directionOf(key);
    }
    return null;
  },

  keyOf(dir) {
    if (dir.dy === -1) return 'w';
    if (dir.dy === 1) return 's';
    if (dir.dx === -1) return 'a';
    return 'd';
  },

  // True once for the frame the key went down.
  wasPressed(key) {
    return this.pressed.has(key.toLowerCase());
  },

  endFrame() {
    this.pressed.clear();
  },
};
