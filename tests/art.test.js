import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawGood, GOOD_COLORS, PALETTE } from '../src/art.js';

function mockCtx() {
  const calls = [];
  const rec = (name) => (...a) => calls.push([name, ...a]);
  return {
    calls, save: rec('save'), restore: rec('restore'), beginPath: rec('beginPath'),
    moveTo: rec('moveTo'), lineTo: rec('lineTo'), arc: rec('arc'), rect: rec('rect'),
    roundRect: rec('roundRect'), fill: rec('fill'), stroke: rec('stroke'),
    closePath: rec('closePath'), translate: rec('translate'), fillRect: rec('fillRect'),
    createLinearGradient: () => ({ addColorStop() {} }),
    ellipse: rec('ellipse'), quadraticCurveTo: rec('quadraticCurveTo'),
    set fillStyle(v) {}, get fillStyle() { return '#000'; },
    set strokeStyle(v) {}, set lineWidth(v) {}, set shadowColor(v) {},
    set shadowBlur(v) {}, set globalAlpha(v) {},
  };
}

test('palette + colors are complete', () => {
  assert.equal(GOOD_COLORS.length, 6);
  for (const c of GOOD_COLORS) assert.ok(c.base && c.light && c.dark);
  assert.ok(PALETTE.bg && PALETTE.grid);
});

test('drawGood issues draw calls for every type without throwing', () => {
  for (let t = 0; t < 6; t++) {
    const ctx = mockCtx();
    drawGood(ctx, t, 0, 0, 100);
    assert.ok(ctx.calls.length > 0, `type ${t} drew nothing`);
  }
});
