// The History screen: past sessions, backup, restore and CSV.
const fs = require('node:fs');
const { test, expect, entry, NOW } = require('./fixtures');

const DAY = 86_400_000;

test.describe('past sessions', () => {
  test('lists sessions newest first, undated last', async ({ app, page }) => {
    await app.open();
    await app.tab('history');
    const heads = page.locator('.hs h3');
    await expect(heads).toHaveCount(9);
    await expect(heads.first()).toHaveText('Thu 10 Dec · Week 3 Upper');
    await expect(heads.nth(1)).toHaveText('Mon 7 Dec · Week 2 Legs');
    await expect(heads.last()).toHaveText('No date · Week 1 Lower');
  });

  test('summarises each session', async ({ app, page }) => {
    await app.open();
    await app.tab('history');
    const first = page.locator('.hs').first();
    await expect(first.locator('.m').first()).toHaveText('7 exercises · 2,415 kg volume');
    await expect(first.locator('p b').first()).toHaveText('Flat DB Press (Heavy)');
    await expect(first).toContainText('2-Grip Lat Pulldown — 43×10 · 43×10');
  });

  test('says when nothing is logged', async ({ app, page }) => {
    await app.seed([]);
    await app.open();
    await app.tab('history');
    await expect(page.locator('#hist')).toHaveText('Nothing logged yet.');
  });
});

test.describe('backup reminder', () => {
  const cases = [
    [null, 'No backup yet.'],
    [0, 'Last backup today.'],
    [1, 'Last backup 1 day ago.'],
    [3, 'Last backup 3 days ago.'],
    [20, 'Last backup 20 days ago. Save a fresh one.'],
  ];
  for (const [days, text] of cases) {
    test(`backup ${days == null ? 'never made' : days + ' days ago'}`, async ({ app, page }) => {
      await app.seed([entry(1, 'Upper', 'Flat DB Press (Heavy)', [{ l: 20, r: 5 }])], days == null ? {} : { lastBackup: NOW.getTime() - days * DAY });
      await app.open();
      await app.tab('history');
      await expect(page.locator('#bstate')).toContainText(text);
      await expect(page.locator('#bstate .warn')).toHaveCount(days == null || days >= 14 ? 1 : 0);
    });
  }
});

test.describe('save backup', () => {
  test('downloads a JSON file with every entry', async ({ app, page }) => {
    await app.open();
    await app.tab('history');
    const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#bexport').click()]);
    expect(download.suggestedFilename()).toBe('essentials-backup-2026-12-13.json');
    const data = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
    expect(data).toMatchObject({ app: 'essentials-5x', version: 1 });
    expect(data.entries).toHaveLength(47);
    await expect(page.locator('#bmsg')).toHaveText('Backup saved: essentials-backup-2026-12-13.json');
    await expect(page.locator('#bstate')).toHaveText('Last backup today.');
    expect((await app.meta()).lastBackup).toBeGreaterThan(0);
  });

  test('uses the iPhone share sheet when available', async ({ app, page }) => {
    await page.addInitScript(() => {
      navigator.canShare = () => true;
      navigator.share = async d => { window.__shared = d.files.map(f => f.name); };
    });
    await app.open();
    await app.tab('history');
    await page.locator('#bexport').click();
    await expect(page.locator('#bmsg')).toHaveText('Backup saved: essentials-backup-2026-12-13.json');
    expect(await page.evaluate(() => window.__shared)).toEqual(['essentials-backup-2026-12-13.json']);
  });

  test('closing the share sheet does not count as a backup', async ({ app, page }) => {
    await page.addInitScript(() => {
      navigator.canShare = () => true;
      navigator.share = async () => { throw new DOMException('cancelled', 'AbortError'); };
    });
    await app.open();
    await app.tab('history');
    await page.locator('#bexport').click();
    await expect(page.locator('#bmsg')).toHaveText('Backup cancelled');
    await expect(page.locator('#bstate')).toContainText('No backup yet.');
    expect((await app.meta()).lastBackup).toBeUndefined();
  });
});

