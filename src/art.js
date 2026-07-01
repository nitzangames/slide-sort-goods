export const PALETTE = {
  bg: '#dbeaf5', grid: '#f4f9fd', gridLine: '#c3d9ea',
  shelf: '#b8c4cf', shelfSlot: '#d7dee6', text: '#3a4a5a',
};

export const GOOD_COLORS = [
  { base: '#e0413a', light: '#ff7a6e', dark: '#a5231f' }, // cola
  { base: '#f08bb0', light: '#ffc2d9', dark: '#c25a80' }, // pink
  { base: '#f0a838', light: '#ffd17a', dark: '#c07d16' }, // juice
  { base: '#f4d23c', light: '#fff08a', dark: '#c9a613' }, // cheese
  { base: '#5bb85b', light: '#93e093', dark: '#357a35' }, // green
  { base: '#8e6fd0', light: '#c0a8f0', dark: '#5e4498' }, // grape
];

function grad(ctx, x, y, size, col) {
  const g = ctx.createLinearGradient(x, y, x + size, y);
  g.addColorStop(0, col.dark); g.addColorStop(0.35, col.base);
  g.addColorStop(0.6, col.light); g.addColorStop(1, col.base);
  return g;
}

function shadow(ctx, x, y, size) {
  ctx.save();
  ctx.globalAlpha = 0.18; ctx.fillStyle = '#0a2233';
  ctx.beginPath();
  ctx.ellipse(x + size / 2, y + size * 0.9, size * 0.34, size * 0.09, 0, 0, Math.PI * 2);
  ctx.fill(); ctx.restore();
}

function drawCan(ctx, x, y, size, col) {
  const w = size * 0.44, h = size * 0.66, cx = x + size / 2, top = y + size * 0.17;
  ctx.fillStyle = grad(ctx, cx - w / 2, 0, w, col);
  ctx.beginPath(); ctx.roundRect(cx - w / 2, top, w, h, 8); ctx.fill();
  ctx.fillStyle = col.light; ctx.globalAlpha = 0.5;
  ctx.beginPath(); ctx.ellipse(cx, top, w / 2, w * 0.16, 0, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
}

function drawBottle(ctx, x, y, size, col) {
  const w = size * 0.34, cx = x + size / 2, top = y + size * 0.1, h = size * 0.78;
  ctx.fillStyle = grad(ctx, cx - w / 2, 0, w, col);
  ctx.beginPath(); ctx.roundRect(cx - w * 0.18, top, w * 0.36, h * 0.28, 4); ctx.fill(); // neck
  ctx.beginPath(); ctx.roundRect(cx - w / 2, top + h * 0.24, w, h * 0.72, 10); ctx.fill(); // body
}

function drawBox(ctx, x, y, size, col) {
  const w = size * 0.52, h = size * 0.6, bx = x + (size - w) / 2, top = y + size * 0.2;
  ctx.fillStyle = grad(ctx, bx, 0, w, col);
  ctx.beginPath(); ctx.roundRect(bx, top, w, h, 6); ctx.fill();
  ctx.fillStyle = col.light; ctx.globalAlpha = 0.4;
  ctx.beginPath(); ctx.roundRect(bx + w * 0.16, top + h * 0.16, w * 0.3, h * 0.5, 4); ctx.fill();
  ctx.globalAlpha = 1;
}

function drawWedge(ctx, x, y, size, col) { // cheese
  const bx = x + size * 0.2, by = y + size * 0.75, w = size * 0.6, hh = size * 0.5;
  ctx.fillStyle = grad(ctx, bx, 0, w, col);
  ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + w, by);
  ctx.lineTo(bx + w, by - hh * 0.5); ctx.lineTo(bx, by - hh); ctx.closePath(); ctx.fill();
}

export function drawGood(ctx, type, x, y, size) {
  shadow(ctx, x, y, size);
  const col = GOOD_COLORS[type];
  ctx.save();
  ctx.shadowColor = 'rgba(10,34,51,0.25)'; ctx.shadowBlur = size * 0.06;
  if (type === 0 || type === 4) drawCan(ctx, x, y, size, col);
  else if (type === 1 || type === 5) drawBottle(ctx, x, y, size, col);
  else if (type === 3) drawWedge(ctx, x, y, size, col);
  else drawBox(ctx, x, y, size, col);
  ctx.restore();
}
