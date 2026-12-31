/* Bridge Counter – E2E (real browser): Deals Entry all-or-nothing saving & discard confirmation */
'use strict';

const { test, expect } = require('@playwright/test');

const STORAGE_KEY = 'bridge-counter-v2';

function seedState(overrides = {}) {
  return {
    mode: 'duplicate',
    role: 't1',
    matchId: 'm-e2e-1',
    createdAt: '2026-12-31T10:00:00.000Z',
    ui: { lang: 'pl', currentBoard: 1, lastActiveMode: 'duplicate' },
    duplicate: {
      teamA: 'A',
      teamB: 'B',
      boardsCount: 4,
      vpScale: 20,
      boards: {},
    },
    ...overrides,
  };
}

async function openDealsEntryWithSeed(page, state) {
  await page.goto('/index.html');
  await page.evaluate(([key, st]) => {
    localStorage.clear();
    localStorage.setItem(key, JSON.stringify(st));
  }, [STORAGE_KEY, state]);
  await page.goto('/deals-entry.html');
  await expect(page.locator('#deals-entry')).toBeVisible();
}

async function readSaved(page) {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
}

test('partial selection never writes to state/localStorage, preview stays live, confirm saves atomically', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));

  await openDealsEntryWithSeed(page, seedState());

  // Select level 4 only
  await page.click('#entry-level-group .choice[data-value="4"]');
  await expect(page.locator('#entry-contract-details')).toBeVisible();
  await expect(page.locator('#entry-score')).toHaveText('—');
  let saved = await readSaved(page);
  expect(saved.duplicate.boards['1']?.t1?.level || '').toBe('');

  // Select strain H — still missing declarer
  await page.click('#entry-strain-group .choice[data-value="H"]');
  await page.click('#entry-save-next');
  await expect(page.locator('#entry-confirm-dialog')).not.toBeVisible();
  await expect(page.locator('#entry-save-feedback')).toContainText('Uzupełnij');
  saved = await readSaved(page);
  expect(saved.duplicate.boards['1']?.t1?.level || '').toBe('');

  // Complete contract with declarer N -> preview updates live, still NOT saved
  await page.click('#entry-decl-group .choice[data-value="N"]');
  await expect(page.locator('#entry-score')).not.toHaveText('—');
  saved = await readSaved(page);
  expect(saved.duplicate.boards['1']?.t1?.level || '').toBe('');

  // Open confirmation, reject once -> nothing saved, board stays 1, form preserved
  await page.click('#entry-save-next');
  await expect(page.locator('#entry-confirm-dialog')).toBeVisible();
  await expect(page.locator('#confirm-title')).toHaveText('Potwierdź zapis');
  await expect(page.locator('#confirm-contract-main')).toHaveText('4♥');
  await page.click('#confirm-reject');
  await expect(page.locator('#entry-confirm-dialog')).not.toBeVisible();
  await expect(page.locator('#entry-board-num')).toContainText('1');
  saved = await readSaved(page);
  expect(saved.duplicate.boards['1']?.t1?.level || '').toBe('');

  // Save again and accept -> commits, advances to board 2, survives reload
  await page.click('#entry-save-next');
  await page.click('#confirm-accept');
  await expect(page.locator('#entry-confirm-dialog')).not.toBeVisible();
  await expect(page.locator('#entry-board-num')).toContainText('2');
  await expect(page.locator('#entry-save-feedback')).toContainText('Zapisano rozdanie 1.');
  saved = await readSaved(page);
  expect(saved.duplicate.boards['1'].t1.level).toBe('4');
  expect(saved.duplicate.boards['1'].t1.strain).toBe('H');
  expect(saved.duplicate.boards['1'].t1.decl).toBe('N');
  expect(saved.duplicate.boards['1'].t1.result).toBe('=');

  await page.reload();
  await expect(page.locator('#entry-board-num')).toContainText('2');
  await page.click('#entry-prev');
  await expect(page.locator('#entry-card-title-text')).toHaveText('Rozdanie już zapisane');
  await expect(page.locator('#entry-level-group .choice.selected')).toHaveAttribute('data-value', '4');
  await expect(page.locator('#entry-strain-group .choice.selected')).toHaveAttribute('data-value', 'H');

  expect(pageErrors).toEqual([]);
});

