import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createState, topOf, cloneState, gridEmpty, shelvesEmpty } from '../src/logic.js';

test('createState builds an empty board', () => {
  const S = createState({ N: 4, numTypes: 3, level: 1 });
  assert.equal(S.N, 4);
  assert.equal(S.grid.length, 16);
  assert.ok(gridEmpty(S));
  assert.ok(shelvesEmpty(S));
  assert.equal(topOf(S, 0), -1);
  assert.equal(S.status, 'play');
});

test('cloneState is independent', () => {
  const S = createState({ N: 4, numTypes: 3, level: 1 });
  S.grid[0].push(2);
  S.shelves.top.push(1);
  const C = cloneState(S);
  C.grid[0].push(5);
  C.shelves.top.push(5);
  assert.equal(S.grid[0].length, 1);
  assert.equal(S.shelves.top.length, 1);
  assert.equal(topOf(S, 0), 2);
});
