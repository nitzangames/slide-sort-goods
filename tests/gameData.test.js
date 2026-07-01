import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TYPES, DIRS, SIDES, SHELF_SIZE, VERSION, idx, rc } from '../src/gameData.js';

test('constants are well-formed', () => {
  assert.equal(TYPES.length, 6);
  assert.equal(SHELF_SIZE, 3);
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
