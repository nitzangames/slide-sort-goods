import { idx, rc, SIDES, SHELF_SIZE, VERSION } from './gameData.js';
import { PALETTE, drawGood } from './art.js';
import { topOf } from './logic.js';

export function computeLayout(S, W, H) {
  const N = S.N;
  const margin = W * 0.14;                 // room for side shelves
  const gridPx = W - margin * 2;
  const cell = Math.floor(gridPx / N);
  const ox = Math.floor((W - cell * N) / 2);
  const oy = Math.floor(H * 0.28);
  const cellRect = (i) => { const { r, c } = rc(i, N);
    return { x: ox + c * cell, y: oy + r * cell, w: cell, h: cell }; };
  const hitTest = (px, py) => {
    const c = Math.floor((px - ox) / cell), r = Math.floor((py - oy) / cell);
    if (r < 0 || c < 0 || r >= N || c >= N) return null;
    return { cell: idx(r, c, N) };
  };
  const slot = Math.min(cell * 0.9, ox / 1.3);
  const shelfSlotRect = (side, k) => {
    const span = slot * 3, mid = ox + (cell * N) / 2;
    if (side === 'top' || side === 'bottom') {
      const x = mid - span / 2 + k * slot;
      const y = side === 'top' ? oy - slot * 1.3 : oy + cell * N + slot * 0.3;
      return { x, y, w: slot, h: slot };
    }
    const cy = oy + (cell * N) / 2, y = cy - span / 2 + k * slot;
    const x = side === 'left' ? ox - slot * 1.3 : ox + cell * N + slot * 0.3;
    return { x, y, w: slot, h: slot };
  };
  return { cell, ox, oy, gridPx: cell * N, cellRect, hitTest, shelfSlotRect };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export function render(ctx, S, layout, anim) {
  const { cell, ox, oy, gridPx, cellRect, shelfSlotRect } = layout;
  const N = S.N;
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;

  // Build set of in-flight cell indices so we can skip them
  const inFlight = new Set();
  if (anim) {
    for (const k of Object.keys(anim)) {
      if (anim[k] && anim[k].fromCell != null) inFlight.add(anim[k].fromCell);
    }
  }

  // --- Background ---
  ctx.fillStyle = PALETTE.bg;
  ctx.fillRect(0, 0, W, H);

  // --- Grid background ---
  const pad = 6;
  roundRect(ctx, ox - pad, oy - pad, gridPx + pad * 2, gridPx + pad * 2, 12);
  ctx.fillStyle = PALETTE.grid;
  ctx.fill();

  // --- Grid lines ---
  ctx.strokeStyle = PALETTE.gridLine;
  ctx.lineWidth = 1.5;
  for (let r = 0; r <= N; r++) {
    ctx.beginPath();
    ctx.moveTo(ox, oy + r * cell);
    ctx.lineTo(ox + gridPx, oy + r * cell);
    ctx.stroke();
  }
  for (let c = 0; c <= N; c++) {
    ctx.beginPath();
    ctx.moveTo(ox + c * cell, oy);
    ctx.lineTo(ox + c * cell, oy + gridPx);
    ctx.stroke();
  }

  // --- Goods on grid ---
  const goodPad = cell * 0.08;
  for (let i = 0; i < S.grid.length; i++) {
    const stack = S.grid[i];
    if (stack.length === 0) continue;
    if (inFlight.has(i)) continue;

    const top = topOf(S, i);
    if (top < 0) continue;

    const { x, y, w, h } = cellRect(i);
    drawGood(ctx, top, x + goodPad, y + goodPad, Math.min(w, h) - goodPad * 2);

    // Depth badge when stack has more than 1 good
    if (stack.length > 1) {
      const badgeR = cell * 0.14;
      const bx = x + w - badgeR - goodPad;
      const by = y + badgeR + goodPad;
      ctx.fillStyle = 'rgba(10,34,51,0.72)';
      ctx.beginPath();
      ctx.arc(bx, by, badgeR, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = `bold ${Math.round(cell * 0.18)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(stack.length), bx, by);
    }
  }

  // --- Shelves ---
  for (const side of SIDES) {
    const shelf = S.shelves[side];
    const blocked = S.blocked[side];

    for (let k = 0; k < SHELF_SIZE; k++) {
      const sr = shelfSlotRect(side, k);

      // Slot background
      roundRect(ctx, sr.x, sr.y, sr.w, sr.h, 8);
      ctx.fillStyle = PALETTE.shelf;
      ctx.fill();
      roundRect(ctx, sr.x + 3, sr.y + 3, sr.w - 6, sr.h - 6, 6);
      ctx.fillStyle = PALETTE.shelfSlot;
      ctx.fill();

      // Good in slot (if any)
      if (k < shelf.length) {
        const goodType = shelf[k];
        const innerPad = sr.w * 0.08;
        drawGood(ctx, goodType, sr.x + innerPad, sr.y + innerPad, sr.w - innerPad * 2);
      }
    }

    // Blocked overlay: 🚫 glyph centered on the shelf tray
    if (blocked) {
      const r0 = shelfSlotRect(side, 0);
      const r2 = shelfSlotRect(side, 2);
      const cx = (r0.x + r2.x + r2.w) / 2;
      const cy = (r0.y + r2.y + r2.h) / 2;

      // Semi-transparent red overlay over all 3 slots
      const minX = Math.min(r0.x, r2.x);
      const minY = Math.min(r0.y, r2.y);
      const maxX = Math.max(r0.x + r0.w, r2.x + r2.w);
      const maxY = Math.max(r0.y + r0.h, r2.y + r2.h);
      roundRect(ctx, minX - 2, minY - 2, maxX - minX + 4, maxY - minY + 4, 10);
      ctx.fillStyle = 'rgba(200,40,40,0.22)';
      ctx.fill();

      ctx.font = `${Math.round(cell * 0.55)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🚫', cx, cy);
    }
  }

  // Draw any in-flight goods at their tweened positions
  if (anim) {
    for (const k of Object.keys(anim)) {
      const a = anim[k];
      if (!a || a.good == null) continue;
      const goodPad2 = cell * 0.08;
      drawGood(ctx, a.good, a.x + goodPad2, a.y + goodPad2, cell - goodPad2 * 2);
    }
  }

  // --- HUD ---
  // LEVEL n — top-center
  const hudFontSize = Math.round(cell * 0.38);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold ${hudFontSize}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(`LEVEL ${S.level}`, W / 2, Math.round(H * 0.04));

  // v{VERSION} — bottom-right corner
  const smallFont = Math.round(cell * 0.22);
  ctx.font = `${smallFont}px sans-serif`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillStyle = PALETTE.text;
  ctx.globalAlpha = 0.55;
  ctx.fillText(`v${VERSION}`, W - 8, H - 4);
  ctx.globalAlpha = 1;
}
