import { test } from 'node:test';
import assert from 'node:assert/strict';
import { genLevel } from '../src/generator.js';
import { levelParams, SIDES } from '../src/gameData.js';
import { EMPTY } from '../src/logic.js';
import { solve } from '../src/solver.js';

function typeCounts(S) {
  const counts = {};
  for (const g of S.grid) if (g !== EMPTY) counts[g] = (counts[g] || 0) + 1;
  return counts;
}

test('genLevel returns a valid, solvable level', () => {
  const p = levelParams(1);
  const S = genLevel(p);
  assert.equal(S.N, p.N);
  assert.equal(S.boxes.length, p.numBoxes);
  assert.equal(new Set(S.boxes.map((b) => `${b.side}:${b.lane}`)).size, S.boxes.length);
  for (const b of S.boxes) {
    assert.ok(SIDES.includes(b.side));
    assert.ok(b.lane >= 0 && b.lane < S.N);
    assert.deepEqual(b.goods, []);
    assert.equal(b.blocked, false);
  }
  const counts = typeCounts(S);
  assert.ok(Object.keys(counts).length > 0);
  for (const t of Object.keys(counts)) assert.equal(counts[t] % 3, 0);
  assert.ok(solve(S) !== null);
});

test('same seed => identical level', () => {
  const p = levelParams(3);
  const a = genLevel(p), b = genLevel(p);
  assert.deepEqual(a.grid, b.grid);
  assert.deepEqual(a.boxes, b.boxes);
});

test('40 seeded levels across the ramp are all solvable', () => {
  for (let level = 1; level <= 40; level++) {
    const S = genLevel(levelParams(level));
    assert.ok(S.grid.some((g) => g !== EMPTY), `level ${level} should be non-empty`);
    const counts = typeCounts(S);
    for (const t of Object.keys(counts)) {
      assert.equal(counts[t] % 3, 0, `level ${level} type ${t} count not multiple of 3`);
    }
    assert.ok(solve(S, { budget: 400000 }) !== null, `level ${level} unsolvable`);
  }
});
