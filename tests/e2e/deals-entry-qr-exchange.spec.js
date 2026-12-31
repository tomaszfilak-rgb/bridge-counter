/* Bridge Counter – E2E (real browser): Deals Entry QR Exchange */
'use strict';

const { test, expect } = require('@playwright/test');

const STORAGE_KEY = 'bridge-counter-v2';

function seedState(overrides = {}) {
  return {
    mode: 'duplicate',
    role: 't1',
    matchId: 'm-e2e-qr',
    createdAt: '2026-12-31T10:00:00.000Z',
    ui: { lang: 'pl', currentBoard: 1, lastActiveMode: 'duplicate' },
    duplicate: {
      teamA: 'Pierniki',
      teamB: 'Gwiazdka',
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

/** Helper: complete board 1 then stop (unsaved selection on board 2) */
async function completeBoard1AndUnsavedBoard2(page) {
  // Board 1: complete contract N
  await page.click('#entry-decl-group .choice[data-value="N"]');
  await page.click('#entry-save-next');
  await page.click('#confirm-accept');
  // Now on board 2 with unsaved selection (level 2, strain S, decl W - not saved)
  await page.click('#entry-level-group .choice[data-value="2"]');
  await page.click('#entry-strain-group .choice[data-value="S"]');
  await page.click('#entry-decl-group .choice[data-value="W"]');
  // Do NOT save next
}

/** Helper: complete board 1 fully with t2 contract */
async function completeBoard1WithT2(page) {
  // Board 1: complete contract N -> saves and advances
  await page.click('#entry-decl-group .choice[data-value="N"]');
  await page.click('#entry-save-next');
  await page.click('#confirm-accept');
  // Board 2: complete 4H N = and save
  await page.click('#entry-level-group .choice[data-value="4"]');
  await page.click('#entry-strain-group .choice[data-value="H"]');
  await page.click('#entry-decl-group .choice[data-value="N"]');
  await page.click('#entry-save-next');
  await page.click('#confirm-accept');
}

/** Helper: select unsaved level making form dirty */
async function selectUnsavedLevel(page) {
  // Navigate to a board where we can select unsaved level
  await page.click('#entry-next'); // go to board 3
  await page.click('#entry-level-group .choice[data-value="3"]');
  await page.click('#entry-strain-group .choice[data-value="NT"]');
  await page.click('#entry-decl-group .choice[data-value="E"]');
}

test('share results QR and join QR buttons render SVG and JSON from saved state only', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));

  await openDealsEntryWithSeed(page, seedState());

  // No saved boards, unsaved partial selection (5 level, H strain, N decl - not saved)
  await page.click('#entry-level-group .choice[data-value="5"]');
  await page.click('#entry-strain-group .choice[data-value="H"]');
  // Do NOT click declarer - keep unsaved

  // Share our QR: should show "Brak zapisanych" and QR text stays hidden
  await page.click('#de-btn-share-our-qr');
  await expect(page.locator('#de-import-status')).toContainText('Brak zapisanych');
  await expect(page.locator('#de-qr-text')).toBeHidden();

  // localStorage still has no saved level 5
  const saved = await readSaved(page);
  expect(saved.duplicate.boards['1']?.t1?.level || '').toBe('');

  // Save board 1 properly: complete contract with declarer N -> saves and advances to board 2
  await page.click('#entry-decl-group .choice[data-value="N"]');
  await page.click('#entry-save-next');
  await page.click('#confirm-accept');

  // Now on board 2 make UNSAVED selection (2 level, S strain, W decl) that must NOT appear in QR
  await page.click('#entry-level-group .choice[data-value="2"]');
  await page.click('#entry-strain-group .choice[data-value="S"]');
  await page.click('#entry-decl-group .choice[data-value="W"]');

  // Click join QR
  await page.click('#de-btn-join-qr');
  // QR visual SVG visible, QR text visible
  await expect(page.locator('#de-qr-visual svg')).toBeVisible();
  await expect(page.locator('#de-qr-text')).toBeVisible();
  const qrText = await page.inputValue('#de-qr-text');
  const payload = JSON.parse(qrText);
  expect(payload.kind).toBe('join');
  expect(payload.match.id).toBe('m-e2e-qr');
  expect(payload.match.teamA).toBe('Pierniki');

  // Click share our QR
  await page.click('#de-btn-share-our-qr');
  // QR visual SVG visible
  await expect(page.locator('#de-qr-visual svg')).toBeVisible();
  const shareQrText = await page.inputValue('#de-qr-text');
  const sharePayload = JSON.parse(shareQrText);
  expect(sharePayload.kind).toBe('results');
  expect(sharePayload.matchId).toBe('m-e2e-qr');
  expect(sharePayload.tableId).toBe('t1');
  // Results has length 1 with board 1 and contract 5HN, and NO board 2 unsaved selection
  expect(sharePayload.results).toHaveLength(1);
  expect(sharePayload.results[0].board).toBe(1);
  expect(sharePayload.results[0].contract.level).toBe('5');
  expect(sharePayload.results[0].contract.strain).toBe('H');
  expect(sharePayload.results[0].contract.decl).toBe('N');
  // Board 2 unsaved should NOT be in results
  const board2InResults = sharePayload.results.some(r => r.board === 2);
  expect(board2InResults).toBe(false);

  expect(pageErrors).toEqual([]);
});

