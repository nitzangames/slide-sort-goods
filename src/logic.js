import { SIDES, DIRS, idx as _idx, rc as _rc } from './gameData.js';

export function createState({ N, numTypes, level = 1 }) {
  const grid = new Array(N * N);
  for (let i = 0; i < grid.length; i++) grid[i] = [];
  return {
    N, numTypes, level,
    grid,
    shelves: { top: [], right: [], bottom: [], left: [] },
    blocked: { top: false, right: false, bottom: false, left: false },
    status: 'play',
  };
}

export function topOf(S, i) {
  const s = S.grid[i];
  return s.length ? s[s.length - 1] : -1;
}

export function cloneState(S) {
  return {
    N: S.N, numTypes: S.numTypes, level: S.level, status: S.status,
    grid: S.grid.map((s) => s.slice()),
    shelves: { top: S.shelves.top.slice(), right: S.shelves.right.slice(),
               bottom: S.shelves.bottom.slice(), left: S.shelves.left.slice() },
    blocked: { ...S.blocked },
  };
}

export function gridEmpty(S) {
  return S.grid.every((s) => s.length === 0);
}

export function shelvesEmpty(S) {
  return SIDES.every((side) => S.shelves[side].length === 0);
}

export function resolveSlide(S, i, dirKey) {
  if (topOf(S, i) < 0) return { kind: 'invalid' };
  const { dr, dc, side } = DIRS[dirKey];
  const N = S.N;
  let { r, c } = _rc(i, N);
  let lastEmpty = i;
  r += dr; c += dc;
  while (r >= 0 && r < N && c >= 0 && c < N) {
    const j = _idx(r, c, N);
    if (S.grid[j].length > 0) {
      // hit a stack: land on last empty cell before it (if any)
      return lastEmpty === i ? { kind: 'invalid' } : { kind: 'move', from: i, to: lastEmpty };
    }
    lastEmpty = j;
    r += dr; c += dc;
  }
  // walked off the edge: exit via this side (unless shelf blocked)
  if (S.blocked[side]) return { kind: 'invalid' };
  return { kind: 'exit', from: i, side };
}
