import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createState, applyMove } from '../src/logic.js';
import { idx } from '../src/gameData.js';
import { solve } from '../src/solver.js';

test('solves a single-triple board with one lane-aligned box', () => {
  const S = createState({ N: 3, numTypes: 1, boxes: [{ side: 'top', lane: 0 }], level: 1 });
  S.grid[idx(0, 0, 3)] = 0;
  S.grid[idx(1, 1, 3)] = 0;
  S.grid[idx(2, 2, 3)] = 0;
  const sol = solve(S);
  assert.ok(Array.isArray(sol));
  let cur = S;
  for (const m of sol) ({ state: cur } = applyMove(cur, m.i, m.dir));
  assert.equal(cur.status, 'won');
});

test('returns null when no triple can ever form', () => {
  const S = createState({ N: 3, numTypes: 2, boxes: [{ side: 'top', lane: 0 }], level: 1 });
  S.grid[idx(0, 0, 3)] = 0;
  S.grid[idx(2, 2, 3)] = 1;
  assert.equal(solve(S, { budget: 20000 }), null);
});

test('avoids blocking: solves when a wrong-order exit would lose', () => {
  // Column 0 box; two types must be routed in matched triples.
  const S = createState({ N: 4, numTypes: 2, boxes: [{ side: 'top', lane: 0 }], level: 1 });
  S.grid[idx(1, 0, 4)] = 0;
  S.grid[idx(2, 0, 4)] = 1;
  S.grid[idx(3, 0, 4)] = 0;
  S.grid[idx(1, 2, 4)] = 0;
  S.grid[idx(2, 2, 4)] = 1;
  S.grid[idx(3, 2, 4)] = 1;
  const sol = solve(S);
  assert.ok(Array.isArray(sol));
  let cur = S;
  for (const m of sol) ({ state: cur } = applyMove(cur, m.i, m.dir));
  assert.equal(cur.status, 'won');
});