test('share match results opens fallback dialog with summary text and closes cleanly, and uses Web Share API when available', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));

  // Seed with saved board 1 and t2 complete contracts so share text has meaningful data
  await openDealsEntryWithSeed(page, seedState({
    duplicate: {
      teamA: 'Pierniki',
      teamB: 'Gwiazdka',
      boardsCount: 4,
      vpScale: 20,
      boards: {
        1: {
          t1: { level: '4', strain: 'H', dbl: '', decl: 'N', result: '=', updatedAt: '2026-12-31T10:00:00.000Z' },
          t2: { level: '4', strain: 'H', dbl: '', decl: 'N', result: '-1', updatedAt: '2026-12-31T10:00:00.000Z' },
        },
      },
    },
  }));

  // Force delete navigator.share in headless Chrome
  await page.addInitScript(() => {
    try {
      Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
    } catch (e) {}
  });

  // Click share whatsapp -> fallback dialog visible
  await page.click('#de-btn-share-whatsapp');
  await expect(page.locator('#de-share-fallback')).toBeVisible();
  const fallbackText = await page.inputValue('#de-share-fallback-text');
  expect(fallbackText).toContain('Pierniki');
  expect(fallbackText).toContain('Gwiazdka');
  expect(fallbackText).toContain('4♥');

  // Close fallback
  await page.click('#de-share-fallback-close');
  await expect(page.locator('#de-share-fallback')).toBeHidden();
  await expect(page.locator('#de-share-fallback')).toHaveJSProperty('open', false);

  // Second test: stub navigator.share on the live page (addInitScript only applies to future navigations)
  await page.evaluate(() => {
    window.__shared = undefined;
    navigator.share = async (data) => {
      window.__shared = data;
    };
  });
  // Re-click share whatsapp
  await page.click('#de-btn-share-whatsapp');
  // Wait for window.__shared to be non-null
  await page.waitForFunction(() => window.__shared !== undefined, { timeout: 5000 });
  const sharedData = await page.evaluate(() => window.__shared);
  expect(sharedData).not.toBeNull();
  expect(sharedData.text).toContain('Pierniki');
  // #de-share-fallback should NOT be open (since share took over)
  await expect(page.locator('#de-share-fallback')).toHaveJSProperty('open', false);

  expect(pageErrors).toEqual([]);
});

