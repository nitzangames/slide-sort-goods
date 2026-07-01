import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createState } from '../src/logic.js';
import { computeLayout } from '../src/render.js';
import { idx } from '../src/gameData.js';

test('layout centers the grid and hit-tests cells', () => {
  const S = createState({ N: 5, numTypes: 6, level: 3 });
  const L = computeLayout(S, 1080, 1920);
  assert.ok(L.cell > 0 && L.ox >= 0 && L.oy >= 0);
  const r = L.cellRect(idx(2, 2, 5));
  const hit = L.hitTest(r.x + r.w / 2, r.y + r.h / 2);
  assert.equal(hit.cell, idx(2, 2, 5));
  assert.equal(L.hitTest(-50, -50), null);
});