test.describe('restore backup', () => {
  const upload = (page, name, body) =>
    page.locator('#bimport').setInputFiles({ name, mimeType: 'application/json', buffer: Buffer.from(typeof body === 'string' ? body : JSON.stringify(body)) });

  test.beforeEach(async ({ app }) => {
    await app.open();
    await app.tab('history');
  });

  for (const [why, body] of [
    ['not JSON', 'this is not json'],
    ['no entries', { hello: 1 }],
    ['week out of range', { entries: [entry(99, 'Upper', 'x')] }],
    ['a session that is not text', { entries: [entry(1, 5, 'x')] }],
    ['missing exercise name', { entries: [{ w: 1, s: 'Upper' }] }],
  ]) {
    test(`rejects a file with ${why} and changes nothing`, async ({ app, page }) => {
      const before = await app.stored();
      await upload(page, 'bad.json', body);
      await expect(page.locator('#bmsg')).toHaveText(/^Could not restore/);
      expect(await app.stored()).toEqual(before);
    });
  }

  test('asks first, and cancelling changes nothing', async ({ app, page }) => {
    const before = await app.stored();
    page.once('dialog', d => { expect(d.message()).toBe('Replace the 47 entries on this phone with 1 entries from b.json?'); d.dismiss(); });
    await upload(page, 'b.json', { entries: [entry(1, 'Upper', 'Flat DB Press (Heavy)', [{ l: 20, r: 5 }])] });
    await expect(page.locator('#bmsg')).toHaveText('Restore cancelled');
    expect(await app.stored()).toEqual(before);
  });

  test('replaces the data and keeps a copy of the old data', async ({ app, page }) => {
    page.once('dialog', d => d.accept());
    await upload(page, 'b.json', { entries: [entry(5, 'Upper', '2-Grip Pullup', [{ l: 10, r: 8 }])] });
    await expect(page.locator('#bmsg')).toHaveText('Restored 1 entries from b.json');
    expect(await app.stored()).toHaveLength(1);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('e5-entries-before-restore')).length)).toBe(47);
    await expect(page.locator('#sub')).toHaveText('Up next: Week 5 Lower · Block 2 of 3');
    await expect(page.locator('.hs h3')).toHaveText(['Tue 1 Dec · Week 5 Upper']);
  });

  test('accepts a plain list of entries', async ({ app, page }) => {
    page.once('dialog', d => d.accept());
    await upload(page, 'list.json', [entry(1, 'Upper', 'Flat DB Press (Heavy)', [{ l: 20, r: 5 }])]);
    await expect(page.locator('#bmsg')).toHaveText('Restored 1 entries from list.json');
  });

  test('cleans up values in the file', async ({ app, page }) => {
    page.once('dialog', d => d.accept());
    await upload(page, 'messy.json', { entries: [{
      w: 1, s: 'Upper', e: 'Flat DB Press (Heavy)', date: 'yesterday', note: 42,
      wu: [{ l: '10', r: '5' }, {}, null],
      sets: [{ l: '20,5', r: -2 }, { l: 'x', r: 'y' }, ...Array(10).fill({ l: 1, r: 1 })],
    }] });
    await expect(page.locator('#bmsg')).toHaveText(/^Restored 1/);
    const [e] = await app.stored();
    expect(e.date).toBe('');
    expect(e.note).toBe('42');
    expect(e.wu).toEqual([{ l: 10, r: 5 }]);
    expect(e.sets[0]).toEqual({ l: 20.5, r: 0 });
    expect(e.sets.length).toBeLessThanOrEqual(5);
  });

  test('a saved backup restores to the same data', async ({ app, page }) => {
    const before = await app.stored();
    const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#bexport').click()]);
    page.once('dialog', d => d.accept());
    await page.locator('#bimport').setInputFiles(await download.path());
    await expect(page.locator('#bmsg')).toHaveText(/^Restored 47 entries/);
    const after = await app.stored();
    const norm = list => list.map(({ w, s, e, date, wu, sets, note }) => ({ w, s, e, date, wu, sets, note }));
    expect(norm(after)).toEqual(norm(before));
  });
});

test.describe('copy as CSV', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async t => { window.__clip = t; } } });
    });
  });

  test('copies every warm-up and set', async ({ app, page }) => {
    await app.seed([entry(2, 'Push', 'Machine Shoulder Press', [1, 2, 3, 4, 5].map(i => ({ l: i * 10, r: 10 })), {
      wu: [1, 2, 3, 4].map(i => ({ l: i, r: 12 })), note: 'He said "go"',
    })]);
    await app.open();
    await app.tab('history');
    await page.locator('#copycsv').click();
    await expect(page.locator('#bmsg')).toHaveText('Copied — paste into Excel or Sheets');
    const [head, row] = (await page.evaluate(() => window.__clip)).split('\n');
    const cols = head.split(',');
    expect(cols).toHaveLength(25);
    expect(cols.slice(0, 5)).toEqual(['"Week"', '"Date"', '"Session"', '"Exercise"', '"Done as"']);
    expect(cols).toContain('"WU4 reps"');
    expect(cols).toContain('"Set5 load"');
    expect(row).toBe('"2","2026-12-01","Push","Machine Shoulder Press","Machine Shoulder Press","1","12","2","12","3","12","4","12","10","10","20","10","30","10","40","10","50","10","50","He said ""go"""');
  });

  test('sorts rows by week then session', async ({ app, page }) => {
    await app.open();
    await app.tab('history');
    await page.locator('#copycsv').click();
    await expect(page.locator('#bmsg')).toHaveText(/^Copied/);
    const rows = (await page.evaluate(() => window.__clip)).split('\n').slice(1);
    expect(rows).toHaveLength(47);
    expect(rows[0]).toMatch(/^"1","2026-09-18","Upper"/);
    expect(rows.at(-1)).toMatch(/^"3","2026-12-10","Upper"/);
  });

  test('reports when copying is blocked', async ({ app, page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => { throw new Error('denied'); } } });
    });
    await app.open();
    await app.tab('history');
    await page.locator('#copycsv').click();
    await expect(page.locator('#bmsg')).toHaveText('Copy was blocked');
  });
});
