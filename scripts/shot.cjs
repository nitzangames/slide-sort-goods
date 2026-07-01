// Puppeteer screenshot helper — serves the game and captures a PNG.
// Usage: node scripts/shot.cjs [port] [outfile]
const puppeteer = require('/usr/local/lib/node_modules/puppeteer');

const PORT = process.argv[2] || 8099;
const OUT  = process.argv[3] || '/tmp/ssg-task10.png';

(async () => {
  const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 540, height: 960, deviceScaleFactor: 2 });
  await page.goto(`http://localhost:${PORT}`, { waitUntil: 'networkidle0', timeout: 15000 });
  // Give canvas a moment to render
  await new Promise(r => setTimeout(r, 1200));
  await page.screenshot({ path: OUT });
  await browser.close();
  console.log(`Screenshot written to ${OUT}`);
})();
