// First run, the "up next" logic, the header and theming.
const { test, expect, entry } = require('./fixtures');

test.describe('first run', () => {
  test('loads the built-in log and saves it to the phone', async ({ app, page }) => {
    await app.open();
    const stored = await app.stored();
    expect(stored).toHaveLength(47);
    expect(stored[0]).toMatchObject({ w: 1, s: 'Upper', e: 'Flat DB Press (Heavy)' });
  });

  test('header shows the next session and overall progress', async ({ app, page }) => {
    await app.open();
    await expect(page.locator('#sub')).toHaveText('Up next: Week 3 Lower · Block 1 of 3');
    await expect(page.locator('#pbarl')).toHaveText('9 of 60 sessions logged');
    await expect(page.locator('#pbarw')).toHaveAttribute('aria-valuenow', '9');
    await expect(page.locator('#pbarw')).toHaveAttribute('aria-valuemax', '60');
    await expect(page.locator('#pbar')).toHaveAttribute('style', /width: 15%/);
  });

  test('opens on the next session to do', async ({ app, page }) => {
    await app.open();
    await expect(page.locator('#stitle')).toHaveText('Week 3 · Lower');
    await expect(page.locator('#weeks button[data-w="3"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#sessions button[data-s="Lower"]')).toHaveAttribute('aria-pressed', 'true');
  });

  test('re-opens today\'s session if one was logged today', async ({ app, page }) => {
    await app.seed([entry(3, 'Upper', 'Flat DB Press (Heavy)', [{ l: 20, r: 5 }], { date: '2026-12-13' })]);
    await app.open();
    await expect(page.locator('#stitle')).toHaveText('Week 3 · Upper');
    await expect(page.locator('#sub')).toHaveText('Up next: Week 3 Lower · Block 1 of 3');
  });
});

test.describe('up next', () => {
  test('an empty log starts at Week 1 Upper', async ({ app, page }) => {
    await app.seed([]);
    await app.open();
    await expect(page.locator('#sub')).toHaveText('Up next: Week 1 Upper · Block 1 of 3');
    await expect(page.locator('#pbarl')).toHaveText('0 of 60 sessions logged');
  });

  test('after Legs it moves to the next week and block', async ({ app, page }) => {
    await app.seed([entry(4, 'Legs', 'Romanian Deadlift', [{ l: 40, r: 10 }])]);
    await app.open();
    await expect(page.locator('#sub')).toHaveText('Up next: Week 5 Upper · Block 2 of 3');
  });

  test('after Week 12 Legs the program is complete', async ({ app, page }) => {
    await app.seed([entry(12, 'Legs', 'Romanian Deadlift', [{ l: 60, r: 10 }])]);
    await app.open();
    await expect(page.locator('#sub')).toHaveText('Program complete — nice work');
  });

  test('a note alone counts as a logged session', async ({ app, page }) => {
    await app.seed([entry(1, 'Upper', 'Flat DB Press (Heavy)', [], { note: 'Skipped' })]);
    await app.open();
    await expect(page.locator('#sub')).toHaveText('Up next: Week 1 Lower · Block 1 of 3');
  });
});

test.describe('theme', () => {
  test('light mode', async ({ app, page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await app.open();
    await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
    await expect(page.locator('.top')).toHaveCSS('background-color', 'rgb(31, 79, 209)');
  });

  test('dark mode', async ({ app, page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await app.open();
    await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(14, 16, 20)');
    await expect(page.locator('body')).toHaveCSS('color', 'rgb(238, 240, 244)');
  });
});

test.describe('install as an app', () => {
  test('manifest and icons are served', async ({ request }) => {
    const m = await (await request.get('manifest.webmanifest')).json();
    expect(m).toMatchObject({ display: 'standalone', start_url: './' });
    for (const f of ['icon-180.png', 'icon-192.png', 'icon-512.png', 'sw.js']) {
      expect((await request.get(f)).ok(), f).toBe(true);
    }
  });

  test('iPhone home-screen tags are present', async ({ app, page }) => {
    await app.open();
    await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute('href', 'icon-180.png');
    await expect(page.locator('meta[name="apple-mobile-web-app-capable"]')).toHaveAttribute('content', 'yes');
    await expect(page.locator('meta[name="viewport"]')).toHaveAttribute('content', /viewport-fit=cover/);
  });

  test('inputs are at least 16px so iOS does not zoom in', async ({ app, page }) => {
    await app.open();
    for (const sel of ['.rows input', '#sdate', '.ex textarea']) {
      const size = await page.locator(sel).first().evaluate(el => parseFloat(getComputedStyle(el).fontSize));
      expect(size, sel).toBeGreaterThanOrEqual(16);
    }
  });
});
