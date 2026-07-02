import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  EMPTY, createState, cloneState, gridEmpty, boxesEmpty, laneOf, findBox,
  resolveSlide, applyMove, checkStatus, legalMoves, hashState,
} from '../src/logic.js';
import { idx } from '../src/gameData.js';

function seed(N, cells = {}, boxes = []) {
  const S = createState({ N, numTypes: 6, boxes, level: 1 });
  for (const k of Object.keys(cells)) S.grid[+k] = cells[k];
  return S;
}

test('createState builds an empty board with empty boxes', () => {
  const S = createState({ N: 4, numTypes: 3, boxes: [{ side: 'top', lane: 1 }], level: 1 });
  assert.equal(S.grid.length, 16);
  assert.ok(S.grid.every((g) => g === EMPTY));
  assert.ok(gridEmpty(S) && boxesEmpty(S));
  assert.deepEqual(S.boxes, [{ side: 'top', lane: 1, goods: [], blocked: false }]);
  assert.equal(S.status, 'play');
});

test('cloneState is independent', () => {
  const S = seed(4, { 0: 2 }, [{ side: 'left', lane: 0 }]);
  S.boxes[0].goods.push(1);
  const C = cloneState(S);
  C.grid[0] = 5;
  C.boxes[0].goods.push(5);
  C.boxes[0].blocked = true;
  assert.equal(S.grid[0], 2);
  assert.deepEqual(S.boxes[0].goods, [1]);
  assert.equal(S.boxes[0].blocked, false);
});

test('laneOf and findBox', () => {
  assert.equal(laneOf(idx(2, 3, 4), 4, 'top'), 3);    // column for vertical
  assert.equal(laneOf(idx(2, 3, 4), 4, 'right'), 2);  // row for horizontal
  const S = seed(4, {}, [{ side: 'right', lane: 2 }]);
  assert.equal(findBox(S, 'right', 2), 0);
  assert.equal(findBox(S, 'right', 1), -1);
  assert.equal(findBox(S, 'left', 2), -1);
});

test('slide stops at the wall when no box is on the lane', () => {
  const S = seed(4, { [idx(2, 1, 4)]: 0 });
  assert.deepEqual(resolveSlide(S, idx(2, 1, 4), 'up'),
    { kind: 'move', from: idx(2, 1, 4), to: idx(0, 1, 4) });
});

test('slide stops before a blocking good; adjacent block = invalid', () => {
  const S = seed(4, { [idx(1, 0, 4)]: 0, [idx(1, 3, 4)]: 1 });
  assert.deepEqual(resolveSlide(S, idx(1, 0, 4), 'right'),
    { kind: 'move', from: idx(1, 0, 4), to: idx(1, 2, 4) });
  const T = seed(4, { [idx(1, 1, 4)]: 0, [idx(1, 2, 4)]: 1 });
  assert.deepEqual(resolveSlide(T, idx(1, 1, 4), 'right'), { kind: 'invalid' });
});

test('clear path into an aligned box = exit; wrong lane = wall stop', () => {
  const S = seed(4, { [idx(2, 1, 4)]: 0, [idx(2, 2, 4)]: 0 }, [{ side: 'top', lane: 1 }]);
  assert.deepEqual(resolveSlide(S, idx(2, 1, 4), 'up'),
    { kind: 'exit', from: idx(2, 1, 4), box: 0 });
  // column 2 has no box: wall stop instead
  assert.deepEqual(resolveSlide(S, idx(2, 2, 4), 'up'),
    { kind: 'move', from: idx(2, 2, 4), to: idx(0, 2, 4) });
});

