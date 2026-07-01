import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createState, topOf, cloneState, gridEmpty, shelvesEmpty, resolveSlide, applyMove, checkStatus, legalMoves, hashState } from '../src/logic.js';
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

test('exit appends to shelf; 3 identical clear', () => {
  let S = createState({ N: 4, numTypes: 3, level: 1 });
  S.grid[idx(1,1,4)] = [0]; S.grid[idx(2,1,4)] = [0]; S.grid[idx(3,1,4)] = [0];
  ({ state: S } = applyMove(S, idx(1,1,4), 'up')); // shelf.top = [0]
  ({ state: S } = applyMove(S, idx(2,1,4), 'up')); // [0,0]
  const res = applyMove(S, idx(3,1,4), 'up');      // [0,0,0] -> match
  S = res.state;
  assert.deepEqual(S.shelves.top, []);
  assert.ok(res.events.some((e) => e.type === 'match' && e.good === 0));
  assert.ok(gridEmpty(S) && shelvesEmpty(S));
  assert.equal(S.status, 'won');
});

test('3 non-matching goods block the shelf', () => {
  let S = createState({ N: 4, numTypes: 3, level: 1 });
  S.grid[idx(1,1,4)] = [0]; S.grid[idx(2,1,4)] = [1]; S.grid[idx(3,1,4)] = [2];
  ({ state: S } = applyMove(S, idx(1,1,4), 'up'));
  ({ state: S } = applyMove(S, idx(2,1,4), 'up'));
  const res = applyMove(S, idx(3,1,4), 'up');
  S = res.state;
  assert.equal(S.blocked.top, true);
  assert.ok(res.events.some((e) => e.type === 'block' && e.side === 'top'));
  // further exit via top now invalid
  S.grid[idx(0,0,4)] = [0];
  assert.deepEqual(applyMove(S, idx(0,0,4), 'up').events, [{ type: 'invalid' }]);
});

test('invalid move leaves state unchanged', () => {
  const S = createState({ N: 4, numTypes: 3, level: 1 });
  const res = applyMove(S, 0, 'up'); // empty source
  assert.equal(res.state, S);
  assert.deepEqual(res.events, [{ type: 'invalid' }]);
});

test('legalMoves lists only playable slides', () => {
  const S = createState({ N: 3, numTypes: 3, level: 1 });
  S.grid[idx(1,1,3)] = [0]; // center of 3x3, all 4 dirs clear to edge
  const moves = legalMoves(S);
  assert.equal(moves.length, 4);
  assert.deepEqual(new Set(moves.map((m) => m.dir)), new Set(['up','down','left','right']));
});

test('hashState is stable and distinguishes states', () => {
  const A = createState({ N: 3, numTypes: 3, level: 1 });
  const B = createState({ N: 3, numTypes: 3, level: 1 });
  assert.equal(hashState(A), hashState(B));
  B.grid[0] = [2];
  assert.notEqual(hashState(A), hashState(B));
});
