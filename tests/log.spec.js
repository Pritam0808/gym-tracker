// The Log screen: picking a session, the exercise cards, and saving sets.
const { test, expect, entry } = require('./fixtures');

test.describe('choosing a session', () => {
  test('shows 12 weeks and 5 sessions', async ({ app, page }) => {
    await app.open();
    await expect(page.locator('#weeks button')).toHaveCount(12);
    await expect(page.locator('#sessions button')).toHaveText(['Upper', 'Lower', 'Push', 'Pull', 'Legs']);
  });

  test('marks weeks and sessions that have data', async ({ app, page }) => {
    await app.open();
    for (const w of [1, 2, 3]) await expect(page.locator(`#weeks button[data-w="${w}"]`)).toHaveClass(/done/);
    await expect(page.locator('#weeks button[data-w="4"]')).not.toHaveClass(/done/);
    await app.go(2, 'Upper');
    await expect(page.locator('#sessions button.done')).toHaveCount(5);
    await app.go(1, 'Upper');
    await expect(page.locator('#sessions button.done')).toHaveText(['Upper', 'Lower', 'Push']);
  });

  test('shows the right exercises for each block', async ({ app, page }) => {
    await app.open();
    await app.go(3, 'Upper');
    await expect(page.locator('.ex h3')).toHaveCount(7);
    await expect(page.locator('.ex h3').first()).toHaveText('Flat DB Press (Heavy)');
    await app.go(5, 'Upper');
    await expect(page.locator('.ex h3').first()).toHaveText('2-Grip Pullup');
    await app.go(9, 'Lower');
    await expect(page.locator('.ex h3').first()).toHaveText('Machine Squat (Heavy)');
  });
});

test.describe('exercise card', () => {
  test('describes the prescription', async ({ app, page }) => {
    await app.open();
    await app.go(4, 'Upper');
    await expect(app.card('Flat DB Press (Heavy)').locator('.meta').first()).toHaveText('1 working set × 4-6 reps · rest ~3 min · 2-3 warm-ups');
    await expect(app.card('Flat DB Press (Back off)').locator('.meta').first()).toHaveText('1 working set × 8-10 reps · rest ~3 min · 0 warm-ups');
    await expect(app.card('Seated DB Shoulder Press').locator('.meta').first()).toHaveText('2 working sets × 10-12 reps · rest ~2 min · 1 warm-up');
  });

  test('has one row per warm-up and set, plus one for a dropset', async ({ app, page }) => {
    await app.open();
    await app.go(4, 'Upper');
    const heavy = app.card('Flat DB Press (Heavy)');
    await expect(heavy.locator('input[data-k="wu"][data-f="l"]')).toHaveCount(3);
    await expect(heavy.locator('input[data-k="sets"][data-f="l"]')).toHaveCount(1);
    const row = app.card('Seated Cable Row');
    await expect(row.locator('input[data-k="sets"][data-f="l"]')).toHaveCount(3);
  });

  test('lists swaps in the notes placeholder', async ({ app, page }) => {
    await app.open();
    await app.go(4, 'Upper');
    await expect(app.card('Flat DB Press (Heavy)').locator('textarea')).toHaveAttribute('placeholder', 'Notes · swaps: Machine Chest Press, Weighted Dip');
  });

  test('shows last time\'s working sets', async ({ app, page }) => {
    await app.open();
    await app.go(3, 'Upper');
    await expect(app.card('Flat DB Press (Heavy)').locator('[data-last]')).toHaveText('Last time (Wk 2): 17.5×6');
    await expect(app.card('Seated Cable Row').locator('[data-last]')).toHaveText('Last time (Wk 1): 40×10 · 40×9 · 20×11');
    await app.go(1, 'Upper');
    await expect(app.card('Flat DB Press (Heavy)').locator('[data-last]')).toHaveText('No earlier week logged for this exercise');
  });

  test('compares top load with last time and flags a new best', async ({ app, page }) => {
    await app.open();
    await app.go(3, 'Upper');
    const lat = app.card('2-Grip Lat Pulldown').locator('[data-calc]');
    await expect(lat).toContainText('Top load 43 kg');
    await expect(lat).toContainText('▲ +8 kg');
    await expect(lat.locator('.pr')).toHaveText('New best');
    const press = app.card('Flat DB Press (Heavy)').locator('[data-calc]');
    await expect(press).toContainText('= same load');
    await expect(press.locator('.pr')).toHaveCount(0);
  });

  test('shows a drop in load', async ({ app, page }) => {
    await app.open();
    await app.go(4, 'Upper');
    const card = app.card('Flat DB Press (Heavy)');
    await app.field(card, 'sets', 0, 'l').fill('15');
    await expect(card.locator('[data-calc]')).toContainText('▼ -2.5 kg');
  });

  test('superset first exercise has no rest button', async ({ app, page }) => {
    await app.open();
    await app.go(4, 'Upper');
    const a1 = app.card('A1: EZ Bar Skull Crusher');
    await expect(a1.locator('[data-rest]')).toHaveCount(0);
    await expect(a1.locator('.acts')).toContainText('Superset — go straight to the next exercise');
    await expect(app.card('A2: EZ Bar Curl').locator('[data-rest]')).toHaveText('Start rest · 1.5 min');
  });
});

