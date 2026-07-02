// Renders scripts/thumbnail.html and saves the canvas as the 512x512 store
// thumbnail. Serve the repo root first, e.g.:
//   python3 -m http.server 8099   (from the game directory)
//   node scripts/make-thumbnail.js [port] [outfile]
const puppeteer = require('/usr/local/lib/node_modules/puppeteer');

const PORT = process.argv[2] || 8099;
const OUT = process.argv[3] || 'thumbnail.png';

(async () => {
  const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 600, height: 600, deviceScaleFactor: 1 });
  await page.goto(`http://localhost:${PORT}/scripts/thumbnail.html`,
    { waitUntil: 'networkidle0', timeout: 15000 });
  await page.waitForFunction('document.title === "ready"', { timeout: 5000 });
  const canvas = await page.$('#thumb');
  await canvas.screenshot({ path: OUT }); // CSS size 512x512 -> 512x512 PNG
  await browser.close();
  console.log(`Thumbnail written to ${OUT}`);
})();
