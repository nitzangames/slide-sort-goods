import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createState, topOf, cloneState, gridEmpty, shelvesEmpty, resolveSlide } from '../src/logic.js';
import { idx } from '../src/gameData.js';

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

function seed(N, cells) { // cells: {i:[stack]} -> state
  const S = createState({ N, numTypes: 6, level: 1 });
  for (const k of Object.keys(cells)) S.grid[+k] = cells[k].slice();
  return S;
}

test('slide with clear path exits via the edge', () => {
  const S = seed(4, { [idx(1, 1, 4)]: [0] });
  assert.deepEqual(resolveSlide(S, idx(1, 1, 4), 'up'),   { kind: 'exit', from: idx(1,1,4), side: 'top' });
  assert.deepEqual(resolveSlide(S, idx(1, 1, 4), 'left'), { kind: 'exit', from: idx(1,1,4), side: 'left' });
});

test('slide stops before a blocking stack', () => {
  const S = seed(4, { [idx(1, 0, 4)]: [0], [idx(1, 3, 4)]: [1] });
  // moving right from col0: stops at col2 (last empty before col3 block)
  assert.deepEqual(resolveSlide(S, idx(1, 0, 4), 'right'), { kind: 'move', from: idx(1,0,4), to: idx(1,2,4) });
});

test('adjacent block = invalid (no room)', () => {
  const S = seed(4, { [idx(1, 1, 4)]: [0], [idx(1, 2, 4)]: [1] });
  assert.deepEqual(resolveSlide(S, idx(1, 1, 4), 'right'), { kind: 'invalid' });
});

test('empty cell and blocked shelf are invalid', () => {
  const S = seed(4, { [idx(1, 1, 4)]: [0] });
  assert.deepEqual(resolveSlide(S, idx(0, 0, 4), 'up'), { kind: 'invalid' }); // empty source
  S.blocked.top = true;
  assert.deepEqual(resolveSlide(S, idx(1, 1, 4), 'up'), { kind: 'invalid' }); // exit into blocked shelf
});