test.describe('session summary', () => {
  test('counts exercises, sets, volume and change vs last week', async ({ app, page }) => {
    await app.open();
    await app.go(3, 'Upper');
    const stats = page.locator('#sstats');
    await expect(stats).toContainText('7/7exercises');
    await expect(stats).toContainText('13working sets');
    await expect(stats).toContainText('2,415 kg');
    await expect(stats.locator('.up')).toHaveText('+107% vs last wk');
  });

  test('updates as you type', async ({ app, page }) => {
    await app.open();
    await app.go(4, 'Push');
    await expect(page.locator('#sstats')).toContainText('0/5exercises');
    const card = app.card('Machine Shoulder Press');
    await app.field(card, 'sets', 0, 'l').fill('40');
    await app.field(card, 'sets', 0, 'r').fill('10');
    await expect(page.locator('#sstats')).toContainText('1/5exercises');
    await expect(page.locator('#sstats')).toContainText('400 kg');
  });
});

test.describe('saving', () => {
  test('saves a set as you type and keeps it after a reload', async ({ app, page }) => {
    await app.open();
    await app.go(4, 'Pull');
    const card = app.card('Weighted Pullup');
    await app.field(card, 'sets', 0, 'l').fill('42.5');
    await app.field(card, 'sets', 0, 'r').fill('8');
    await expect(page.locator('#status')).toHaveText('Saved on this phone');
    const saved = (await app.stored()).find(e => e.w === 4 && e.e === 'Weighted Pullup');
    expect(saved).toMatchObject({ s: 'Pull', sets: [{ l: 42.5, r: 8 }], date: '2026-12-13' });
    await page.reload();
    await app.go(4, 'Pull');
    await expect(app.field(app.card('Weighted Pullup'), 'sets', 0, 'l')).toHaveValue('42.5');
    await expect(app.field(app.card('Weighted Pullup'), 'sets', 0, 'r')).toHaveValue('8');
  });

  test('fills in today\'s date for a new session', async ({ app, page }) => {
    await app.open();
    await app.go(4, 'Legs');
    await expect(page.locator('#sdate')).toHaveValue('');
    await app.field(app.card('Leg Press'), 'sets', 0, 'r').fill('10');
    await expect(page.locator('#sdate')).toHaveValue('2026-12-13');
  });

  test('keeps the existing date when editing an old session', async ({ app, page }) => {
    await app.open();
    await app.go(3, 'Upper');
    await expect(page.locator('#sdate')).toHaveValue('2026-12-10');
    await app.card('Seated Cable Row').locator('textarea').fill('Felt strong');
    const saved = (await app.stored()).find(e => e.w === 3 && e.e === 'Seated Cable Row');
    expect(saved).toMatchObject({ date: '2026-12-10', note: 'Felt strong' });
  });

  test('reads a comma as a decimal point', async ({ app, page }) => {
    await app.open();
    await app.go(4, 'Push');
    await app.field(app.card('DB Lateral Raise'), 'sets', 0, 'l').fill('7,5');
    expect((await app.stored()).find(e => e.w === 4 && e.e === 'DB Lateral Raise').sets[0].l).toBe(7.5);
  });

  test('stores reps as whole, non-negative numbers', async ({ app, page }) => {
    await app.open();
    await app.go(4, 'Push');
    const card = app.card('DB Lateral Raise');
    await app.field(card, 'sets', 0, 'r').fill('8.6');
    await app.field(card, 'sets', 1, 'r').fill('-3');
    expect((await app.stored()).find(e => e.w === 4 && e.e === 'DB Lateral Raise').sets).toEqual([{ l: null, r: 9 }, { l: null, r: 0 }]);
  });

  test('ignores text that is not a number', async ({ app, page }) => {
    await app.open();
    await app.go(4, 'Push');
    const card = app.card('DB Lateral Raise');
    await app.field(card, 'sets', 0, 'l').fill('abc');
    expect((await app.stored()).find(e => e.w === 4 && e.e === 'DB Lateral Raise')).toBeUndefined();
  });

  test('skips empty rows between filled ones', async ({ app, page }) => {
    await app.open();
    await app.go(4, 'Push');
    const card = app.card('Machine Shoulder Press');
    await app.field(card, 'sets', 0, 'l').fill('30');
    await app.field(card, 'sets', 2, 'l').fill('40');
    expect((await app.stored()).find(e => e.w === 4 && e.e === 'Machine Shoulder Press').sets).toEqual([{ l: 30, r: null }, { l: 40, r: null }]);
  });

  test('saves warm-ups separately from working sets', async ({ app, page }) => {
    await app.open();
    await app.go(4, 'Push');
    const card = app.card('Machine Shoulder Press');
    await app.field(card, 'wu', 0, 'l').fill('20');
    await app.field(card, 'wu', 0, 'r').fill('10');
    const saved = (await app.stored()).find(e => e.w === 4 && e.e === 'Machine Shoulder Press');
    expect(saved).toMatchObject({ wu: [{ l: 20, r: 10 }], sets: [] });
    await expect(card.locator('[data-calc]')).toContainText('Top load –');
  });

  test('clearing every field removes the entry', async ({ app, page }) => {
    await app.open();
    await app.go(4, 'Push');
    const card = app.card('Machine Shoulder Press');
    await app.field(card, 'sets', 0, 'l').fill('30');
    expect((await app.stored()).some(e => e.w === 4 && e.e === 'Machine Shoulder Press')).toBe(true);
    await app.field(card, 'sets', 0, 'l').fill('');
    expect((await app.stored()).some(e => e.w === 4 && e.e === 'Machine Shoulder Press')).toBe(false);
    await expect(page.locator('#weeks button[data-w="4"]')).not.toHaveClass(/done/);
  });

  test('a note alone is saved', async ({ app, page }) => {
    await app.open();
    await app.go(4, 'Push');
    await app.card('Close-Grip Push Up').locator('textarea').fill('Skipped — elbow sore');
    expect((await app.stored()).find(e => e.w === 4 && e.e === 'Close-Grip Push Up')).toMatchObject({ note: 'Skipped — elbow sore', sets: [] });
  });

  test('marks the week as done once something is logged', async ({ app, page }) => {
    await app.open();
    await app.go(4, 'Push');
    await expect(page.locator('#weeks button[data-w="4"]')).not.toHaveClass(/done/);
    await app.field(app.card('Machine Shoulder Press'), 'sets', 0, 'l').fill('30');
    await expect(page.locator('#weeks button[data-w="4"]')).toHaveClass(/done/);
    await expect(page.locator('#sessions button[data-s="Push"]')).toHaveClass(/done/);
    await expect(page.locator('#pbarl')).toHaveText('10 of 60 sessions logged');
  });

  test('typing does not rebuild the week chips (scroll position stays)', async ({ app, page }) => {
    await app.open();
    await app.go(11, 'Push');
    const chip = await page.locator('#weeks button[data-w="11"]').elementHandle();
    const before = await page.locator('#weeks').evaluate(el => el.scrollLeft);
    await app.field(app.card('Standing DB Arnold Press'), 'sets', 0, 'l').fill('20');
    expect(await chip.evaluate(el => el.isConnected)).toBe(true);
    expect(await page.locator('#weeks').evaluate(el => el.scrollLeft)).toBe(before);
  });

  test('changing the date moves the whole session', async ({ app, page }) => {
    await app.open();
    await app.go(3, 'Upper');
    await page.locator('#sdate').fill('2026-12-11');
    await expect(page.locator('#status')).toHaveText('Date saved');
    const dates = (await app.stored()).filter(e => e.w === 3 && e.s === 'Upper').map(e => e.date);
    expect(new Set(dates)).toEqual(new Set(['2026-12-11']));
  });

  test('text in notes is shown as text, not run as code', async ({ app, page }) => {
    await app.open();
    await app.go(4, 'Push');
    await app.card('DB Lateral Raise').locator('textarea').fill('<img src=x onerror="window.hacked=1">');
    await page.reload();
    await app.go(4, 'Push');
    await expect(app.card('DB Lateral Raise').locator('textarea')).toHaveValue('<img src=x onerror="window.hacked=1">');
    await app.tab('history');
    expect(await page.evaluate(() => window.hacked)).toBeUndefined();
    await expect(page.locator('#hist img')).toHaveCount(0);
  });
});

