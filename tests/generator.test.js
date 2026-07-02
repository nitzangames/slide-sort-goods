import { test } from 'node:test';
import assert from 'node:assert/strict';
import { genLevel } from '../src/generator.js';
import { levelParams } from '../src/gameData.js';
import { solve } from '../src/solver.js';
import { gridEmpty } from '../src/logic.js';

test('generated levels are non-empty and solvable across difficulties', () => {
  for (let level = 1; level <= 12; level++) {
    const S = genLevel(levelParams(level));
    assert.equal(gridEmpty(S), false, `level ${level} should have goods`);
    // per-type counts are multiples of 3
    const counts = {};
    for (const stack of S.grid) for (const g of stack) counts[g] = (counts[g] || 0) + 1;
    for (const g of Object.keys(counts)) assert.equal(counts[g] % 3, 0, `type ${g} count multiple of 3`);
    assert.ok(solve(S) !== null, `level ${level} must be solvable`);
  }
});

test('same seed => identical level', () => {
  const p = levelParams(5);
  assert.deepEqual(genLevel(p).grid.map((s) => s.slice()),
                   genLevel(p).grid.map((s) => s.slice()));
});

test('50 seeded levels across the ramp are all solvable', () => {
  for (let level = 1; level <= 50; level++) {
    const S = genLevel(levelParams(level));
    assert.ok(S.grid.some((stack) => stack.length > 0), `level ${level} should be non-empty`);
    // per-type counts are multiples of 3
    const counts = {};
    for (const stack of S.grid) for (const g of stack) counts[g] = (counts[g] || 0) + 1;
    for (const g of Object.keys(counts)) assert.equal(counts[g] % 3, 0, `level ${level} type ${g} count not multiple of 3`);
    assert.ok(solve(S, { budget: 400000 }) !== null, `level ${level} unsolvable`);
  }
});
