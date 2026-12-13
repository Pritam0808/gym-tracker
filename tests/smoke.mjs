// Browser smoke test for the tracker. Run from the repo root:  node tests/smoke.mjs
// Needs Playwright with Chromium installed (npm i -D playwright && npx playwright install chromium).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((req, res) => {
  const p = path.join(root, decodeURIComponent(req.url.split('?')[0]) === '/' ? 'index.html' : decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(root) || !fs.existsSync(p)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
}).listen(0);
const url = `http://127.0.0.1:${server.address().port}/`;

let failures = 0;
const check = (ok, msg) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${msg}`); if (!ok) failures++; };

const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ ...devices['iPhone 13'] });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

  await page.goto(url);
  check(await page.locator('.ex').count() > 0, 'log view renders exercise cards');
  check((await page.textContent('#sub')).startsWith('Up next'), 'header shows the next session');

  // Logging a set persists across reloads
  await page.click('#weeks button[data-w="4"]');
  await page.click('#sessions button[data-s="Pull"]');
  const card = page.locator('.ex').first();
  await card.locator('input[data-k="sets"][data-i="0"][data-f="l"]').fill('42,5');
  await card.locator('input[data-k="sets"][data-i="0"][data-f="r"]').fill('8');
  check((await page.textContent('#status')).includes('Saved'), 'typing a set saves it');
  await page.reload();
  await page.click('#weeks button[data-w="4"]');
  await page.click('#sessions button[data-s="Pull"]');
  check(await page.locator('.ex').first().locator('input[data-k="sets"][data-i="0"][data-f="l"]').inputValue() === '42.5', 'logged set survives a reload (comma decimal parsed)');

  // Rest timer shows, pads the page, and hides
  await page.locator('.ex').first().locator('[data-rest]').click();
  check(await page.isVisible('#timer'), 'rest timer opens');
  check(await page.evaluate(() => document.body.classList.contains('timing')), 'page gets extra bottom space while the timer is open');
  await page.click('#tstop');
  check(!(await page.isVisible('#timer')), 'Done closes the timer');

  // Supersets with 0 rest get no timer button
  await page.click('#weeks button[data-w="1"]');
  await page.click('#sessions button[data-s="Upper"]');
  const a1 = page.locator('.ex', { hasText: 'A1: EZ Bar Skull Crusher' });
  check(await a1.locator('[data-rest]').count() === 0, 'no rest button for 0-minute superset rest');

  // Other views render without errors
  await page.click('nav.tabs button[data-v="progress"]');
  check(await page.locator('#ptab tr').count() > 0, 'progress table renders');
  await page.click('nav.tabs button[data-v="history"]');
  check(await page.locator('.hs').count() > 0, 'history renders');

  // Restore rejects a bad file and leaves data alone
  const before = await page.evaluate(() => localStorage.getItem('e5-entries-v1'));
  await page.setInputFiles('#bimport', { name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{"entries":[{"w":99,"s":"Upper","e":"x"}]}') });
  await page.waitForFunction(() => document.getElementById('bmsg').textContent.length > 0);
  check((await page.textContent('#bmsg')).startsWith('Could not restore'), 'invalid backup is rejected');
  check(await page.evaluate(() => localStorage.getItem('e5-entries-v1')) === before, 'rejected restore changes nothing');

  // A valid restore asks first and keeps the old data
  page.once('dialog', d => d.accept());
  await page.setInputFiles('#bimport', { name: 'good.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ entries: [{ w: 1, s: 'Upper', e: 'Flat DB Press (Heavy)', date: '2026-01-01', wu: [], sets: [{ l: 20, r: 5 }], note: '<img src=x onerror=alert(1)>' }] })) });
  await page.waitForFunction(() => document.getElementById('bmsg').textContent.startsWith('Restored'));
  check(await page.evaluate(() => !!localStorage.getItem('e5-entries-before-restore')), 'previous data is kept before a restore');
  check(await page.locator('.hs img').count() === 0, 'notes from a backup are escaped');

  check(errors.length === 0, 'no console errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
} finally {
  await browser.close();
  server.close();
}
process.exit(failures ? 1 : 0);
