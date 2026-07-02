import { idx, rc, BOX_SIZE, VERSION } from './gameData.js';
import { PALETTE, drawGood } from './art.js';
import { EMPTY } from './logic.js';
import { easeOutCubic } from './animations.js';

export function computeLayout(S, W, H) {
  const N = S.N;
  const boxes = S.boxes; // side/lane are static for the level
  const gap = 10;
  // Board + a 3-slot tray on each side must fit: W = N*cell + 2*(3*slot + gap),
  // with slot = 0.62*cell  =>  cell = (W - 2*gap) / (N + 3.72)
  const cell = Math.floor((W - 2 * gap) / (N + 3.72));
  const slot = Math.floor(cell * 0.62);
  const gridPx = cell * N;
  const ox = Math.floor((W - gridPx) / 2);
  const oy = Math.floor(H * 0.26);
  const cellRect = (i) => {
    const { r, c } = rc(i, N);
    return { x: ox + c * cell, y: oy + r * cell, w: cell, h: cell };
  };
  const hitTest = (px, py) => {
    const c = Math.floor((px - ox) / cell), r = Math.floor((py - oy) / cell);
    if (r < 0 || c < 0 || r >= N || c >= N) return null;
    return { cell: idx(r, c, N) };
  };
  // Slot k of box bi. k = 0 is the DEEPEST slot (farthest from the board);
  // goods[j] renders in slot j, so the tray fills far-end first.
  const boxSlotRect = (bi, k) => {
    const { side, lane } = boxes[bi];
    const along = (side === 'top' || side === 'bottom')
      ? ox + lane * cell + (cell - slot) / 2
      : oy + lane * cell + (cell - slot) / 2;
    const depth = gap + (2 - k) * slot; // distance from board edge to slot's near side
    if (side === 'top')    return { x: along, y: oy - depth - slot, w: slot, h: slot };
    if (side === 'bottom') return { x: along, y: oy + gridPx + depth, w: slot, h: slot };
    if (side === 'left')   return { x: ox - depth - slot, y: along, w: slot, h: slot };
    return { x: ox + gridPx + depth, y: along, w: slot, h: slot }; // right
  };
  return { cell, slot, ox, oy, gridPx, cellRect, hitTest, boxSlotRect };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawButton(ctx, rect, label, bg, textColor = '#fff') {
  const { x, y, w, h } = rect;
  // Shadow
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.22)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;
  roundRect(ctx, x, y, w, h, Math.round(h * 0.28));
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.restore();
  // Border
  roundRect(ctx, x, y, w, h, Math.round(h * 0.28));
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 3;
  ctx.stroke();
  // Label
  ctx.fillStyle = textColor;
  ctx.font = `bold ${Math.round(h * 0.40)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2);
}

/**
 * Returns named button rects for the current app state.
 * Single source of truth — both render() and main.js hit-test against these.
 * layout may be null when app === 'menu'.
 */
export function uiButtons(app, layout, W, H) {
  const cell = layout ? layout.cell : Math.round(W / 6);
  const btnH = Math.round(cell * 0.88);
  const btnW = Math.round(W * 0.36);

  if (app === 'menu') {
    const bw = Math.round(W * 0.52);
    const bh = Math.round(bw * 0.28);
    return {
      play: { x: Math.round((W - bw) / 2), y: Math.round(H * 0.54), w: bw, h: bh },
    };
  }
  if (app === 'play') {
    const y = Math.round(H - btnH * 1.8);
    return {
      undo:    { x: Math.round(W * 0.06), y, w: btnW, h: btnH },
      restart: { x: Math.round(W * 0.58), y, w: btnW, h: btnH },
    };
  }
  if (app === 'won') {
    const bw = Math.round(W * 0.52);
    const bh = Math.round(bw * 0.28);
    return {
      next: { x: Math.round((W - bw) / 2), y: Math.round(H * 0.62), w: bw, h: bh },
    };
  }
  if (app === 'lost') {
    const bw = Math.round(W * 0.40);
    const bh = Math.round(bw * 0.34);
    const y = Math.round(H * 0.62);
    return {
      undo:  { x: Math.round(W * 0.07), y, w: bw, h: bh },
      retry: { x: Math.round(W * 0.53), y, w: bw, h: bh },
    };
  }
  return {};
}

export function render(ctx, S, layout, anim, app = 'play', level = 1, dragCell = null) {
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;

  // --- Background (always) ---
  ctx.fillStyle = PALETTE.bg;
  ctx.fillRect(0, 0, W, H);

  // --- Menu screen ---
  if (app === 'menu') {
    _drawMenu(ctx, W, H, level);
    return;
  }

  // --- Game board (play / won / lost) ---
  const { cell, slot, ox, oy, gridPx, cellRect } = layout;
  const N = S.N;

  // Build set of in-flight cell indices so we can skip static rendering of them
  const inFlight = new Set();
  if (anim) {
    for (const it of anim.items) {
      if (it.fromCell != null) inFlight.add(it.fromCell);
    }
  }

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

  // --- Drag lane highlight ---
  if (dragCell != null && app === 'play') {
    const { r, c } = rc(dragCell, N);
    ctx.fillStyle = 'rgba(61,125,212,0.10)';
    ctx.fillRect(ox, oy + r * cell, gridPx, cell);
    ctx.fillRect(ox + c * cell, oy, cell, gridPx);
  }

  // --- Goods on grid ---
  const goodPad = cell * 0.08;
  for (let i = 0; i < S.grid.length; i++) {
    const g = S.grid[i];
    if (g === EMPTY || inFlight.has(i)) continue;
    const { x, y, w, h } = cellRect(i);
    drawGood(ctx, g, x + goodPad, y + goodPad, Math.min(w, h) - goodPad * 2);
  }

  // --- Storage boxes (lane-aligned trays) ---
  for (let bi = 0; bi < S.boxes.length; bi++) {
    const box = S.boxes[bi];
    const r0 = layout.boxSlotRect(bi, 0);
    const r2 = layout.boxSlotRect(bi, 2);
    const minX = Math.min(r0.x, r2.x) - 4, minY = Math.min(r0.y, r2.y) - 4;
    const maxX = Math.max(r0.x + r0.w, r2.x + r2.w) + 4;
    const maxY = Math.max(r0.y + r0.h, r2.y + r2.h) + 4;

    // Tray background spanning all 3 slots
    roundRect(ctx, minX, minY, maxX - minX, maxY - minY, 10);
    ctx.fillStyle = PALETTE.shelf;
    ctx.fill();

    for (let k = 0; k < BOX_SIZE; k++) {
      const sr = layout.boxSlotRect(bi, k);
      roundRect(ctx, sr.x + 3, sr.y + 3, sr.w - 6, sr.h - 6, 6);
      ctx.fillStyle = PALETTE.shelfSlot;
      ctx.fill();
      if (k < box.goods.length) {
        const innerPad = sr.w * 0.08;
        drawGood(ctx, box.goods[k], sr.x + innerPad, sr.y + innerPad, sr.w - innerPad * 2);
      }
    }

    // Blocked overlay: red tint + 🚫 centered on the tray
    if (box.blocked) {
      roundRect(ctx, minX, minY, maxX - minX, maxY - minY, 10);
      ctx.fillStyle = 'rgba(200,40,40,0.28)';
      ctx.fill();
      ctx.font = `${Math.round(slot * 0.8)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🚫', (minX + maxX) / 2, (minY + maxY) / 2);
    }
  }

  // --- In-flight animated goods (tweened) ---
  if (anim) {
    for (const it of anim.items) {
      if (it.good == null || it.t < 0) continue;

      if (it.kind === 'pop') {
        const linProg = it.dur > 0 ? Math.min(1, it.t / it.dur) : 1;
        const scale = 1 + 0.35 * Math.sin(Math.PI * linProg);
        const size = it.a.w * scale;
        const cx = it.a.x + it.a.w / 2;
        const cy = it.a.y + it.a.h / 2;
        const prevAlpha = ctx.globalAlpha;
        ctx.globalAlpha = prevAlpha * (1 - linProg);
        drawGood(ctx, it.good, cx - size / 2, cy - size / 2, size);
        ctx.globalAlpha = prevAlpha;
        continue;
      }

      const prog = it.dur > 0 ? easeOutCubic(Math.min(1, it.t / it.dur)) : 1;
      const ax = it.a.x + (it.b.x - it.a.x) * prog;
      const ay = it.a.y + (it.b.y - it.a.y) * prog;
      const w = it.a.w + (it.b.w - it.a.w) * prog;
      const goodPad2 = w * 0.08;
      drawGood(ctx, it.good, ax + goodPad2, ay + goodPad2, w - goodPad2 * 2);
    }
  }

  // --- HUD ---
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

  // --- Play buttons (Undo / Restart) ---
  if (app === 'play') {
    const btns = uiButtons('play', layout, W, H);
    drawButton(ctx, btns.undo, 'UNDO', '#5a7db0');
    drawButton(ctx, btns.restart, 'RESTART', '#7a6e9a');
  }

  // --- Win overlay ---
  if (app === 'won') {
    _drawWonOverlay(ctx, W, H, S.level, layout);
  }

  // --- Lost overlay ---
  if (app === 'lost') {
    _drawLostOverlay(ctx, W, H, layout);
  }
}

