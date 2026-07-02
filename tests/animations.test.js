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

test('match event pushes 3 delayed pop items and stays active until they complete', () => {
  const a = createAnim();
  const layout = {
    cellRect: () => ({ x: 0, y: 0, w: 10, h: 10 }),
    boxSlotRect: (bi, k) => ({ x: 100 + bi, y: k * 10, w: 10, h: 10 }),
  };
  a.add({ type: 'match', box: 2, good: 3 }, layout);
  assert.equal(a.items.length, 3);
  for (const it of a.items) {
    assert.equal(it.kind, 'pop');
    assert.ok(it.t < 0, 'pop is delayed');
  }
  assert.equal(a.active, true);
  // Advance past the exit-glide delay (DUR = 0.16) but not the full pop duration.
  for (let i = 0; i < 12; i++) a.update(1 / 60); // ~0.2s
  assert.equal(a.active, true, 'pop should still be animating');
  // Advance well past the pop duration (0.22s after the delay).
  for (let i = 0; i < 60; i++) a.update(1 / 60);
  assert.equal(a.active, false);
});