test.describe('adding rows', () => {
  test('+ set adds a row and focuses it, up to 5', async ({ app, page }) => {
    await app.open();
    await app.go(4, 'Upper');
    const card = app.card('Flat DB Press (Heavy)');
    const add = card.locator('[data-add="sets"]');
    await add.click();
    await expect(card.locator('input[data-k="sets"][data-f="l"]')).toHaveCount(2);
    await expect(app.field(card, 'sets', 1, 'l')).toBeFocused();
    for (let i = 0; i < 6; i++) await add.click();
    await expect(card.locator('input[data-k="sets"][data-f="l"]')).toHaveCount(5);
  });

  test('+ warm-up adds rows up to 4', async ({ app, page }) => {
    await app.open();
    await app.go(4, 'Upper');
    const card = app.card('Seated DB Shoulder Press');
    for (let i = 0; i < 5; i++) await card.locator('[data-add="wu"]').click();
    await expect(card.locator('input[data-k="wu"][data-f="l"]')).toHaveCount(4);
  });

  test('a set typed in an added row is saved (empty rows above are dropped)', async ({ app, page }) => {
    await app.open();
    await app.go(4, 'Upper');
    const card = app.card('Flat DB Press (Heavy)');
    for (let i = 0; i < 4; i++) await card.locator('[data-add="sets"]').click();
    await app.field(card, 'sets', 4, 'l').fill('10');
    await page.reload();
    await app.go(4, 'Upper');
    await expect(app.field(app.card('Flat DB Press (Heavy)'), 'sets', 0, 'l')).toHaveValue('10');
  });
});