function _drawMenu(ctx, W, H, level) {
  // Decorative background pattern
  ctx.fillStyle = '#c4ddf0';
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 14; j++) {
      const x = i * 140 + (j % 2) * 70;
      const y = j * 140;
      ctx.globalAlpha = 0.18;
      ctx.beginPath();
      ctx.roundRect(x + 10, y + 10, 100, 100, 16);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // Title
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#2a3a5a';

  const title1Size = Math.round(W * 0.1);
  ctx.font = `900 ${title1Size}px sans-serif`;
  ctx.shadowColor = 'rgba(0,0,0,0.12)';
  ctx.shadowBlur = 8;
  ctx.fillText('SLIDE SORT', W / 2, Math.round(H * 0.36));

  const title2Size = Math.round(W * 0.085);
  ctx.font = `bold ${title2Size}px sans-serif`;
  ctx.fillStyle = '#3a6090';
  ctx.fillText('GOODS GRID', W / 2, Math.round(H * 0.36 + title1Size * 1.2));
  ctx.shadowBlur = 0;

  // Level info
  if (level > 1) {
    ctx.font = `${Math.round(W * 0.042)}px sans-serif`;
    ctx.fillStyle = '#5a7a9a';
    ctx.fillText(`Continue from Level ${level}`, W / 2, Math.round(H * 0.50));
  }

  // Play button
  const btns = uiButtons('menu', null, W, H);
  drawButton(ctx, btns.play, 'PLAY', '#3d7dd4');

  // Version
  ctx.font = `${Math.round(W * 0.03)}px sans-serif`;
  ctx.fillStyle = PALETTE.text;
  ctx.globalAlpha = 0.45;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillText(`v${VERSION}`, W - 8, H - 4);
  ctx.globalAlpha = 1;
}

