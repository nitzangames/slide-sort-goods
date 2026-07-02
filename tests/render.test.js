import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createState } from '../src/logic.js';
import { computeLayout, uiButtons } from '../src/render.js';
import { idx } from '../src/gameData.js';

const W = 1080, H = 1920;

test('layout centers grid, hit-tests cells, and fits trays on canvas', () => {
  const boxes = [
    { side: 'top', lane: 2 }, { side: 'right', lane: 1 },
    { side: 'bottom', lane: 0 }, { side: 'left', lane: 4 },
  ];
  const S = createState({ N: 5, numTypes: 6, boxes, level: 3 });
  const L = computeLayout(S, W, H);
  assert.ok(L.cell > 0 && L.slot > 0 && L.ox >= 0 && L.oy >= 0);
  const r = L.cellRect(idx(2, 2, 5));
  assert.equal(L.hitTest(r.x + r.w / 2, r.y + r.h / 2).cell, idx(2, 2, 5));
  assert.equal(L.hitTest(-50, -50), null);
  for (let bi = 0; bi < boxes.length; bi++) {
    for (let k = 0; k < 3; k++) {
      const s = L.boxSlotRect(bi, k);
      assert.ok(s.x >= 0 && s.y >= 0 && s.x + s.w <= W && s.y + s.h <= H,
        `box ${bi} slot ${k} off canvas`);
    }
  }
});

test('box trays align with their lanes, slot 0 deepest', () => {
  const boxes = [{ side: 'top', lane: 2 }, { side: 'right', lane: 1 }];
  const S = createState({ N: 5, numTypes: 6, boxes, level: 1 });
  const L = computeLayout(S, W, H);
  // top box, column 2: slots stack vertically above the board, centered on the column
  const t0 = L.boxSlotRect(0, 0), t2 = L.boxSlotRect(0, 2);
  const colCenter = L.ox + 2 * L.cell + L.cell / 2;
  assert.ok(Math.abs((t0.x + t0.w / 2) - colCenter) < 1.5);
  assert.ok(t0.y < t2.y, 'slot 0 is farther from the board');
  assert.ok(t2.y + t2.h <= L.oy, 'tray sits fully above the board');
  // right box, row 1: slots extend rightward, centered on the row
  const r0 = L.boxSlotRect(1, 0), r2 = L.boxSlotRect(1, 2);
  const rowCenter = L.oy + 1 * L.cell + L.cell / 2;
  assert.ok(Math.abs((r0.y + r0.h / 2) - rowCenter) < 1.5);
  assert.ok(r0.x > r2.x, 'slot 0 is farther from the board');
  assert.ok(r2.x >= L.ox + L.gridPx, 'tray sits fully right of the board');
});

test('N=6 layout (shipped max) fits trays on canvas and stays lane-centered', () => {
  const boxes = [
    { side: 'top', lane: 5 }, { side: 'right', lane: 0 },
    { side: 'bottom', lane: 3 }, { side: 'left', lane: 2 },
  ];
  const S = createState({ N: 6, numTypes: 6, boxes, level: 40 });
  const L = computeLayout(S, W, H);
  for (let bi = 0; bi < boxes.length; bi++) {
    for (let k = 0; k < 3; k++) {
      const s = L.boxSlotRect(bi, k);
      assert.ok(s.x >= 0 && s.y >= 0 && s.x + s.w <= W && s.y + s.h <= H,
        `box ${bi} slot ${k} off canvas`);
    }
  }
  // top box, column 5: tray centered on the column
  const t0 = L.boxSlotRect(0, 0);
  const topColCenter = L.ox + 5 * L.cell + L.cell / 2;
  assert.ok(Math.abs((t0.x + t0.w / 2) - topColCenter) < 1.5);
  // right box, row 0: tray centered on the row
  const r0 = L.boxSlotRect(1, 0);
  const rightRowCenter = L.oy + 0 * L.cell + L.cell / 2;
  assert.ok(Math.abs((r0.y + r0.h / 2) - rightRowCenter) < 1.5);
  // bottom box, column 3: tray centered on the column
  const b0 = L.boxSlotRect(2, 0);
  const bottomColCenter = L.ox + 3 * L.cell + L.cell / 2;
  assert.ok(Math.abs((b0.x + b0.w / 2) - bottomColCenter) < 1.5);
  // left box, row 2: tray centered on the row
  const l0 = L.boxSlotRect(3, 0);
  const leftRowCenter = L.oy + 2 * L.cell + L.cell / 2;
  assert.ok(Math.abs((l0.y + l0.h / 2) - leftRowCenter) < 1.5);
});

test('lost overlay exposes undo and retry buttons', () => {
  const S = createState({ N: 4, numTypes: 3, boxes: [{ side: 'top', lane: 0 }], level: 1 });
  const L = computeLayout(S, W, H);
  const btns = uiButtons('lost', L, W, H);
  assert.ok(btns.undo && btns.retry);
  assert.ok(btns.undo.x + btns.undo.w <= btns.retry.x, 'buttons do not overlap');
});
