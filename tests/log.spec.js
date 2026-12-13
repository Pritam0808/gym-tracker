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

  test('lists the planned exercise and its substitutes', async ({ app, page }) => {
    await app.open();
    await app.go(4, 'Upper');
    await expect(app.card('Flat DB Press (Heavy)').locator('[data-swap] option')).toHaveText(['Flat DB Press (Heavy) (planned)', 'Machine Chest Press', 'Weighted Dip', 'Other…']);
    await expect(app.card('A1: EZ Bar Skull Crusher').locator('[data-swap] option').first()).toHaveText('EZ Bar Skull Crusher (planned)');
  });

  test('labels rows as warm-ups and working sets', async ({ app, page }) => {
    await app.open();
    await app.go(4, 'Upper');
    await expect(app.card('Seated Cable Row').locator('[data-rows="sets"] .t')).toHaveText(['Working set 1', 'Working set 2', 'Working set 3']);
    await expect(app.card('Seated Cable Row').locator('[data-rows="wu"] .t')).toHaveText(['Warm-up 1']);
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
    await expect(a1.locator('.acts').first()).toContainText('Superset — go straight to the next exercise');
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

test.describe('adding and removing rows', () => {
  const rows = (card, k) => card.locator(`[data-rows="${k}"] .row`);
  const step = (card, k, d) => card.locator(`[data-step="${k}"][data-d="${d}"]`);

  test('+ adds a working set and focuses it, up to 5', async ({ app, page }) => {
    await app.open();
    await app.go(4, 'Upper');
    const card = app.card('Flat DB Press (Heavy)');
    await step(card, 'sets', 1).click();
    await expect(rows(card, 'sets')).toHaveCount(2);
    await expect(app.field(card, 'sets', 1, 'l')).toBeFocused();
    for (let i = 0; i < 3; i++) await step(card, 'sets', 1).click();
    await expect(rows(card, 'sets')).toHaveCount(5);
    await expect(step(card, 'sets', 1)).toBeDisabled();
  });

  test('+ adds warm-ups up to 4', async ({ app, page }) => {
    await app.open();
    await app.go(4, 'Upper');
    const card = app.card('Seated DB Shoulder Press');
    for (let i = 0; i < 3; i++) await step(card, 'wu', 1).click();
    await expect(rows(card, 'wu')).toHaveCount(4);
    await expect(step(card, 'wu', 1)).toBeDisabled();
  });

  test('− removes an empty row straight away', async ({ app, page }) => {
    await app.open();
    await app.go(4, 'Upper');
    const card = app.card('Flat DB Press (Heavy)');
    await expect(rows(card, 'wu')).toHaveCount(3);
    await step(card, 'wu', -1).click();
    await expect(rows(card, 'wu')).toHaveCount(2);
    await expect(card.locator('[data-rows="wu"] .t')).toHaveText(['Warm-up 1', 'Warm-up 2']);
  });

  test('warm-ups can go down to 0, working sets to 1', async ({ app, page }) => {
    await app.open();
    await app.go(4, 'Upper');
    const card = app.card('Seated DB Shoulder Press');
    await step(card, 'wu', -1).click();
    await expect(rows(card, 'wu')).toHaveCount(0);
    await expect(step(card, 'wu', -1)).toBeDisabled();
    await step(card, 'sets', -1).click();
    await expect(rows(card, 'sets')).toHaveCount(1);
    await expect(step(card, 'sets', -1)).toBeDisabled();
  });

  test('− asks before removing a row with numbers, and keeps it if you say no', async ({ app, page }) => {
    await app.open();
    await app.go(4, 'Upper');
    const card = app.card('Seated DB Shoulder Press');
    await app.field(card, 'sets', 1, 'l').fill('12.5');
    await app.field(card, 'sets', 1, 'r').fill('9');
    page.once('dialog', d => { expect(d.message()).toBe('Remove Working set 2 (12.5 kg × 9)?'); d.dismiss(); });
    await step(card, 'sets', -1).click();
    await expect(rows(card, 'sets')).toHaveCount(2);
    expect((await app.stored()).find(e => e.w === 4 && e.e === 'Seated DB Shoulder Press').sets).toHaveLength(1);
  });

  test('− removes a row with numbers once confirmed, and deletes its data', async ({ app, page }) => {
    await app.open();
    await app.go(4, 'Upper');
    const card = app.card('Seated DB Shoulder Press');
    await app.field(card, 'sets', 0, 'l').fill('10');
    await app.field(card, 'sets', 1, 'l').fill('12.5');
    page.once('dialog', d => d.accept());
    await step(card, 'sets', -1).click();
    await expect(rows(card, 'sets')).toHaveCount(1);
    expect((await app.stored()).find(e => e.w === 4 && e.e === 'Seated DB Shoulder Press').sets).toEqual([{ l: 10, r: null }]);
  });

  test('the number of rows is remembered', async ({ app, page }) => {
    await app.open();
    await app.go(4, 'Upper');
    const card = app.card('Flat DB Press (Heavy)');
    await step(card, 'wu', -1).click();
    await step(card, 'sets', 1).click();
    await page.reload();
    await app.go(4, 'Upper');
    const again = app.card('Flat DB Press (Heavy)');
    await expect(rows(again, 'wu')).toHaveCount(2);
    await expect(rows(again, 'sets')).toHaveCount(2);
    await app.go(5, 'Upper');
    await app.go(4, 'Upper');
    await expect(rows(app.card('Flat DB Press (Heavy)'), 'wu')).toHaveCount(2);
  });

  test('other weeks keep the planned number of rows', async ({ app, page }) => {
    await app.open();
    await app.go(4, 'Upper');
    await step(app.card('Flat DB Press (Heavy)'), 'wu', -1).click();
    await app.go(3, 'Lower');
    await app.go(1, 'Upper');
    await expect(rows(app.card('Flat DB Press (Heavy)'), 'wu')).toHaveCount(3);
  });

  test('a set typed in an added row is saved', async ({ app, page }) => {
    await app.open();
    await app.go(4, 'Upper');
    const card = app.card('Flat DB Press (Heavy)');
    await step(card, 'sets', 1).click();
    await app.field(card, 'sets', 0, 'l').fill('17.5');
    await app.field(card, 'sets', 1, 'l').fill('12.5');
    expect((await app.stored()).find(e => e.w === 4 && e.e === 'Flat DB Press (Heavy)').sets).toEqual([{ l: 17.5, r: null }, { l: 12.5, r: null }]);
  });
});

test.describe('swapping an exercise', () => {
  const pick = (card, value) => card.locator('[data-swap]').selectOption(value);

  test('picking a substitute renames the card and saves the choice', async ({ app, page }) => {
    await app.open();
    await app.go(4, 'Lower');
    const card = app.card('Hack Squat (Heavy)');
    await pick(card, 'Leg Press');
    await expect(card.locator('[data-title]')).toHaveText('Leg Press');
    await expect(card.locator('[data-for]')).toHaveText('Swap for Hack Squat (Heavy)');
    await app.field(card, 'sets', 0, 'l').fill('150');
    expect((await app.stored()).find(e => e.w === 4 && e.e === 'Hack Squat (Heavy)')).toMatchObject({ sub: 'Leg Press', sets: [{ l: 150, r: null }] });
    await page.reload();
    await app.go(4, 'Lower');
    await expect(page.locator('.ex [data-title]').first()).toHaveText('Leg Press');
    await expect(page.locator('.ex [data-swap]').first()).toHaveValue('Leg Press');
  });

  test('the swap is kept even before any set is logged', async ({ app, page }) => {
    await app.open();
    await app.go(4, 'Lower');
    await pick(app.card('Hack Squat (Heavy)'), 'Machine Squat');
    await page.reload();
    await app.go(4, 'Lower');
    await expect(page.locator('.ex [data-title]').first()).toHaveText('Machine Squat');
  });

  test('the swap carries forward to later weeks until changed', async ({ app, page }) => {
    await app.open();
    await app.go(3, 'Lower');
    await pick(app.card('Hack Squat (Heavy)'), 'Leg Press');
    await app.go(4, 'Lower');
    await expect(page.locator('.ex [data-title]').first()).toHaveText('Leg Press');
    await pick(page.locator('.ex').first(), '');
    await expect(page.locator('.ex [data-title]').first()).toHaveText('Hack Squat (Heavy)');
    await expect(page.locator('.ex [data-for]').first()).toBeHidden();
    await app.go(3, 'Lower');
    await expect(page.locator('.ex [data-title]').first()).toHaveText('Leg Press');
  });

  test('earlier weeks are not changed by a later swap', async ({ app, page }) => {
    await app.open();
    await app.go(4, 'Lower');
    await pick(app.card('Hack Squat (Heavy)'), 'Leg Press');
    await app.go(2, 'Lower');
    await expect(page.locator('.ex [data-title]').first()).toHaveText('Hack Squat (Heavy)');
  });

  test('superset labels are kept', async ({ app, page }) => {
    await app.open();
    await app.go(4, 'Upper');
    const card = app.card('A2: EZ Bar Curl');
    await pick(card, 'DB Curl');
    await expect(card.locator('[data-title]')).toHaveText('A2: DB Curl');
  });

  test('Other… lets you type any exercise', async ({ app, page }) => {
    await app.open();
    await app.go(4, 'Lower');
    const card = app.card('Hack Squat (Heavy)');
    page.once('dialog', d => { expect(d.message()).toBe('What exercise did you do instead of Hack Squat (Heavy)?'); d.accept('Smith Machine Squat'); });
    await pick(card, '__other');
    await expect(card.locator('[data-title]')).toHaveText('Smith Machine Squat');
    await expect(card.locator('[data-swap]')).toHaveValue('Smith Machine Squat');
    await app.field(card, 'sets', 0, 'r').fill('8');
    await page.reload();
    await app.go(5, 'Lower');
    await app.go(4, 'Lower');
    await expect(page.locator('.ex [data-swap]').first().locator('option')).toContainText(['Smith Machine Squat']);
  });

  test('cancelling Other… keeps the previous choice', async ({ app, page }) => {
    await app.open();
    await app.go(4, 'Lower');
    const card = app.card('Hack Squat (Heavy)');
    await pick(card, 'Leg Press');
    page.once('dialog', d => d.dismiss());
    await pick(card, '__other');
    await expect(card.locator('[data-swap]')).toHaveValue('Leg Press');
    await expect(card.locator('[data-title]')).toHaveText('Leg Press');
  });

  test('last time and new best only compare the same exercise', async ({ app, page }) => {
    await app.open();
    await app.go(4, 'Lower');
    const card = app.card('Hack Squat (Heavy)');
    await pick(card, 'Machine Squat');
    await expect(card.locator('[data-last]')).toHaveText('No earlier week logged for this exercise');
    await app.field(card, 'sets', 0, 'l').fill('200');
    await expect(card.locator('.pr')).toHaveCount(0);
    await pick(card, '');
    await expect(card.locator('[data-last]')).toHaveText('Last time (Wk 2): 140×7');
    await expect(card.locator('.pr')).toHaveText('New best');
  });

  test('history and the rest timer show what was done', async ({ app, page }) => {
    await app.open();
    await app.go(4, 'Lower');
    const card = app.card('Hack Squat (Heavy)');
    await pick(card, 'Leg Press');
    await app.field(card, 'sets', 0, 'l').fill('150');
    await card.locator('[data-rest]').click();
    await expect(page.locator('#tlabel')).toHaveText('Leg Press');
    await page.locator('#tstop').click();
    await app.tab('history');
    await expect(page.locator('.hs').first()).toContainText('Leg Press (for Hack Squat (Heavy)) — 150×–');
  });

  test('a backup keeps swaps', async ({ app, page }) => {
    await app.open();
    await app.go(4, 'Lower');
    await pick(app.card('Hack Squat (Heavy)'), 'Leg Press');
    await app.field(app.card('Hack Squat (Heavy)'), 'sets', 0, 'l').fill('150');
    await app.tab('history');
    const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#bexport').click()]);
    const data = JSON.parse(require('node:fs').readFileSync(await download.path(), 'utf8'));
    expect(data.entries.find(e => e.w === 4 && e.e === 'Hack Squat (Heavy)').sub).toBe('Leg Press');
  });
});