function _drawWonOverlay(ctx, W, H, level, layout) {
  // Dim overlay
  ctx.fillStyle = 'rgba(10,30,60,0.72)';
  ctx.fillRect(0, 0, W, H);

  const cell = layout ? layout.cell : Math.round(W / 6);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Trophy emoji + header
  ctx.font = `${Math.round(cell * 1.2)}px sans-serif`;
  ctx.fillText('🏆', W / 2, Math.round(H * 0.42));

  ctx.fillStyle = '#f9e84a';
  ctx.font = `900 ${Math.round(cell * 0.55)}px sans-serif`;
  ctx.shadowColor = 'rgba(0,0,0,0.4)';
  ctx.shadowBlur = 10;
  ctx.fillText('LEVEL COMPLETE!', W / 2, Math.round(H * 0.50));
  ctx.shadowBlur = 0;

  ctx.fillStyle = '#b8daf8';
  ctx.font = `${Math.round(cell * 0.32)}px sans-serif`;
  ctx.fillText(`Level ${level} cleared`, W / 2, Math.round(H * 0.555));

  const btns = uiButtons('won', layout, W, H);
  drawButton(ctx, btns.next, 'NEXT LEVEL', '#3d9d44');
}

function _drawLostOverlay(ctx, W, H, layout) {
  // Dim overlay
  ctx.fillStyle = 'rgba(40,10,10,0.76)';
  ctx.fillRect(0, 0, W, H);

  const cell = layout ? layout.cell : Math.round(W / 6);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.font = `${Math.round(cell * 1.1)}px sans-serif`;
  ctx.fillText('😞', W / 2, Math.round(H * 0.42));

  ctx.fillStyle = '#f87a7a';
  ctx.font = `900 ${Math.round(cell * 0.55)}px sans-serif`;
  ctx.shadowColor = 'rgba(0,0,0,0.4)';
  ctx.shadowBlur = 10;
  ctx.fillText('STUCK!', W / 2, Math.round(H * 0.50));
  ctx.shadowBlur = 0;

  ctx.fillStyle = '#f0c0c0';
  ctx.font = `${Math.round(cell * 0.32)}px sans-serif`;
  ctx.fillText('A box got blocked!', W / 2, Math.round(H * 0.555));

  const btns = uiButtons('lost', layout, W, H);
  drawButton(ctx, btns.undo, 'UNDO', '#5a7db0');
  drawButton(ctx, btns.retry, 'TRY AGAIN', '#c03030');
}
