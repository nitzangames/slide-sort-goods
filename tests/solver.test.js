import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createState, applyMove } from '../src/logic.js';
import { idx } from '../src/gameData.js';
import { solve } from '../src/solver.js';

test('solves a trivial 3-of-a-kind board', () => {
  const S = createState({ N: 3, numTypes: 1, level: 1 });
  S.grid[idx(0,0,3)] = [0]; S.grid[idx(1,1,3)] = [0]; S.grid[idx(2,2,3)] = [0];
  const sol = solve(S);
  assert.ok(Array.isArray(sol));
  // replay solution -> board won
  let cur = S;
  for (const m of sol) ({ state: cur } = applyMove(cur, m.i, m.dir));
  assert.equal(cur.status, 'won');
});

test('returns null for an unsolvable board', () => {
  // two goods of a type that can never form a triple -> unsolvable
  const S = createState({ N: 3, numTypes: 2, level: 1 });
  S.grid[idx(0,0,3)] = [0]; S.grid[idx(2,2,3)] = [1];
  assert.equal(solve(S, { budget: 20000 }), null);
});
