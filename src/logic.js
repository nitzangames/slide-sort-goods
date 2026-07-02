import { DIRS, idx as _idx, rc as _rc, BOX_SIZE } from './gameData.js';

export const EMPTY = -1;

const DIR_KEYS = Object.keys(DIRS);

// boxes (input): [{ side, lane }] — lane is a column index for top/bottom
// boxes, a row index for left/right boxes.
export function createState({ N, numTypes, boxes = [], level = 1 }) {
  return {
    N, numTypes, level,
    grid: new Array(N * N).fill(EMPTY),
    boxes: boxes.map((b) => ({ side: b.side, lane: b.lane, goods: [], blocked: false })),
    status: 'play',
  };
}

export function cloneState(S) {
  return {
    N: S.N, numTypes: S.numTypes, level: S.level, status: S.status,
    grid: S.grid.slice(),
    boxes: S.boxes.map((b) => ({ side: b.side, lane: b.lane, goods: b.goods.slice(), blocked: b.blocked })),
  };
}

export function gridEmpty(S) {
  return S.grid.every((g) => g === EMPTY);
}

export function boxesEmpty(S) {
  return S.boxes.every((b) => b.goods.length === 0);
}

export function laneOf(i, N, side) {
  const { r, c } = _rc(i, N);
  return (side === 'top' || side === 'bottom') ? c : r;
}

export function findBox(S, side, lane) {
  return S.boxes.findIndex((b) => b.side === side && b.lane === lane);
}

export function resolveSlide(S, i, dirKey) {
  if (S.grid[i] === EMPTY) return { kind: 'invalid' };
  const { dr, dc, side } = DIRS[dirKey];
  const N = S.N;
  let { r, c } = _rc(i, N);
  let last = i;
  r += dr; c += dc;
  let offBoard = true;
  while (r >= 0 && r < N && c >= 0 && c < N) {
    const j = _idx(r, c, N);
    if (S.grid[j] !== EMPTY) { offBoard = false; break; } // blocked: stop at `last`
    last = j;
    r += dr; c += dc;
  }
  if (offBoard) {
    const bi = findBox(S, side, laneOf(i, N, side));
    const box = bi >= 0 ? S.boxes[bi] : null;
    if (box && !box.blocked && box.goods.length < BOX_SIZE) {
      return { kind: 'exit', from: i, box: bi };
    }
  }
  // no usable box there: the good stops on the board (wall or blocker)
  return last === i ? { kind: 'invalid' } : { kind: 'move', from: i, to: last };
}

export function checkStatus(S) {
  if (S.boxes.some((b) => b.blocked)) return 'lost';
  if (gridEmpty(S) && boxesEmpty(S)) return 'won';
  return 'play';
}

export function applyMove(S, i, dirKey) {
  const d = resolveSlide(S, i, dirKey);
  if (d.kind === 'invalid') return { state: S, events: [{ type: 'invalid' }] };

  const S2 = cloneState(S);
  const good = S2.grid[i];
  S2.grid[i] = EMPTY;
  const events = [];

  if (d.kind === 'move') {
    S2.grid[d.to] = good;
    events.push({ type: 'slide', from: i, to: d.to, good });
  } else { // exit into box
    const box = S2.boxes[d.box];
    events.push({ type: 'exit', from: i, box: d.box, slot: box.goods.length, good });
    box.goods.push(good);
    if (box.goods.length === BOX_SIZE) {
      if (box.goods.every((g) => g === box.goods[0])) {
        box.goods = [];
        events.push({ type: 'match', box: d.box, good });
      } else {
        box.blocked = true;
        events.push({ type: 'block', box: d.box });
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
    if (S.grid[i] === EMPTY) continue;
    for (const dir of DIR_KEYS) {
      if (resolveSlide(S, i, dir).kind !== 'invalid') out.push({ i, dir });
    }
  }
  return out;
}

export function hashState(S) {
  const g = S.grid.join(',');
  const b = S.boxes
    .map((x) => `${x.side}${x.lane}:${x.goods.join('.')}${x.blocked ? '!' : ''}`)
    .join('|');
  return `${g}#${b}`;
}
