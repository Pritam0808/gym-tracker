// Settings: your name, the plan editor, plan CSV import/export, target RPE.
const fs = require('node:fs');
const { test, expect } = require('./fixtures');

const csv = rows => Buffer.from(rows.map(r => r.join(',')).join('\n'));
const HEAD = ['Block', 'Session', 'Exercise', 'Warm-ups', 'Working sets', 'Reps', 'Target RPE', 'Rest', 'Substitutes'];

test.beforeEach(async ({ app, page }) => {
  await app.open();
  await page.locator('#opensettings').click();
  await expect(page.locator('#v-settings')).toBeVisible();
});

const edit = async page => {
  await page.locator('#pedit').click();
  await expect(page.locator('#editor')).toBeVisible();
};
const exercise = (page, name) => page.locator(`#edlist .ed[data-e="${name}"]`);
const setField = async (page, name, field, value) => {
  const input = exercise(page, name).locator(`input[data-f="${field}"]`);
  await input.fill(value);
  await input.dispatchEvent('change');
};

test.describe('settings button', () => {
  test('the ⋯ button opens and closes settings', async ({ app, page }) => {
    await expect(page.locator('#opensettings')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('#opensettings').click();
    await expect(page.locator('#v-log')).toBeVisible();
    await expect(page.locator('#v-settings')).toBeHidden();
  });

  test('the tabs leave settings', async ({ app, page }) => {
    await app.tab('progress');
    await expect(page.locator('#v-settings')).toBeHidden();
  });

  test('describes the current plan', async ({ page }) => {
    await expect(page.locator('#pinfo')).toHaveText('Essentials 5x · 3 blocks · 12 weeks · 5 sessions a week (Upper, Lower, Push, Pull, Legs) · 81 exercises');
    await expect(page.locator('#preset')).toBeHidden();
  });
});

test.describe('your name', () => {
  test('is shown at the top and kept after a reload', async ({ app, page }) => {
    await expect(page.locator('#hello')).toBeHidden();
    await page.locator('#pname').fill('Pritam');
    await expect(page.locator('#hello')).toHaveText('Hi, Pritam');
    await page.reload();
    await expect(page.locator('#hello')).toHaveText('Hi, Pritam');
  });
});

test.describe('plan editor', () => {
  test('opens on the session you are logging', async ({ page }) => {
    await edit(page);
    await expect(page.locator('#edblocks button[aria-pressed="true"]')).toHaveText('Block 1');
    await expect(page.locator('#edsess button[aria-pressed="true"]')).toHaveText('Lower');
    await expect(page.locator('#edlist .ed')).toHaveCount(5);
    await expect(exercise(page, 'Hack Squat (Heavy)').locator('input[data-f="subs"]')).toHaveValue('Machine Squat | Leg Press');
  });

  test('a target RPE shows on the Log card', async ({ app, page }) => {
    await edit(page);
    await setField(page, 'Hack Squat (Heavy)', 'rpe', '8-9');
    await expect(page.locator('#pmsg')).toHaveText('Plan saved');
    await app.tab('log');
    await app.go(4, 'Lower');
    await expect(app.card('Hack Squat (Heavy)').locator('.meta').first()).toHaveText('1 working set × 4-6 reps @ RPE 8-9 · rest ~3 min · 2-3 warm-ups');
    await expect(app.card('Hack Squat (Back off)').locator('.meta').first()).not.toContainText('RPE');
  });

  test('changing sets, reps and rest updates the Log', async ({ app, page }) => {
    await edit(page);
    await setField(page, 'Seated Hamstring Curl', 'n', '3');
    await setField(page, 'Seated Hamstring Curl', 'r', '12-15');
    await setField(page, 'Seated Hamstring Curl', 'rest', '~1 min');
    await app.tab('log');
    await app.go(4, 'Lower');
    const card = app.card('Seated Hamstring Curl');
    await expect(card.locator('.meta').first()).toContainText('3 working sets × 12-15 reps');
    await expect(card.locator('[data-rows="sets"] .row')).toHaveCount(3); // no longer a dropset
    await expect(card.locator('[data-rest]')).toHaveText('Start rest · 1 min');
  });

  test('substitutes appear in the Doing picker', async ({ app, page }) => {
    await edit(page);
    await setField(page, 'Seated Hamstring Curl', 'subs', 'Lying Leg Curl | Nordic Ham Curl | Cable Leg Curl');
    await app.tab('log');
    await app.go(4, 'Lower');
    await expect(app.card('Seated Hamstring Curl').locator('[data-swap] option')).toHaveText(['Seated Hamstring Curl (planned)', 'Lying Leg Curl', 'Nordic Ham Curl', 'Cable Leg Curl', 'Other…']);
  });

  test('renaming an exercise keeps what was logged for it', async ({ app, page }) => {
    await page.locator('#edblocks').waitFor({ state: 'attached' });
    await edit(page);
    await page.locator('#edsess button[data-s="Upper"]').click();
    await setField(page, '2-Grip Lat Pulldown', 'e', 'Lat Pulldown (2-grip)');
    await expect(page.locator('#pmsg')).toHaveText('Renamed to Lat Pulldown (2-grip). Logged sets moved with it.');
    await app.tab('log');
    await app.go(3, 'Upper');
    const card = app.card('Lat Pulldown (2-grip)');
    await expect(app.field(card, 'sets', 0, 'l')).toHaveValue('43');
    await expect(card.locator('[data-last]')).toHaveText('Last time (Wk 2): 35×10 · 30×10');
    await page.reload();
    await app.go(3, 'Upper');
    await expect(app.card('Lat Pulldown (2-grip)')).toBeVisible();
  });

  test('two exercises cannot have the same name', async ({ page }) => {
    await edit(page);
    await setField(page, 'Hack Squat (Back off)', 'e', 'Hack Squat (Heavy)');
    await expect(page.locator('#pmsg')).toContainText('Not saved:');
    await expect(exercise(page, 'Hack Squat (Back off)')).toHaveCount(1);
  });

  test('add, move and delete exercises', async ({ app, page }) => {
    await edit(page);
    await page.locator('#edadd').click();
    await expect(page.locator('#edlist .ed')).toHaveCount(6);
    await expect(page.locator('#edlist .ed').last().locator('input[data-f="e"]')).toBeFocused();
    await setField(page, 'New exercise', 'e', 'Leg Curl');
    await exercise(page, 'Leg Curl').locator('[data-mv="-1"]').click();
    await expect(page.locator('#edlist .ed input[data-f="e"]').nth(4)).toHaveValue('Leg Curl');
    await expect(page.locator('#edlist .ed input[data-f="e"]').nth(5)).toHaveValue('A2: Hanging Leg Raise');
    await app.tab('log');
    await app.go(4, 'Lower');
    await expect(page.locator('.ex').nth(4).locator('[data-title]')).toHaveText('Leg Curl');
    await page.locator('#opensettings').click();
    await expect(page.locator('#editor'), 'editor stays open when you come back').toBeVisible();
    page.once('dialog', d => d.accept());
    await exercise(page, 'Leg Curl').locator('[data-del]').click();
    await expect(page.locator('#edlist .ed')).toHaveCount(5);
  });

  test('the progress bar follows the plan', async ({ app, page }) => {
    await expect(page.locator('#pbarl')).toHaveText('9 of 60 sessions logged');
    await edit(page);
    await page.locator('#edblocks button[data-b="3"]').click();
    // delete every Block 3 exercise; the block disappears with its last one
    for (const s of ['Upper', 'Lower', 'Push', 'Pull', 'Legs']) {
      await page.locator(`#edsess button[data-s="${s}"]`).click();
      while (await page.locator('#edblocks button[data-b="3"]').count() && await page.locator('#edlist .ed').count()) {
        page.once('dialog', d => d.accept());
        await page.locator('#edlist .ed').first().locator('[data-del]').click();
      }
    }
    await expect(page.locator('#pinfo')).toContainText('2 blocks · 8 weeks');
    await expect(page.locator('#pbarl')).toHaveText('9 of 40 sessions logged');
  });

  test('the plan name can be changed', async ({ page }) => {
    await edit(page);
    await page.locator('#edname').fill('Pritam PPL');
    await page.locator('#edname').dispatchEvent('change');
    await expect(page.locator('#ptitle')).toHaveText('Pritam PPL');
  });

  test('edits survive a reload and can be undone', async ({ app, page }) => {
    await edit(page);
    await setField(page, 'Hack Squat (Heavy)', 'rpe', '9');
    await page.reload();
    await page.locator('#opensettings').click();
    await expect(page.locator('#pinfo')).toContainText('your own version');
    page.once('dialog', d => d.accept());
    await page.locator('#preset').click();
    await expect(page.locator('#pmsg')).toHaveText('Using the original plan');
    await app.tab('log');
    await app.go(4, 'Lower');
    await expect(app.card('Hack Squat (Heavy)').locator('.meta').first()).not.toContainText('RPE');
  });
});

test.describe('plan files', () => {
  test('export gives a CSV with every exercise', async ({ page }) => {
    const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#pexport').click()]);
    expect(download.suggestedFilename()).toBe('essentials-5x-plan.csv');
    const text = fs.readFileSync(await download.path(), 'utf8').replace(/^﻿/, '');
    const lines = text.split('\r\n');
    expect(lines[0]).toBe(HEAD.join(','));
    expect(lines).toHaveLength(82);
    expect(lines[1]).toBe('1,Upper,Flat DB Press (Heavy),2-3,1,4-6,,~3 min,"Machine Chest Press | Weighted Dip"');
  });

  test('an exported plan imports back unchanged', async ({ page }) => {
    const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#pexport').click()]);
    page.once('dialog', d => d.accept());
    await page.locator('#pimport').setInputFiles({ name: 'essentials-5x-plan.csv', mimeType: 'text/csv', buffer: fs.readFileSync(await download.path()) });
    await expect(page.locator('#pmsg')).toHaveText('Imported 81 exercises from essentials-5x-plan.csv');
    await expect(page.locator('#pinfo')).toHaveText('essentials 5x · 3 blocks · 12 weeks · 5 sessions a week (Upper, Lower, Push, Pull, Legs) · 81 exercises · your own version');
  });

  test('imports your own plan and the whole app follows it', async ({ app, page }) => {
    page.once('dialog', d => { expect(d.message()).toContain('3 exercises, 2 blocks (8 weeks), sessions: Push, Pull'); d.accept(); });
    await page.locator('#pimport').setInputFiles({ name: 'my-ppl.csv', mimeType: 'text/csv', buffer: csv([
      HEAD,
      ['1', 'Push', 'Bench Press', '2', '3', '5-8', '8', '~3 min', 'DB Press | Machine Press'],
      ['1', 'Pull', 'Barbell Row', '1', '3', '8-10', '8-9', '~2 min', ''],
      ['2', 'Push', '"Incline Press, Smith"', '2', '3', '6-8', '9', '~3 min', ''],
    ]) });
    await expect(page.locator('#pmsg')).toHaveText('Imported 3 exercises from my-ppl.csv');
    await expect(page.locator('#ptitle')).toHaveText('my ppl');
    await expect(page.locator('#pbarl')).toHaveText(/of 16 sessions logged$/);
    await app.tab('log');
    await expect(page.locator('#weeks button')).toHaveCount(8);
    await expect(page.locator('#sessions button')).toHaveText(['Push', 'Pull']);
    await app.go(1, 'Push');
    await expect(page.locator('.ex .meta').first()).toHaveText('3 working sets × 5-8 reps @ RPE 8 · rest ~3 min · 2 warm-ups');
    await expect(page.locator('.ex [data-swap] option')).toHaveText(['Bench Press (planned)', 'DB Press', 'Machine Press', 'Other…']);
    await app.go(5, 'Push');
    await expect(page.locator('.ex [data-title]')).toHaveText(['Incline Press, Smith']);
    await app.tab('progress');
    await expect(page.locator('#blocks button')).toHaveCount(2);
  });

  test('reads Excel files saved with semicolons', async ({ page }) => {
    page.once('dialog', d => d.accept());
    await page.locator('#pimport').setInputFiles({ name: 'plan.csv', mimeType: 'text/csv', buffer: Buffer.from('﻿Block;Session;Exercise;Reps;Target RPE\r\n1;Full body;Squat;5;8\r\n1;Full body;Bench;5;8\r\n') });
    await expect(page.locator('#pmsg')).toHaveText('Imported 2 exercises from plan.csv');
    await expect(page.locator('#pinfo')).toContainText('1 block · 4 weeks · 1 sessions a week (Full body)');
  });

  for (const [why, rows, error] of [
    ['a missing Exercise column', [['Block', 'Session'], ['1', 'Push']], 'missing the "Exercise" column'],
    ['a block that is not a number', [HEAD, ['one', 'Push', 'Bench']], 'row 1: block must be a whole number from 1 to 6'],
    ['an empty exercise', [HEAD, ['1', 'Push', '']], 'row 1: exercise is empty'],
    ['a duplicate exercise', [HEAD, ['1', 'Push', 'Bench'], ['1', 'Push', 'Bench']], 'row 2: "Bench" is listed twice in Block 1 Push'],
    ['no rows', [HEAD], 'the file has no exercise rows'],
  ]) {
    test(`rejects a file with ${why} and keeps the current plan`, async ({ page }) => {
      await page.locator('#pimport').setInputFiles({ name: 'bad.csv', mimeType: 'text/csv', buffer: csv(rows) });
      await expect(page.locator('#pmsg')).toHaveText('Could not import: ' + error);
      await expect(page.locator('#pinfo')).toContainText('Essentials 5x · 3 blocks');
    });
  }

  test('cancelling an import keeps the current plan', async ({ page }) => {
    page.once('dialog', d => d.dismiss());
    await page.locator('#pimport').setInputFiles({ name: 'p.csv', mimeType: 'text/csv', buffer: csv([HEAD, ['1', 'Push', 'Bench']]) });
    await expect(page.locator('#pmsg')).toHaveText('Import cancelled');
    await expect(page.locator('#pinfo')).toContainText('81 exercises');
  });

  test('logged workouts are kept when the plan changes', async ({ app, page }) => {
    page.once('dialog', d => d.accept());
    await page.locator('#pimport').setInputFiles({ name: 'p.csv', mimeType: 'text/csv', buffer: csv([HEAD, ['1', 'Push', 'Bench']]) });
    await expect(page.locator('#pmsg')).toHaveText(/^Imported/);
    expect(await app.stored()).toHaveLength(47);
    await app.tab('history');
    await expect(page.locator('.hs')).toHaveCount(9);
  });
});
