import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TYPES, DIRS, SIDES, BOX_SIZE, VERSION, idx, rc, levelParams } from '../src/gameData.js';

test('constants are well-formed', () => {
  assert.equal(TYPES.length, 6);
  assert.equal(BOX_SIZE, 3);
  assert.deepEqual(SIDES, ['top', 'right', 'bottom', 'left']);
  for (const k of ['up', 'down', 'left', 'right']) {
    assert.ok(SIDES.includes(DIRS[k].side));
    assert.equal(typeof DIRS[k].dr, 'number');
  }
  assert.match(VERSION, /^\d+\.\d+\.\d+$/);
});

test('idx/rc round-trip', () => {
  const N = 5;
  assert.equal(idx(2, 3, N), 13);
  assert.deepEqual(rc(13, N), { r: 2, c: 3 });
});

test('levelParams ramps and stays in bounds', () => {
  for (let level = 1; level <= 60; level++) {
    const p = levelParams(level);
    assert.ok(p.N >= 4 && p.N <= 6, `level ${level} N`);
    assert.ok(p.numTypes >= 3 && p.numTypes <= TYPES.length, `level ${level} types`);
    assert.ok(p.numBoxes >= 3 && p.numBoxes <= 5, `level ${level} boxes`);
    assert.ok(p.numTriples >= 2 && p.numTriples * 3 <= p.N * p.N, `level ${level} triples`);
    assert.ok(p.scrambles >= 0, `level ${level} scrambles`);
    assert.equal(typeof p.seed, 'number');
  }
  assert.equal(levelParams(1).N, 4);
  assert.equal(levelParams(60).N, 6);
});
