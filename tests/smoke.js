/* Browser smoke test: serves the repo, plays a run with the keyboard, buys an evolution, and
   screenshots each screen. Run: CHROME=/path/to/chrome NODE_PATH=... node tests/smoke.js [outdir] */
const { chromium } = require('playwright-core');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const out = process.argv[2] || path.join(root, 'tests', 'shots');
fs.mkdirSync(out, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(root, p);
  if (!f.startsWith(root) || !fs.existsSync(f)) { res.writeHead(404); return res.end('nf'); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
});
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  await new Promise(r => server.listen(0, r));
  const base = 'http://localhost:' + server.address().port;
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  const st = () => page.evaluate(() => window.SDG.state);
  const shot = n => page.screenshot({ path: path.join(out, n + '.png') });

  await page.goto(base + '/index.html?coins=100000&C=5&fps=1');
  await sleep(600); await shot('1-garage');
  const key = k => page.keyboard.press(k);
  await key('Enter'); await sleep(500);                       // LAUNCH
  if (await st() !== 'sling') throw new Error('expected sling, got ' + await st());
  await key('ArrowUp'); await sleep(200); await shot('2-sling');
  await key('Enter'); await sleep(900); await shot('2b-sling-power'); await key('Enter');   // swing then launch
  await sleep(1200); await shot('3-run');
  let perf = [];
  const t0 = Date.now();
  while (await st() === 'run' && Date.now() - t0 < 120000) {
    await page.keyboard.down('ArrowDown'); await sleep(120); await page.keyboard.up('ArrowDown'); await sleep(300);
    perf.push(await page.evaluate(() => window.SDG.perf()));
    if (perf.length === 6) await shot('4-run-mid');
  }
  await sleep(1400);
  console.log('after run state:', await st());
  await shot('5-results');
  const avg = k => (perf.reduce((a, p) => a + p[k], 0) / Math.max(1, perf.length)).toFixed(1);
  console.log(`perf during run: work ${avg('work')} ms/frame, fps ${avg('fps')}, quality ${perf.length ? perf[perf.length - 1].q : '?'}`);
  console.log('save:', JSON.stringify(await page.evaluate(() => window.SDG.save)));

  await key('Escape'); await sleep(300);                      // GARAGE
  await key('ArrowUp'); await key('ArrowUp'); await sleep(150); await shot('6-garage-car-selected');
  for (let i = 0; i < 3 && await st() !== 'evolve'; i++) { await key('Enter'); await sleep(250); }
  if (await st() !== 'evolve') throw new Error('expected evolve, got ' + await st());
  await sleep(2200); await shot('7-evolve');
  await key('Enter'); await sleep(400);
  console.log('after evolve OK:', await st());

  // phone pad page renders
  const pad = await browser.newPage({ viewport: { width: 844, height: 390 } });
  pad.on('pageerror', e => errors.push('pad pageerror: ' + e.message));
  await pad.goto(base + '/pad.html'); await sleep(300); await pad.screenshot({ path: path.join(out, '8-pad-join.png') });

  console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no console errors');
  await browser.close(); server.close();
  process.exit(errors.length ? 1 : 0);
})().catch(e => { console.error('FAILED', e); process.exit(1); });
