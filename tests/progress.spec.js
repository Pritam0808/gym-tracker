// The Progress screen.
const { test, expect, entry } = require('./fixtures');

test.beforeEach(async ({ app }) => {
  await app.open();
  await app.tab('progress');
});

const row = (page, name) => page.locator('#ptab tr[data-key]', { has: page.getByRole('cell', { name, exact: true }) });

test('totals for the whole log', async ({ page }) => {
  const kpi = page.locator('#kpi > div');
  await expect(kpi).toHaveText(['9sessions', '77working sets', '9new bests', '20.4 ttotal lifted']);
});

test('one chip per block, block 1 selected', async ({ page }) => {
  await expect(page.locator('#blocks button')).toHaveText(['Block 1 · Wk 1–4', 'Block 2 · Wk 5–8', 'Block 3 · Wk 9–12']);
  await expect(page.locator('#blocks button[aria-pressed="true"]')).toHaveText('Block 1 · Wk 1–4');
});

test('table lists every exercise of the block under its session', async ({ page }) => {
  await expect(page.locator('#ptab tr.sess')).toHaveText(['Upper', 'Lower', 'Push', 'Pull', 'Legs']);
  await expect(page.locator('#ptab tr[data-key]')).toHaveCount(27);
});

test('shows top load per week, best and gain', async ({ page }) => {
  await expect(row(page, '2-Grip Lat Pulldown').locator('td')).toHaveText(['2-Grip Lat Pulldown', '35', '35', '43', '–', '43', '+8']);
  await expect(row(page, 'Seated Cable Row').locator('td')).toHaveText(['Seated Cable Row', '40', '–', '43', '–', '43', '+3']);
  await expect(row(page, 'Seated Cable Row').locator('td').last()).toHaveClass('up');
});

test('no gain shown with only one week', async ({ page }) => {
  await expect(row(page, 'Leg Press').locator('td')).toHaveText(['Leg Press', '–', '170', '–', '–', '170', '–']);
});

test('gain is 0 when week 1 was the best', async ({ app, page }) => {
  await app.seed([entry(1, 'Push', 'DB Lateral Raise', [{ l: 10, r: 10 }]), entry(2, 'Push', 'DB Lateral Raise', [{ l: 7.5, r: 10 }])]);
  await page.reload();
  await app.tab('progress');
  await expect(row(page, 'DB Lateral Raise').locator('td')).toHaveText(['DB Lateral Raise', '10', '7.5', '–', '–', '10', '0']);
  await expect(row(page, 'DB Lateral Raise').locator('td').last()).toHaveClass('');
});

test('switching block changes the week columns and exercises', async ({ page }) => {
  await page.locator('#blocks button[data-b="2"]').click();
  await expect(page.locator('thead th')).toHaveText(['Exercise', 'Wk 5', 'Wk 6', 'Wk 7', 'Wk 8', 'Best', 'Gain']);
  await expect(page.locator('#ptab tr[data-key] td:first-child').first()).toHaveText('2-Grip Pullup');
  await page.locator('#blocks button[data-b="3"]').click();
  await expect(page.locator('thead th').nth(1)).toHaveText('Wk 9');
});

test('tapping a row shows every set for that exercise', async ({ page }) => {
  const detail = page.locator('#detail');
  await expect(detail).toBeHidden();
  await row(page, '2-Grip Lat Pulldown').click();
  await expect(detail).toBeVisible();
  await expect(detail.locator('h3')).toHaveText('2-Grip Lat Pulldown');
  await expect(detail.locator('.meta')).toHaveText('Upper · Block 1');
  await expect(detail.locator('.wk')).toHaveCount(4);
  await expect(detail.locator('.wk').nth(2)).toContainText('43 kg');
  await expect(detail.locator('.wk').nth(2).locator('i')).toHaveClass('best');
  await expect(detail.locator('.wk').nth(0).locator('small')).toContainText("32.5×12 · 35×9 — Both sets wide grip (didn't alternate to underhand)");
  await expect(row(page, '2-Grip Lat Pulldown')).toHaveAttribute('aria-selected', 'true');
});

test('tapping the row again hides the detail', async ({ page }) => {
  await row(page, 'Leg Press').click();
  await expect(page.locator('#detail')).toBeVisible();
  await row(page, 'Leg Press').click();
  await expect(page.locator('#detail')).toBeHidden();
});

test('switching block closes the detail', async ({ page }) => {
  await row(page, 'Leg Press').click();
  await page.locator('#blocks button[data-b="2"]').click();
  await expect(page.locator('#detail')).toBeHidden();
});

test('reflects new sets logged on the Log screen', async ({ app, page }) => {
  await app.tab('log');
  await app.go(4, 'Upper');
  await app.field(app.card('2-Grip Lat Pulldown'), 'sets', 0, 'l').fill('50');
  await app.tab('progress');
  await expect(row(page, '2-Grip Lat Pulldown').locator('td')).toHaveText(['2-Grip Lat Pulldown', '35', '35', '43', '50', '50', '+15']);
  await expect(page.locator('#kpi > div').nth(2)).toHaveText('10new bests');
});
