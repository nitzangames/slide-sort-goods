export const VERSION = '0.2.1';

// type id = index. Order is stable; render layer maps id -> sprite/color.
export const TYPES = ['cola', 'pink', 'juice', 'cheese', 'green', 'grape'];

export const SIDES = ['top', 'right', 'bottom', 'left'];
export const SHELF_SIZE = 3;

export const DIRS = {
  up:    { dr: -1, dc: 0, side: 'top' },
  down:  { dr: 1,  dc: 0, side: 'bottom' },
  left:  { dr: 0,  dc: -1, side: 'left' },
  right: { dr: 0,  dc: 1,  side: 'right' },
};

export const idx = (r, c, N) => r * N + c;
export const rc = (i, N) => ({ r: Math.floor(i / N), c: i % N });

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Difficulty ramp. Grid 4->5->6, types 3->6, depth 1->2, more triples over time.
// numTriples cap: N=4 → 3, N=5 → 5, N=6 → 4.
// N=6 cap is deliberately lower (4 instead of 7) because the 6x6 grid's DFS state
// space grows very fast; 7 triples caused genLevel to exhaust retries and the solver
// to take 70-150 s per level. Cap=4 keeps generation reliable and each level solves
// in a few seconds, making the 50-level property gate finish in ~3-4 minutes.
export function levelParams(level) {
  const N = Math.min(6, 4 + Math.floor((level - 1) / 6));
  const numTypes = Math.min(TYPES.length, 3 + Math.floor((level - 1) / 4));
  const maxDepth = Math.min(2, 1 + Math.floor((level - 1) / 4));
  const triplesCap = N >= 6 ? 4 : Math.floor(N * N / 5);
  const numTriples = Math.min(triplesCap, 2 + Math.floor((level - 1) / 2));
  return { level, N, numTypes, numTriples, maxDepth, seed: 1000 + level };
}
