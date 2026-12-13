// Shared setup: a fixed clock, a fresh phone (empty storage) for every test,
// and a check that the page logged no errors.
const base = require('@playwright/test');
const { expect } = base;

/** "Today" for every test: Sunday 13 Dec 2026, 10:00 London time. */
const NOW = new Date('2026-12-13T10:00:00Z');

const test = base.test.extend({
  /** Errors the page reported; the test fails if any are left at the end. */
  pageErrors: [async ({ page }, use) => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await use(errors);
    expect(errors, 'page errors').toEqual([]);
  }, { auto: true }],

  /** Open the app with the clock fixed at NOW. */
  app: async ({ page }, use) => {
    await page.clock.install({ time: NOW });
    const app = {
      page,
      open: async () => { await page.goto('/'); await expect(page.locator('.ex').first()).toBeVisible(); },
      go: async (w, s) => {
        await page.locator(`#weeks button[data-w="${w}"]`).click();
        await page.locator(`#sessions button[data-s="${s}"]`).click();
        await expect(page.locator('#stitle')).toHaveText(`Week ${w} · ${s}`);
      },
      /** A card by its planned exercise (stays the same when the exercise is swapped). */
      card: name => page.locator(`.ex[data-e="${name.replace(/"/g, '\\"')}"]`),
      field: (card, kind, i, f) => card.locator(`input[data-k="${kind}"][data-i="${i}"][data-f="${f}"]`),
      tab: async v => page.locator(`nav.tabs button[data-v="${v}"]`).click(),
      stored: () => page.evaluate(() => JSON.parse(localStorage.getItem('e5-entries-v1') || 'null')),
      meta: () => page.evaluate(() => JSON.parse(localStorage.getItem('e5-meta-v1') || 'null')),
      /** Replace stored data before the page loads (call before open()). */
      seed: async (entries, meta = {}) => page.addInitScript(([e, m]) => {
        if (!sessionStorage.getItem('seeded')) {
          localStorage.setItem('e5-entries-v1', JSON.stringify(e));
          localStorage.setItem('e5-meta-v1', JSON.stringify(m));
          sessionStorage.setItem('seeded', '1');
        }
      }, [entries, meta]),
    };
    await use(app);
  },
});

/** Build a stored entry. */
const entry = (w, s, e, sets = [], extra = {}) => ({ w, s, e, date: '2026-12-01', wu: [], sets, note: '', ts: 1, ...extra });

module.exports = { test, expect, NOW, entry };
