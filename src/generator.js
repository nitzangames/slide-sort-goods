import { createState, topOf } from './logic.js';
import { solve } from './solver.js';
import { DIRS, SIDES, idx, rc, mulberry32 } from './gameData.js';

// From resting cell `i`, is the straight path to `side`'s edge clear (exclusive of i)?
function laneClearToEdge(S, i, dirKey) {
  const { dr, dc } = DIRS[dirKey];
  let { r, c } = rc(i, S.N);
  r += dr; c += dc;
  while (r >= 0 && r < S.N && c >= 0 && c < S.N) {
    if (S.grid[idx(r, c, S.N)].length > 0) return false;
    r += dr; c += dc;
  }
  return true;
}

const DIR_FOR_SIDE = { top: 'up', bottom: 'down', left: 'left', right: 'right' };

// Place one good of `type` heading to `side`: pick a cell whose lane to that edge is clear.
// mode: 'new' (empty cell) or 'stack' (on top of an existing stack, up to maxDepth).
function placeReverseExit(S, type, side, rng, maxDepth) {
  const dirKey = DIR_FOR_SIDE[side];
  const news = [], stacks = [];
  for (let i = 0; i < S.grid.length; i++) {
    if (!laneClearToEdge(S, i, dirKey)) continue;
    if (S.grid[i].length === 0) news.push(i);
    else if (S.grid[i].length < maxDepth) stacks.push(i);
  }
  // Prefer stacking sometimes to create buried FIFO depth, else new cell.
  const pool = (stacks.length && rng() < 0.4) ? stacks : (news.length ? news : stacks);
  if (!pool.length) return false;
  const i = pool[Math.floor(rng() * pool.length)];
  S.grid[i].push(type);
  return true;
}

export function genLevel(params, maxRetries = 60) {
  const { N, numTypes, numTriples, maxDepth, seed } = params;
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    const rng = mulberry32(seed + attempt * 7919);
    const S = createState({ N, numTypes, level: 1 });
    let ok = true;
    for (let t = 0; t < numTriples && ok; t++) {
      const type = Math.floor(rng() * numTypes);
      const side = SIDES[Math.floor(rng() * SIDES.length)];
      for (let k = 0; k < 3; k++) {
        if (!placeReverseExit(S, type, side, rng, maxDepth)) { ok = false; break; }
      }
    }
    if (!ok) continue;
    S.level = params.level ?? 1;
    if (solve(S) !== null) return S;
  }
  throw new Error(`genLevel failed for ${JSON.stringify(params)}`);
}
