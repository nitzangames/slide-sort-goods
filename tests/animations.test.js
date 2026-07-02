import { test } from 'node:test';
import assert from 'node:assert/strict';
import { easeOutCubic, createAnim } from '../src/animations.js';

test('easeOutCubic endpoints', () => {
  assert.equal(easeOutCubic(0), 0);
  assert.ok(Math.abs(easeOutCubic(1) - 1) < 1e-9);
});

test('anim completes after its duration', () => {
  const a = createAnim();
  a.add({ type: 'slide', from: 0, to: 5, good: 1 },
        { cellRect: () => ({ x: 0, y: 0, w: 10, h: 10 }) });
  assert.equal(a.active, true);
  for (let i = 0; i < 60; i++) a.update(1 / 60);
  assert.equal(a.active, false);
});

test('exit anim targets its box slot', () => {
  const a = createAnim();
  const layout = {
    cellRect: () => ({ x: 0, y: 0, w: 10, h: 10 }),
    boxSlotRect: (bi, k) => ({ x: 100 + bi, y: k * 10, w: 10, h: 10 }),
  };
  a.add({ type: 'exit', from: 3, box: 1, slot: 2, good: 0 }, layout);
  assert.equal(a.items.length, 1);
  assert.deepEqual(a.items[0].b, { x: 101, y: 20, w: 10, h: 10 });
});
