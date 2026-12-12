// Lantern Maze — random.js
// A tiny seeded PRNG (mulberry32) plus the shuffling and picking helpers the
// maze generator uses. Seeded so a level's maze is the same on every run.

function makeRandom(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Fisher-Yates shuffle driven by the seeded PRNG.
function shuffleArray(rand, arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

// Pick one element of an array with the seeded PRNG.
function pickRandom(rand, arr) {
  return arr[Math.floor(rand() * arr.length)];
}