test('import QR flow: scan dialog opens, preview cancel keeps state, save commits complete contracts only and closes all dialogs', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));

  // Seed: boardsCount: 4, role: t1, saved board 1 t1 4H N = and board 2 t2 already saved as 2C N =
  // so import conflict on t2 is tested
  await openDealsEntryWithSeed(page, seedState({
    duplicate: {
      teamA: 'Pierniki',
      teamB: 'Gwiazdka',
      boardsCount: 4,
      vpScale: 20,
      boards: {
        1: {
          t1: { level: '4', strain: 'H', dbl: '', decl: 'N', result: '=', updatedAt: '2026-12-31T10:00:00.000Z' },
          t2: { level: '2', strain: 'C', dbl: '', decl: 'N', result: '=', updatedAt: '2026-12-31T10:00:00.000Z' },
        },
      },
    },
  }));

  // Verify unsaved dirty form guard when clicking Import
  // Select unsaved 3 level making form dirty
  await page.click('#entry-level-group .choice[data-value="3"]');
  await page.click('#entry-strain-group .choice[data-value="NT"]');
  await page.click('#entry-decl-group .choice[data-value="E"]');

  // Click import QR -> discard confirmation appears
  await page.click('#de-btn-import-qr');
  await expect(page.locator('#entry-confirm-dialog')).toBeVisible();
  await expect(page.locator('#confirm-title')).toHaveText('Niezapisane zmiany');
  // #scan-dialog not open yet
  await expect(page.locator('#scan-dialog')).not.toBeVisible();

  // Cancel discard -> form still has level 3 selected, localStorage still no level 3 saved
  await page.click('#confirm-reject');
  await expect(page.locator('#entry-confirm-dialog')).not.toBeVisible();
  // Form still dirty with level 3 selected
  await expect(page.locator('#entry-level-group .choice.selected')).toHaveAttribute('data-value', '3');
  const saved = await readSaved(page);
  // Seeded board 1 t1 level is '4'; unsaved level 3 must not be saved
  expect(saved.duplicate.boards['1']?.t1?.level).toBe('4');

  // Click import QR again -> discard prompt -> click confirm-accept -> scan dialog opens
  await page.click('#de-btn-import-qr');
  await expect(page.locator('#entry-confirm-dialog')).toBeVisible();
  await page.click('#confirm-accept');
  await expect(page.locator('#scan-dialog')).toBeVisible();
  await expect(page.locator('#scan-apply')).toBeVisible();
  await expect(page.locator('#scan-close')).toBeVisible();
  // Form partial level 3 still NOT in localStorage
  const saved2 = await readSaved(page);
  expect(saved2.duplicate.boards['1']?.t1?.level).toBe('4');

  // Click scan close -> scan dialog hidden and open === false
  await page.click('#scan-close');
  await expect(page.locator('#scan-dialog')).toBeHidden();
  await expect(page.locator('#scan-dialog')).toHaveJSProperty('open', false);

  // Restore the saved contract selections (4H N =) so the form is clean
  await page.click('#entry-level-group .choice[data-value="4"]');
  await page.click('#entry-strain-group .choice[data-value="H"]');
  await page.click('#entry-decl-group .choice[data-value="N"]');

  // Reopen import via de-btn-import-qr (form is now clean so opens directly)
  await page.click('#de-btn-import-qr');
  await expect(page.locator('#scan-dialog')).toBeVisible();

  // Build results payload for import
  const payload = JSON.stringify({
    kind: 'results',
    matchId: 'm-e2e-qr',
    tableId: 't2',
    results: [
      { board: 1, contract: { level: '3', strain: 'NT', dbl: '', decl: 'E', result: '+1' } },
      { board: 2, contract: { level: '2', strain: 'C', dbl: '', decl: 'N', result: '+1' } },
      { board: 3, contract: { level: '5', strain: '' } },
    ],
  });

  await page.fill('#scan-input', payload);
  await page.click('#scan-apply');

  // Import results summary visible with new and conflict counts
  await expect(page.locator('#import-results-summary')).toBeVisible();
  await expect(page.locator('.status-tile[data-status="new"] .status-number')).toHaveText('2');
  await expect(page.locator('.status-tile[data-status="conflict"] .status-number')).toHaveText('1');

  // localStorage must be unchanged (preview must not write)
  const saved3 = await readSaved(page);
  expect(saved3.duplicate.boards['1']?.t1?.level).toBe('4');

  // Click cancel -> summary hidden and open === false; localStorage unchanged
  await page.click('#import-cancel');
  await expect(page.locator('#import-results-summary')).toBeHidden();
  await expect(page.locator('#import-results-summary')).toHaveJSProperty('open', false);
  // localStorage still unchanged
  const saved4 = await readSaved(page);
  expect(saved4.duplicate.boards['1']?.t1?.level).toBe('4');

  // Reopen import, fill same JSON, click scan-apply, then import-save-package
  await page.click('#de-btn-import-qr');
  await page.fill('#scan-input', payload);
  await page.click('#scan-apply');

  // After save, summary not visible, scan dialog closed
  await page.click('#import-save-package');
  await expect(page.locator('#import-results-summary')).not.toBeVisible();
  await expect(page.locator('#import-results-summary')).toHaveJSProperty('open', false);
  await expect(page.locator('#scan-dialog')).toHaveJSProperty('open', false);

  // Save feedback contains 'zaimportowano'
  await expect(page.locator('#entry-save-feedback')).toContainText('zaimportowano');

  // localStorage: board 1 has t2.level === '3', t2.strain === 'NT', t1.level preserved
  const saved5 = await readSaved(page);
  expect(saved5.duplicate.boards['1'].t1.level).toBe('4');
  expect(saved5.duplicate.boards['1'].t1.strain).toBe('H');
  expect(saved5.duplicate.boards['1'].t2.level).toBe('3');
  expect(saved5.duplicate.boards['1'].t2.strain).toBe('NT');

  // Board 2 t2.result === '+1' (conflict overwritten as warned in modal)
  expect(saved5.duplicate.boards['1'].t2.result).toBe('+1');

  // Board 3 has NO imported incomplete t2 level 5
  expect(saved5.duplicate.boards['3']?.t2?.level).toBeUndefined();
  expect(saved5.duplicate.boards['3']?.t2?.level).not.toBe('5');

  // Prove no invisible top-layer dialog backdrop blocks further clicks
  // Click de-btn-join-qr right after import completes -> succeeds and #de-qr-text becomes visible
  await page.click('#de-btn-join-qr');
  await expect(page.locator('#de-qr-text')).toBeVisible();
  const joinQrText = await page.inputValue('#de-qr-text');
  const joinPayload = JSON.parse(joinQrText);
  expect(joinPayload.kind).toBe('join');

  expect(pageErrors).toEqual([]);
});