test('PASS saves without other fields and clears hidden fields', async ({ page }) => {
  await openDealsEntryWithSeed(page, seedState());
  await page.click('#entry-level-group .choice[data-value="PASS"]');
  await expect(page.locator('#entry-contract-details')).toBeHidden();
  await page.click('#entry-save-next');
  await expect(page.locator('#entry-confirm-dialog')).toBeVisible();
  await expect(page.locator('#confirm-contract-main')).toHaveText('PASS');
  await page.click('#confirm-accept');

  const saved = await readSaved(page);
  expect(saved.duplicate.boards['1'].t1.level).toBe('PASS');
  expect(saved.duplicate.boards['1'].t1.strain).toBe('');
  expect(saved.duplicate.boards['1'].t1.decl).toBe('');
  await expect(page.locator('#entry-board-num')).toContainText('2');
});

test('unsaved edits prompt before Next, Home, Match Data; cancel keeps form, confirm discards, Escape resets dialog mode', async ({ page }) => {
  const st = seedState();
  st.duplicate.boards = {
    1: { t1: { level: '4', strain: 'H', dbl: '', decl: 'N', result: '=', updatedAt: '2026-12-31T10:00:00.000Z' } },
  };
  await openDealsEntryWithSeed(page, st);

  // Change strain H -> S (dirty form). Saved board 1 must stay 4H.
  await page.click('#entry-strain-group .choice[data-value="S"]');
  await expect(page.locator('#entry-strain-group .choice.selected')).toHaveAttribute('data-value', 'S');

  // Next prompts discard
  await page.click('#entry-next');
  await expect(page.locator('#entry-confirm-dialog')).toBeVisible();
  await expect(page.locator('#confirm-title')).toHaveText('Niezapisane zmiany');
  await expect(page.locator('#confirm-contract')).toBeHidden();
  await expect(page.locator('#entry-board-num')).toContainText('1');

  // Cancel keeps form edits and stays on board 1
  await page.click('#confirm-reject');
  await expect(page.locator('#entry-confirm-dialog')).not.toBeVisible();
  await expect(page.locator('#entry-strain-group .choice.selected')).toHaveAttribute('data-value', 'S');

  // Escape closes dialog natively and must reset internal discard mode
  await page.click('#home-link');
  await expect(page.locator('#entry-confirm-dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#entry-confirm-dialog')).not.toBeVisible();
  await expect(page).toHaveURL(/deals-entry\.html$/);

  // After Escape, explicit Save still opens SAVE dialog (not discard mode!)
  await page.click('#entry-save-next');
  await expect(page.locator('#entry-confirm-dialog')).toBeVisible();
  await expect(page.locator('#confirm-title')).toHaveText('Potwierdź zapis');
  await page.click('#confirm-close');
  await expect(page.locator('#entry-confirm-dialog')).not.toBeVisible();

  // Home with confirm discard -> goes to index.html, saved 4H untouched
  await page.click('#home-link');
  await expect(page.locator('#confirm-title')).toHaveText('Niezapisane zmiany');
  await page.click('#confirm-accept');
  await expect(page).toHaveURL(/index\.html$/);

  let saved = await readSaved(page);
  expect(saved.duplicate.boards['1'].t1.strain).toBe('H');
  expect(saved.duplicate.boards['1'].t1.level).toBe('4');

  // Match Data with dirty form -> confirm discard -> goes to match-details.html
  await page.goto('/deals-entry.html');
  await page.click('#entry-strain-group .choice[data-value="D"]');
  await page.click('#match-data-link');
  await expect(page.locator('#entry-confirm-dialog')).toBeVisible();
  await page.click('#confirm-accept');
  await expect(page).toHaveURL(/match-details\.html$/);

  saved = await readSaved(page);
  expect(saved.duplicate.boards['1'].t1.strain).toBe('H');
});

test('Match Data QR export and results table exclude incomplete legacy contracts and keep valid PASS', async ({ page }) => {
  const st = seedState();
  st.duplicate.boards = {
    1: { t1: { level: '2', strain: 'H', dbl: '', decl: 'S', result: '=' } },
    2: { t1: { level: '5', strain: '', dbl: '', decl: '', result: '=' } }, // legacy incomplete
    3: { t1: { level: 'PASS', strain: '', dbl: '', decl: '', result: '=' } },
  };
  await openDealsEntryWithSeed(page, st);
  await page.goto('/match-details.html');

  await page.click('#md-btn-share-our-qr');
  const raw = await page.locator('#md-qr-text').inputValue();
  expect(raw).toBeTruthy();
  const payload = JSON.parse(raw);
  expect(payload.kind).toBe('results');
  const boardsInQr = payload.results.map((r) => Number(r.board));
  expect(boardsInQr).toContain(1);
  expect(boardsInQr).toContain(3);
  expect(boardsInQr).not.toContain(2);
});
