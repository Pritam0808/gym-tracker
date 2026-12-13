// Layout adapts to every iPhone width, including Display Zoom ("Larger Text").
const { test, expect } = require('./fixtures');

const WIDTHS = [
  [320, 'iPhone SE with Display Zoom'],
  [375, 'iPhone 16 Pro / 17 Pro with Display Zoom, iPhone SE'],
  [393, 'iPhone 16 / 15'],
  [402, 'iPhone 16 Pro / 17 Pro'],
  [440, 'iPhone 16 Pro Max / 17 Pro Max'],
];

/** Fail if anything sticks out past the right edge of the screen. */
const noSideways = async page => {
  const over = await page.evaluate(() => {
    const w = document.documentElement.clientWidth;
    return [...document.querySelectorAll('main *, header *')]
      .filter(el => el.offsetParent && !el.closest('.chips, .scroll'))
      .filter(el => el.getBoundingClientRect().right > w + 1)
      .map(el => el.tagName + '.' + el.className + ' "' + el.textContent.trim().slice(0, 30) + '"');
  });
  expect(over, 'elements wider than the screen').toEqual([]);
};

for (const [width, name] of WIDTHS) {
  test.describe(`${width}px wide (${name})`, () => {
    test.use({ viewport: { width, height: 800 } });

    test('Log: sessions on one row, nothing off screen', async ({ app, page }) => {
      await app.open();
      const tops = await page.locator('#sessions button').evaluateAll(bs => bs.map(b => Math.round(b.getBoundingClientRect().top)));
      expect(new Set(tops).size, 'session buttons on one row').toBe(1);
      for (const b of await page.locator('#sessions button').all()) {
        expect(await b.evaluate(el => el.scrollWidth <= el.clientWidth), await b.textContent()).toBe(true);
      }
      await app.go(3, 'Upper');
      await noSideways(page);
    });

    test('Log: date picker and its label share a row', async ({ app, page }) => {
      await app.open();
      const label = await page.locator('.sdate label').boundingBox();
      const input = await page.locator('#sdate').boundingBox();
      expect(Math.abs(label.y + label.height / 2 - (input.y + input.height / 2))).toBeLessThan(4);
    });

    test('Log: prescription parts never split mid-phrase', async ({ app, page }) => {
      await app.open();
      for (const span of await page.locator('.meta .nw').all()) {
        const lines = await span.evaluate(el => el.getClientRects().length);
        expect(lines, await span.textContent()).toBe(1);
      }
    });

    test('Timer: shows the whole exercise name', async ({ app, page }) => {
      await app.open();
      await app.go(3, 'Upper');
      await app.card('2-Grip Lat Pulldown').locator('[data-rest]').click();
      const label = page.locator('#tlabel');
      await expect(label).toHaveText('2-Grip Lat Pulldown');
      expect(await label.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
      const t = await page.locator('#timer').boundingBox();
      expect(t.x + t.width).toBeLessThanOrEqual(width);
    });

    test('Progress: every column fits, totals stay on screen', async ({ app, page }) => {
      await app.open();
      await app.tab('progress');
      const gain = await page.locator('thead th').last().boundingBox();
      expect(gain.x + gain.width, 'Gain column visible').toBeLessThanOrEqual(width);
      expect(await page.locator('.scroll').evaluate(el => el.scrollWidth <= el.clientWidth + 1), 'table needs no sideways scroll').toBe(true);
      await noSideways(page);
    });

    test('History: nothing off screen', async ({ app, page }) => {
      await app.open();
      await app.tab('history');
      await noSideways(page);
    });
  });
}
