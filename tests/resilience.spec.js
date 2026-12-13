// What happens when things go wrong: storage blocked or damaged, no network.
const { test: base, expect } = require('@playwright/test');
const { test } = require('./fixtures');

test('keeps working when the phone blocks storage, and says so', async ({ app, page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = function () { throw new DOMException('full', 'QuotaExceededError'); };
  });
  await app.open();
  await app.go(4, 'Push');
  await app.field(app.card('Machine Shoulder Press'), 'sets', 0, 'l').fill('30');
  await expect(page.locator('#status')).toHaveText('Could not save — phone storage is full or blocked');
  await expect(page.locator('#weeks button[data-w="4"]')).toHaveClass(/done/);
  await app.tab('history');
  await expect(page.locator('#bstate')).toHaveText('This phone is blocking storage — save a backup now.');
});

test('starts up even if stored data is damaged', async ({ app, page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('done')) { localStorage.setItem('e5-entries-v1', '{not json'); sessionStorage.setItem('done', '1'); }
  });
  await app.open();
  await expect(page.locator('#sub')).toHaveText(/^Up next/);
});

test('keeps the unit and tab labels', async ({ app, page }) => {
  await app.open();
  await expect(page.locator('nav.tabs button')).toHaveText(['Log', 'Progress', 'History']);
  await expect(page.locator('nav.tabs button[data-v="log"]')).toHaveAttribute('aria-current', 'page');
  await app.tab('progress');
  await expect(page.locator('#v-log')).toBeHidden();
  await expect(page.locator('#v-progress')).toBeVisible();
  await expect(page.locator('nav.tabs button[data-v="progress"]')).toHaveAttribute('aria-current', 'page');
});

base.describe('offline', () => {
  base('opens with no network after the first visit', async ({ page, context }) => {
    await page.goto('/');
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload(); // now controlled by the service worker
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator('.ex').first()).toBeVisible();
    await expect(page.locator('#sub')).toHaveText(/^Up next/);
  });

  base('serves the newest page when online', async ({ page, context }) => {
    await page.goto('/');
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    // A newer index.html is now on the server; the service worker must fetch it rather than use its cache.
    await context.route(url => url.pathname === '/', r =>
      r.fulfill({ contentType: 'text/html', body: '<!DOCTYPE html><title>new</title><p id="v">new version</p>' }));
    await page.reload();
    await expect(page.locator('#v')).toHaveText('new version');
  });
});
