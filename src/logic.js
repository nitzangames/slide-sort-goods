import { SIDES, DIRS, idx as _idx, rc as _rc, SHELF_SIZE } from './gameData.js';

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

export function checkStatus(S) {
  if (gridEmpty(S) && shelvesEmpty(S)) return 'won';
  if (!gridEmpty(S) && SIDES.every((s) => S.blocked[s])) return 'lost';
  return 'play';
}

export function applyMove(S, i, dirKey) {
  const d = resolveSlide(S, i, dirKey);
  if (d.kind === 'invalid') return { state: S, events: [{ type: 'invalid' }] };

  const S2 = cloneState(S);
  const good = S2.grid[i].pop(); // remove top from source
  const events = [];

  if (d.kind === 'move') {
    S2.grid[d.to].push(good);
    events.push({ type: 'slide', from: i, to: d.to, good });
  } else { // exit
    const side = d.side;
    events.push({ type: 'exit', from: i, side, good });
    const shelf = S2.shelves[side];
    shelf.push(good);
    if (shelf.length === SHELF_SIZE) {
      if (shelf.every((g) => g === shelf[0])) {
        S2.shelves[side] = [];
        events.push({ type: 'match', side, good });
      } else {
        S2.blocked[side] = true;
        events.push({ type: 'block', side });
      }
    }
  }

  S2.status = checkStatus(S2);
  if (S2.status === 'won') events.push({ type: 'won' });
  else if (S2.status === 'lost') events.push({ type: 'lost' });
  return { state: S2, events };
}

export function legalMoves(S) {
  const out = [];
  for (let i = 0; i < S.grid.length; i++) {
    if (S.grid[i].length === 0) continue;
    for (const dir of ['up', 'down', 'left', 'right']) {
      if (resolveSlide(S, i, dir).kind !== 'invalid') out.push({ i, dir });
    }
  }
  return out;
}

export function hashState(S) {
  const g = S.grid.map((s) => s.join('.')).join('|');
  const sh = SIDES.map((side) => S.shelves[side].join('.')).join('|');
  const bl = SIDES.map((side) => (S.blocked[side] ? '1' : '0')).join('');
  return `${g}#${sh}#${bl}`;
}
