export const VERSION = '0.3.0';

// type id = index. Order is stable; render layer maps id -> sprite/color.
export const TYPES = ['cola', 'pink', 'juice', 'cheese', 'green', 'grape'];

export const SIDES = ['top', 'right', 'bottom', 'left'];
export const BOX_SIZE = 3;

export const DIRS = {
  up:    { dr: -1, dc: 0, side: 'top' },
  down:  { dr: 1,  dc: 0, side: 'bottom' },
  left:  { dr: 0, dc: -1, side: 'left' },
  right: { dr: 0, dc: 1,  side: 'right' },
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

// Difficulty ramp. Grid 4->5->6, types 3->6, boxes 3->5, more triples and
// more un-slide scrambling over time. numTriples is bounded by placement
// capacity: at generation time every triple occupies 3 cells of one box's
// lane, so a lane fits floor(N/3) triples and the whole board fits
// numBoxes * floor(N/3); keep 1 headroom so lanes aren't packed to the
// last cell (lane crossings would starve retries). The N>=6 cap of 4
// keeps 6x6 placement success high (~71% per attempt vs 19% at 5,
// measured) and bounds solver-gate search cost.
export function levelParams(level) {
  const N = Math.min(6, 4 + Math.floor((level - 1) / 8));
  const numTypes = Math.min(TYPES.length, 3 + Math.floor((level - 1) / 4));
  const numBoxes = Math.min(5, 3 + Math.floor((level - 1) / 6));
  const capacity = numBoxes * Math.floor(N / 3) - 1;
  const areaCap = N >= 6 ? 4 : Math.floor((N * N) / 5);
  const numTriples = Math.min(capacity, areaCap, 2 + Math.floor((level - 1) / 3));
  const scrambles = Math.min(12, level - 1);
  return { level, N, numTypes, numBoxes, numTriples, scrambles, seed: 1000 + level };
}
