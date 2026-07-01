// Interaction verification for Task 13 — main loop, input, state machine, UI wiring.
// CJS module using bundled puppeteer.
const puppeteer = require('/usr/local/lib/node_modules/puppeteer');
const path = require('path');

const PORT = process.argv[2] || 8099;
const OUT_DIR = process.argv[3] || '/tmp/ssg-task13';

const { mkdirSync } = require('fs');
mkdirSync(OUT_DIR, { recursive: true });

const shot = (page, name) => page.screenshot({ path: path.join(OUT_DIR, name) });

async function wait(ms) { return new Promise(r => setTimeout(r, ms)); }

// Perform a mouse swipe: press at (sx,sy), move dx/dy, release.
async function swipe(page, sx, sy, dx, dy) {
  await page.mouse.move(sx, sy);
  await page.mouse.down();
  await wait(40);
  await page.mouse.move(sx + dx * 0.5, sy + dy * 0.5);
  await wait(20);
  await page.mouse.move(sx + dx, sy + dy);
  await wait(40);
  await page.mouse.up();
}

(async () => {
  const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox'] });
  const page = await browser.newPage();
  // Use 540x960 viewport; canvas is 1080x1920 and scales via object-fit:contain to fit.
  await page.setViewport({ width: 540, height: 960, deviceScaleFactor: 2 });

  console.log('Loading page...');
  await page.goto(`http://localhost:${PORT}`, { waitUntil: 'networkidle0', timeout: 20000 });
  await wait(800);

  // Screenshot 1: MENU
  await shot(page, '01-menu.png');
  console.log('Shot 01-menu.png');

  // Click anywhere to start (menu state => play)
  await page.mouse.click(270, 480);
  await wait(1500); // allow level generation

  // Screenshot 2: PLAY (fresh level)
  await shot(page, '02-play.png');
  console.log('Shot 02-play.png');

  // Perform a swipe — swipe left from center of canvas to trigger a slide/exit.
  // Canvas pixels: viewport is 540w, canvas is displayed ~540px wide.
  // The grid center is roughly at (270, 480); swipe upward to try to exit a good.
  // Use multiple swipe attempts in different directions to find a valid move.
  await swipe(page, 270, 420, 0, -120); // up swipe
  await wait(600);
  await shot(page, '03-after-swipe-up.png');
  console.log('Shot 03-after-swipe-up.png');

  await swipe(page, 270, 420, 120, 0); // right swipe
  await wait(600);
  await shot(page, '04-after-swipe-right.png');
  console.log('Shot 04-after-swipe-right.png');

  await swipe(page, 270, 420, 0, 120); // down swipe
  await wait(600);
  await shot(page, '05-after-swipe-down.png');
  console.log('Shot 05-after-swipe-down.png');

  await swipe(page, 270, 420, -120, 0); // left swipe
  await wait(600);
  await shot(page, '06-after-swipe-left.png');
  console.log('Shot 06-after-swipe-left.png');

  // Try clicking the UNDO button.
  // Canvas 1080x1920 -> displayed ~540x960.
  // Undo button: x=W*0.06 => 1080*0.06=64.8, scaled = 32
  //              y=H-cell*0.88*1.8 => approx H*0.92 => 1920*0.92=1766 scaled=883
  //              w=W*0.36=389 scaled=194, h=cell*0.88 ~170 scaled=85
  // Undo center: x = (64.8 + 389/2) / 2 = (64.8+194.5)/2 = 129.65 ≈ 130
  // Actually the scale factor: canvas is 1080px, viewport is 540px => scale=0.5
  // Undo x center in viewport = (64.8 + 194.5) * 0.5 = 129.65 ≈ 130
  // Undo y center in viewport = (1766 + 85/2) * 0.5 = 904.25 ≈ 904... but viewport is 960
  // Let me compute more carefully:
  // cell = floor((1080 - 1080*0.28) / N) for N=4 => floor(777.6/4)=194
  // btnH = round(194 * 0.88) = 171
  // y = round(1920 - 171*1.8) = round(1920 - 307.8) = 1612
  // Undo center_x = 1080*0.06 + 1080*0.36/2 = 64.8 + 194.4 = 259.2; in viewport = 129.6
  // Undo center_y = 1612 + 171/2 = 1697.5; in viewport = 848.75 ≈ 849
  await page.mouse.click(130, 849);
  await wait(400);
  await shot(page, '07-after-undo.png');
  console.log('Shot 07-after-undo.png');

  // Try clicking RESTART button
  // restart x = W*0.58 = 626.4, w = W*0.36 = 388.8
  // restart center_x = (626.4 + 388.8/2) = 820.8; in viewport = 410
  // restart center_y = same y => 849
  await page.mouse.click(410, 849);
  await wait(1500);
  await shot(page, '08-after-restart.png');
  console.log('Shot 08-after-restart.png');

  await browser.close();
  console.log(`\nAll screenshots written to ${OUT_DIR}/`);
  console.log('Verify: menu has title+Play, play has board+Undo+Restart, swipes move goods, version stamp visible.');
})();
