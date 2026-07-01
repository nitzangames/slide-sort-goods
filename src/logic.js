import { SIDES } from './gameData.js';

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
