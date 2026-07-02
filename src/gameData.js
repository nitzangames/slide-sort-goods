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
// more un-slide scrambling over time. numTriples capped at N*N/5 so boards
// keep breathing room for sliding.
export function levelParams(level) {
  const N = Math.min(6, 4 + Math.floor((level - 1) / 8));
  const numTypes = Math.min(TYPES.length, 3 + Math.floor((level - 1) / 4));
  const numBoxes = Math.min(5, 3 + Math.floor((level - 1) / 6));
  const numTriples = Math.min(Math.floor((N * N) / 5), 2 + Math.floor((level - 1) / 3));
  const scrambles = Math.min(12, level - 1);
  return { level, N, numTypes, numBoxes, numTriples, scrambles, seed: 1000 + level };
}
