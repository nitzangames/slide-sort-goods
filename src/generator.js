import { createState, EMPTY, findBox, laneOf } from './logic.js';
import { solve } from './solver.js';
import { DIRS, SIDES, idx, rc, mulberry32 } from './gameData.js';

function shuffle(arr, rng) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// Pick numBoxes distinct (side, lane) border positions.
function placeBoxes(N, numBoxes, rng) {
  const all = [];
  for (const side of SIDES) for (let lane = 0; lane < N; lane++) all.push({ side, lane });
  return shuffle(all, rng).slice(0, numBoxes);
}

// Cells of a box's lane, ordered from the box's edge inward.
function laneCellsFromEdge(N, side, lane) {
  const out = [];
  for (let k = 0; k < N; k++) {
    if (side === 'top') out.push(idx(k, lane, N));
    else if (side === 'bottom') out.push(idx(N - 1 - k, lane, N));
    else if (side === 'left') out.push(idx(lane, k, N));
    else out.push(idx(lane, N - 1 - k, N)); // right
  }
  return out;
}

// Open cells of a box's lane, from the edge inward, stopping at the first
// occupied cell (cells beyond a good are unreachable from the edge).
function openLaneCells(S, box) {
  const open = [];
  for (const j of laneCellsFromEdge(S.N, box.side, box.lane)) {
    if (S.grid[j] !== EMPTY) break;
    open.push(j);
  }
  return open;
}

// Reverse of a forward exit: rest `type` on a lane cell whose path to the
// box's edge is clear. Later goods of the same triple can only rest BETWEEN
// this good and the edge, so leave `reserve` closer-to-edge cells free for
// them — otherwise the triple strands itself. Forward, this good slides back
// out into the box.
function unExit(S, box, type, reserve, rng) {
  const open = openLaneCells(S, box);
  if (open.length < reserve + 1) return false;
  const choices = open.slice(reserve);
  S.grid[choices[Math.floor(rng() * choices.length)]] = type;
  return true;
}

// Reverse of a plain board slide: a good resting at j could have arrived
// sliding in dir d only if it genuinely stops at j — a good directly ahead,
// or the wall on a lane with NO box on that side (a usable box would have
// swallowed it instead). Pull it backwards along -d to any clear cell.
function unSlide(S, rng) {
  const N = S.N;
  const occupied = [];
  for (let i = 0; i < S.grid.length; i++) if (S.grid[i] !== EMPTY) occupied.push(i);
  shuffle(occupied, rng);
  const dirs = ['up', 'down', 'left', 'right'];
  for (const j of occupied) {
    shuffle(dirs, rng);
    for (const d of dirs) {
      const { dr, dc, side } = DIRS[d];
      const { r, c } = rc(j, N);
      const ar = r + dr, ac = c + dc;
      const offAhead = ar < 0 || ar >= N || ac < 0 || ac >= N;
      const stopsAtJ = offAhead
        ? findBox(S, side, laneOf(j, N, side)) === -1
        : S.grid[idx(ar, ac, N)] !== EMPTY;
      if (!stopsAtJ) continue;
      const back = [];
      let br = r - dr, bc = c - dc;
      while (br >= 0 && br < N && bc >= 0 && bc < N && S.grid[idx(br, bc, N)] === EMPTY) {
        back.push(idx(br, bc, N));
        br -= dr; bc -= dc;
      }
      if (!back.length) continue;
      const k = back[Math.floor(rng() * back.length)];
      S.grid[k] = S.grid[j];
      S.grid[j] = EMPTY;
      return true;
    }
  }
  return false;
}

export function genLevel(params, maxRetries = 120) {
  const { N, numTypes, numBoxes, numTriples, scrambles = 0, seed } = params;
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    const rng = mulberry32(seed + attempt * 7919);
    const boxes = placeBoxes(N, numBoxes, rng);
    const S = createState({ N, numTypes, boxes, level: params.level ?? 1 });
    let ok = true;
    for (let t = 0; t < numTriples && ok; t++) {
      const type = Math.floor(rng() * numTypes);
      // Only boxes whose lane can still fit a whole triple are viable.
      const viable = S.boxes.filter((b) => openLaneCells(S, b).length >= 3);
      if (!viable.length) { ok = false; break; }
      const box = viable[Math.floor(rng() * viable.length)];
      for (let k = 0; k < 3; k++) {
        if (!unExit(S, box, type, 2 - k, rng)) { ok = false; break; }
      }
    }
    if (!ok) continue;
    for (let s = 0; s < scrambles; s++) unSlide(S, rng); // best-effort
    // Bounded gate budget: DFS misses hold every cloned state plus
    // O(depth) path copies, so memory scales hard with budget and board
    // size (a 50k miss on N>=5 boards allocates gigabytes). 20k keeps a
    // miss cheap and still verifies all ramp levels (measured).
    if (solve(S, { budget: 20000 }) !== null) return S;
  }
  throw new Error(`genLevel failed for ${JSON.stringify(params)}`);
}
