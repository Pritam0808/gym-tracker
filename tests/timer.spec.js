// The rest timer.
const { test, expect } = require('./fixtures');

test.beforeEach(async ({ app, page }) => {
  // Count beeps: each beep plays 3 short tones.
  await page.addInitScript(() => {
    window.__tones = 0;
    const Real = window.AudioContext;
    window.AudioContext = class extends Real {
      createOscillator() { window.__tones++; return super.createOscillator(); }
    };
  });
  await app.open();
  await page.clock.pauseAt(new Date('2026-12-13T10:05:00Z'));
  await app.go(4, 'Upper');
});

const timer = page => ({
  box: page.locator('#timer'),
  clock: page.locator('#tclock'),
  label: page.locator('#tlabel'),
});

test('starts with the exercise\'s rest time', async ({ app, page }) => {
  const t = timer(page);
  await expect(t.box).toBeHidden();
  await app.card('Flat DB Press (Heavy)').locator('[data-rest]').click();
  await expect(t.box).toBeVisible();
  await expect(t.clock).toHaveText('3:00');
  await expect(t.label).toHaveText('Rest · Flat DB Press (Heavy)');
});

test('uses 2 min and 1.5 min rests', async ({ app, page }) => {
  const t = timer(page);
  await app.card('2-Grip Lat Pulldown').locator('[data-rest]').click();
  await expect(t.clock).toHaveText('2:00');
  await app.card('A2: EZ Bar Curl').locator('[data-rest]').click();
  await expect(t.clock).toHaveText('1:30');
  await expect(t.label).toHaveText('Rest · A2: EZ Bar Curl');
});

test('counts down', async ({ app, page }) => {
  await app.card('Flat DB Press (Heavy)').locator('[data-rest]').click();
  await page.clock.runFor(61_000);
  await expect(timer(page).clock).toHaveText('1:59');
});

test('+30s adds time', async ({ app, page }) => {
  await app.card('Flat DB Press (Heavy)').locator('[data-rest]').click();
  await page.locator('#tplus').click();
  await expect(timer(page).clock).toHaveText('3:30');
});

test('turns yellow, says rest is over and beeps once', async ({ app, page }) => {
  const t = timer(page);
  await app.card('A2: EZ Bar Curl').locator('[data-rest]').click();
  await page.clock.runFor(95_000);
  await expect(t.box).toHaveClass(/over/);
  await expect(t.label).toHaveText('Rest over — next set');
  await expect(t.clock).toHaveText('+0:05');
  expect(await page.evaluate(() => window.__tones)).toBe(3);
  await page.clock.runFor(10_000);
  expect(await page.evaluate(() => window.__tones)).toBe(3);
});

test('+30s after rest is over counts from now', async ({ app, page }) => {
  const t = timer(page);
  await app.card('A2: EZ Bar Curl').locator('[data-rest]').click();
  await page.clock.runFor(120_000);
  await page.locator('#tplus').click();
  await expect(t.clock).toHaveText('0:30');
  await expect(t.box).not.toHaveClass(/over/);
  await page.clock.runFor(31_000);
  expect(await page.evaluate(() => window.__tones)).toBe(6);
});

test('Done closes it and removes the extra page space', async ({ app, page }) => {
  await app.card('Flat DB Press (Heavy)').locator('[data-rest]').click();
  await expect(page.locator('body')).toHaveClass(/timing/);
  await page.locator('#tstop').click();
  await expect(timer(page).box).toBeHidden();
  await expect(page.locator('body')).not.toHaveClass(/timing/);
});

test('does not cover the last card', async ({ app, page }) => {
  await app.card('Flat DB Press (Heavy)').locator('[data-rest]').click();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const note = await page.locator('.ex').last().locator('textarea').boundingBox();
  const box = await page.locator('#timer').boundingBox();
  expect(note.y + note.height).toBeLessThanOrEqual(box.y);
});

test('starting another rest restarts the countdown', async ({ app, page }) => {
  await app.card('Flat DB Press (Heavy)').locator('[data-rest]').click();
  await page.clock.runFor(200_000);
  await app.card('2-Grip Lat Pulldown').locator('[data-rest]').click();
  await expect(timer(page).clock).toHaveText('2:00');
  await expect(timer(page).box).not.toHaveClass(/over/);
});