test('blocked box = wall stop; at the edge cell it is invalid', () => {
  const S = seed(4, { [idx(2, 1, 4)]: 0 }, [{ side: 'top', lane: 1 }]);
  S.boxes[0].blocked = true;
  assert.deepEqual(resolveSlide(S, idx(2, 1, 4), 'up'),
    { kind: 'move', from: idx(2, 1, 4), to: idx(0, 1, 4) });
  const T = seed(4, { [idx(0, 1, 4)]: 0 }, [{ side: 'top', lane: 1 }]);
  T.boxes[0].blocked = true;
  assert.deepEqual(resolveSlide(T, idx(0, 1, 4), 'up'), { kind: 'invalid' });
});

test('empty source cell is invalid and leaves state unchanged', () => {
  const S = seed(4, {});
  assert.deepEqual(resolveSlide(S, 0, 'up'), { kind: 'invalid' });
  const res = applyMove(S, 0, 'up');
  assert.equal(res.state, S);
  assert.deepEqual(res.events, [{ type: 'invalid' }]);
});

test('exit fills slots in order; 3 identical clear and win', () => {
  let S = seed(4,
    { [idx(1, 1, 4)]: 0, [idx(2, 1, 4)]: 0, [idx(3, 1, 4)]: 0 },
    [{ side: 'top', lane: 1 }]);
  let res = applyMove(S, idx(1, 1, 4), 'up');
  assert.ok(res.events.some((e) => e.type === 'exit' && e.box === 0 && e.slot === 0));
  S = res.state;
  ({ state: S } = applyMove(S, idx(2, 1, 4), 'up'));
  assert.deepEqual(S.boxes[0].goods, [0, 0]);
  res = applyMove(S, idx(3, 1, 4), 'up');
  S = res.state;
  assert.ok(res.events.some((e) => e.type === 'exit' && e.slot === 2));
  assert.ok(res.events.some((e) => e.type === 'match' && e.box === 0 && e.good === 0));
  assert.ok(res.events.some((e) => e.type === 'won'));
  assert.deepEqual(S.boxes[0].goods, []);
  assert.equal(S.status, 'won');
});

test('3 mixed goods block the box and lose immediately', () => {
  let S = seed(4,
    { [idx(1, 1, 4)]: 0, [idx(2, 1, 4)]: 1, [idx(3, 1, 4)]: 2 },
    [{ side: 'top', lane: 1 }]);
  ({ state: S } = applyMove(S, idx(1, 1, 4), 'up'));
  ({ state: S } = applyMove(S, idx(2, 1, 4), 'up'));
  const res = applyMove(S, idx(3, 1, 4), 'up');
  S = res.state;
  assert.equal(S.boxes[0].blocked, true);
  assert.ok(res.events.some((e) => e.type === 'block' && e.box === 0));
  assert.ok(res.events.some((e) => e.type === 'lost'));
  assert.equal(S.status, 'lost');
  assert.equal(checkStatus(S), 'lost');
});

test('legalMoves lists only playable slides', () => {
  const S = seed(3, { [idx(1, 1, 3)]: 0 });
  const moves = legalMoves(S);
  assert.equal(moves.length, 4);
  assert.deepEqual(new Set(moves.map((m) => m.dir)), new Set(['up', 'down', 'left', 'right']));
  // fully fenced-in good has no moves
  const T = seed(3, {
    [idx(1, 1, 3)]: 0,
    [idx(0, 1, 3)]: 1, [idx(2, 1, 3)]: 1, [idx(1, 0, 3)]: 1, [idx(1, 2, 3)]: 1,
  });
  assert.ok(!legalMoves(T).some((m) => m.i === idx(1, 1, 3)));
});

test('hashState distinguishes grid, box goods, and blocked flag', () => {
  const mk = () => seed(3, { 0: 1 }, [{ side: 'top', lane: 0 }]);
  const A = mk(), B = mk();
  assert.equal(hashState(A), hashState(B));
  B.grid[0] = 2;
  assert.notEqual(hashState(A), hashState(B));
  const C = mk();
  C.boxes[0].goods.push(1);
  assert.notEqual(hashState(A), hashState(C));
  const D = mk();
  D.boxes[0].blocked = true;
  assert.notEqual(hashState(A), hashState(D));
});
