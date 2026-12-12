// Lantern Maze — config.js
// Every tuning constant for the game lives here, so a balance change is one edit.

const CONFIG = {
  // Canvas (fixed logical size; the page scales it to the window).
  canvasWidth: 1280,
  canvasHeight: 800,

  // Layout of the play field.
  hudHeight: 64,
  mazeOriginX: 40,
  mazeOriginY: 92,
  mazeAreaWidth: 780,
  mazeAreaHeight: 660,
  sidePanelX: 860,
  sidePanelWidth: 380,

  // Movement feel.
  stepMillis: 150, // time to glide one cell
  stunMillis: 320, // freeze after stepping on a spike
  spikePenaltySeconds: 8, // time added when a spike fires

  // Fog of war: how far the lantern lights, in cells.
  lightRadius: 4,
  exploreRadius: 3,

  // Wall-break tool.
  breakChargesPerLevel: 3,

  // Scoring.
  torchScore: 150,
  levelClearBase: 500,
  levelClearTimeBonusPerSecond: 20,

  // The run: five levels, each harder for a reason.
  // size = maze cells across (odd numbers only); spikes = trap tiles;
  // key = the exit door is locked until the brass key is carried;
  // breaks = wall-break charges granted.
  levels: [
    { size: 11, spikes: 0, key: false, breaks: 0, parSeconds: 45, name: 'First Light' },
    { size: 13, spikes: 0, key: true, breaks: 0, parSeconds: 70, name: 'The Locked Gate' },
    { size: 15, spikes: 4, key: false, breaks: 0, parSeconds: 95, name: 'Thorn Floor' },
    { size: 17, spikes: 5, key: true, breaks: 3, parSeconds: 120, name: 'Break Through' },
    { size: 19, spikes: 7, key: true, breaks: 3, parSeconds: 150, name: 'The Deep Dark' },
  ],

  // Fixed seeds, one per level, so every run plays the same hand-built-feeling
  // mazes and the screenshots show exactly what a player meets.
  levelSeeds: [1337, 9021, 4451, 7717, 2027],

  // Palette: deep indigo night, amber lantern, emerald exit.
  colors: {
    page: '#0b0e22',
    panel: '#12162e',
    panelEdge: '#2a3160',
    floorA: '#1b2142',
    floorB: '#20264a',
    wall: '#46538f',
    wallTop: '#6d7cc0',
    wallSide: '#2e3766',
    exploredFloorA: '#141a36',
    exploredFloorB: '#171d3d',
    fog: 'rgba(5, 7, 18, 0.88)',
    fogDim: 'rgba(5, 7, 18, 0.55)',
    player: '#ffcf5c',
    playerRing: '#fff3c4',
    exit: '#37e08a',
    exitGlow: 'rgba(55, 224, 138, 0.35)',
    door: '#c9a227',
    key: '#ffd94d',
    spike: '#ff5d6c',
    torch: '#ff9a3d',
    text: '#e8ecff',
    textDim: '#9aa3d0',
    banner: 'rgba(8, 10, 26, 0.82)',
  },
};
