/* Bridge Counter – E2E: symulacja 2 urządzeń (Stół 1 + Stół 2)
 *
 * Scenariusz (przez „wklej kod JSON", bez kamery):
 * 1. Stół 1 zakłada mecz (new-match.html, krok 1 -> krok 2) i dostaje kod join QR (#new-qr-text).
 * 2. Stół 2 wchodzi na index.html, klika „Dołącz do meczu" (#btn-join-match),
 *    wkleja kod join do #scan-input i klika „Dołącz" (#scan-apply).
 * 3. Na Stół 1 i/lub Stół 2 wpisują wyniki (seed localStorage), zadanym listami kontraktów.
 * 4. Stół 2 generuje kod wyników (tylko swoje tabele) i Stół 1 je importuje.
 * 5. Asercje: po imporcie każdy board ma oba wyniki tam, gdzie oba tabele miały wpis,
 *    oraz widok wyników (podsumowanie + tabela wyników).
 *
 * Scenariusze:
 * - tie: oba tabele ten sam kontrakt 3NT= (0 IMP, VP 10.0 / 10.0)
 * - table 1 wins: t1 = 4♠=, t2 = PASS (IMP +9 / -9, VP 18.0 / 2.0)
 * - table 2 wins: t1 = PASS, t2 = 4♠= (IMP -9 / +9, VP 2.0 / 18.0)
 * - partial sync: t1 ma 2 rozdań (board 1-2), t2 ma 4 rozdań (board 1-4)
 *   -> po imporcie rozegrane są tylko board 1-2 (2 boards), pozostałe t2-only nie liczą się.
 * - full sync: 16 boardów (mecz utworzony z 16 rozdań), oba tabele 16x kontrakt 3NT= (16 rozegranych).
 */

const { test, expect } = require('@playwright/test');

const STORAGE_KEY = 'bridge-counter-v2';

const TIE_CONTRACT = { level: '3', strain: 'NT', dbl: '', decl: 'N', result: '=' };
const WIN_CONTRACT = { level: '4', strain: 'S', dbl: '', decl: 'N', result: '=' };
const PASS_CONTRACT = { level: 'PASS' };

function emptyContract() {
  return { level: '', strain: '', dbl: '', decl: '', result: '', updatedAt: null, deviceId: null };
}

function cloneContract(c) {
  return {
    level: c && c.level ? c.level : '',
    strain: c && c.strain ? c.strain : '',
    dbl: c && c.dbl ? c.dbl : '',
    decl: c && c.decl ? c.decl : '',
    result: c && c.result ? c.result : '',
    updatedAt: c && c.updatedAt ? c.updatedAt : new Date().toISOString(),
    deviceId: c && c.deviceId !== undefined ? c.deviceId : null,
  };
}

// Nowoczesny kontekst (izolacja localStorage = symulacja 2 urządzeń)
async function newDeviceContext(browser) {
  return browser.newContext();
}

function dialogOpen(page) {
  return page.waitForFunction(() => {
    const d = document.getElementById('scan-dialog');
    return !!(d && d.open);
  });
}

// Wypełnia boards dla strony: t1Contracts[i] = kontrakt dla board i+1 itd.,
// analogicznie dla t2Contracts. Brakujące wpisy to puste.
async function seedBoardsOn(page, t1Contracts, t2Contracts) {
  const n = Math.max(t1Contracts.length, t2Contracts.length);
  const boards = {};
  for (let b = 1; b <= n; b++) {
    boards[String(b)] = {
      t1: t1Contracts[b - 1] ? cloneContract(t1Contracts[b - 1]) : emptyContract(),
      t2: t2Contracts[b - 1] ? cloneContract(t2Contracts[b - 1]) : emptyContract(),
    };
  }
  await page.evaluate(({ key, boards }) => {
    const s = JSON.parse(localStorage.getItem(key));
    s.duplicate.boards = boards;
    localStorage.setItem(key, JSON.stringify(s));
  }, { key: STORAGE_KEY, boards });
}

// Wykonuje pełny flow (join + wyniki + import) i zwraca stronę Stola 1
// (po wjechaniu na match-details.html).
async function runTwoDeviceMatch(browser, t1Contracts, t2Contracts, boardsCount = 8) {
  // ---------- Stół 1: zakładamy mecz ----------
  const ctxA = await newDeviceContext(browser);
  const pageA = await ctxA.newPage();

  await pageA.goto('/new-match.html');
  await pageA.fill('#new-boards', String(boardsCount));
  await pageA.click('#new-next'); // krok 1 -> 2, mecz zostaje utworzony

  const joinPayload = await pageA.inputValue('#new-qr-text');
  expect(joinPayload).toBeTruthy();

  const aMatchId = await pageA.evaluate((key) => JSON.parse(localStorage.getItem(key)).matchId, STORAGE_KEY);
  expect(aMatchId).toBeTruthy();

  // A: wpisy dla Stola 1
  await seedBoardsOn(pageA, t1Contracts, []);

  // ---------- Stół 2: dołącza się przez wklejony kod join ----------
  const ctxB = await newDeviceContext(browser);
  const pageB = await ctxB.newPage();

  await pageB.goto('/index.html');
  await pageB.click('#btn-join-match');
  await dialogOpen(pageB);

  await pageB.fill('#scan-input', joinPayload);
  await pageB.click('#scan-apply');

  // home.js: after join -> nawigacja do deals-entry.html
  await pageB.waitForURL('**/deals-entry.html');

  const bState = await pageB.evaluate((key) => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(bState.role).toBe('t2');
  expect(bState.matchId).toBe(aMatchId);

  // ---------- Stół 2: wpisy dla Stola 2 ----------
  await seedBoardsOn(pageB, [], t2Contracts);

  // ---------- Stół 2: generuje kod wyników ----------
  await pageB.goto('/match-details.html');
  await pageB.click('#md-btn-share-our-qr');
  const resultsPayload = await pageB.inputValue('#md-qr-text');
  expect(resultsPayload).toBeTruthy();

  const parsed = JSON.parse(resultsPayload);
  expect(parsed.kind).toBe('results');
  expect(parsed.tableId).toBe('t2');
  expect(parsed.results.length).toBe(t2Contracts.length);
  parsed.results.forEach((r, i) => expect(r.board).toBe(i + 1));

  // ---------- Stół 1: importuje wyniki z Stołu 2 ----------
  await pageA.goto('/match-details.html');
  await pageA.click('#md-btn-import-qr');
  await dialogOpen(pageA);

  await pageA.fill('#scan-input', resultsPayload);
  await pageA.click('#scan-apply');

  // Potwierdź zapis paczki w podsumowaniu importu
  await expect(pageA.locator('#import-results-summary')).toBeVisible();
  await pageA.click('#import-save-package');

  // Oczekaj na komunikat importu
  await pageA.waitForFunction(() => {
    const s = document.getElementById('entry-save-feedback');
    return !!(s && /zaimportowano/i.test(s.textContent));
  });

  // Weryfikacja zsynchronizowanych wpisów: po importie każdy board ma
  // t1 (jeśli t1Contracts miał wpis dla niego) oraz t2 (jeśli t2Contracts miał).
  const aState = await pageA.evaluate((key) => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  const n = Math.max(t1Contracts.length, t2Contracts.length);
  for (let b = 1; b <= n; b++) {
    const entry = aState.duplicate.boards[String(b)];
    expect(entry).toBeTruthy();
    // Pełne porównanie kontraktów tam, gdzie oba tabele miały wpis
    // (to są „rozdania rozgrane”); dla pozostałych tylko poziom istnienia.
    for (const side of ['t1', 't2']) {
      const c = side === 't1' ? t1Contracts[b - 1] : t2Contracts[b - 1];
      if (c) {
        const norm = cloneContract(c);
        expect(entry[side].level).toBe(norm.level);
        expect(entry[side].strain).toBe(norm.strain);
        expect(entry[side].dbl).toBe(norm.dbl);
        expect(entry[side].decl).toBe(norm.decl);
        expect(entry[side].result).toBe(norm.result);
      } else {
        expect(entry && entry[side] ? entry[side].level : '').toBe('');
      }
    }
  }

  return pageA;
}

async function assertOverview(pageA, expectedPlayed, expectedImpA, expectedImpB, expectedVpA, expectedVpB, expectedTotal) {
  // Podsumowanie meczu na Widoku wyników
  expect(await pageA.textContent('#md-played-count')).toBe(String(expectedPlayed));
  expect(await pageA.textContent('#md-total-count')).toBe(String(expectedTotal));
  expect(await pageA.textContent('#md-imp-a')).toBe(expectedImpA);
  expect(await pageA.textContent('#md-imp-b')).toBe(expectedImpB);
  expect(await pageA.textContent('#md-vp-a')).toBe(expectedVpA);
  expect(await pageA.textContent('#md-vp-b')).toBe(expectedVpB);

  // Szczegółowa tabela wyników: wiersz dla każdego wpisanego board oraz wiersz sumy IMP
  const tableText = await pageA.textContent('#md-board-status-table');
  expect(tableText).toContain('Razem IMP');
}

test('dołączenie do meczu ostrzega przed zastąpieniem istniejących danych', async ({ browser }) => {
  const ctxA = await newDeviceContext(browser);
  const pageA = await ctxA.newPage();
  await pageA.goto('/new-match.html');
  await pageA.fill('#new-team-a', 'New Team A');
  await pageA.fill('#new-team-b', 'New Team B');
  await pageA.fill('#new-boards', '4');
  await pageA.click('#new-next');
  const joinPayload = await pageA.inputValue('#new-qr-text');

  const existingState = {
    version: 2,
    mode: 'duplicate',
    deviceId: 'old-device',
    role: 't1',
    captainUnlocked: false,
    matchId: 'old-match-id',
    createdAt: '2026-01-01T00:00:00.000Z',
    ui: { dupSubtab: 'entry', currentBoard: 1, onboarded: true, matchDataVisible: false, lastEntryBoard: 1, lang: 'pl' },
    duplicate: {
      teamA: 'Old Team A',
      teamB: 'Old Team B',
      boardsCount: 8,
      vpScale: 20,
      players: {
        t1: { N: 'Old North', S: 'Old South', E: 'Old East', W: 'Old West' },
        t2: { N: 'Other North', S: 'Other South', E: 'Other East', W: 'Other West' },
      },
      boards: {
        '1': {
          t1: { level: '4', strain: 'S', dbl: '', decl: 'N', result: '=', updatedAt: '2026-01-01T00:00:00.000Z', deviceId: 'old-device' },
          t2: emptyContract(),
        },
      },
    },
  };
  const ctxB = await newDeviceContext(browser);
  await ctxB.addInitScript(({ key, state }) => {
    localStorage.setItem(key, JSON.stringify(state));
  }, { key: STORAGE_KEY, state: existingState });
  const pageB = await ctxB.newPage();
  await pageB.goto('/index.html');
  const originalState = await pageB.evaluate((key) => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);

  await pageB.click('#btn-join-match');
  const warning = pageB.locator('#new-game-warning');
  await expect(warning).toBeVisible();
  await expect(pageB.locator('#new-game-warning-message')).not.toBeEmpty();
  await pageB.click('#new-game-abort');
  await expect(warning).toBeHidden();
  expect(await pageB.evaluate((key) => JSON.parse(localStorage.getItem(key)), STORAGE_KEY)).toEqual(originalState);

  await pageB.click('#btn-join-match');
  await expect(warning).toBeVisible();
  await pageB.click('#new-game-proceed');
  await expect(warning).toBeHidden();
  await dialogOpen(pageB);
  expect(await pageB.evaluate((key) => JSON.parse(localStorage.getItem(key)), STORAGE_KEY)).toEqual(originalState);

  await pageB.fill('#scan-input', joinPayload);
  await pageB.click('#scan-apply');
  await expect.poll(() => pageB.evaluate((key) => JSON.parse(localStorage.getItem(key)).matchId, STORAGE_KEY)).not.toBe('old-match-id');
  const joinedState = await pageB.evaluate((key) => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(joinedState.matchId).not.toBe('old-match-id');
  expect(joinedState.duplicate.teamA).toBe('New Team A');
  expect(joinedState.duplicate.teamB).toBe('New Team B');
  expect(joinedState.duplicate.boardsCount).toBe(4);
  expect(joinedState.duplicate.players.t1).toEqual({ N: '', S: '', E: '', W: '' });
  expect(joinedState.duplicate.players.t2).toEqual({ N: '', S: '', E: '', W: '' });
  expect(joinedState.duplicate.boards).toEqual({});

  await ctxA.close();
  await ctxB.close();
});

test('tie: oba tabele 0 IMP, VP 10.0 / 10.0', async ({ browser }) => {
  const pageA = await runTwoDeviceMatch(browser, [TIE_CONTRACT], [TIE_CONTRACT]);
  await assertOverview(pageA, 1, '0', '0', '10.0', '10.0', 8);
});

test('table 1 wins: IMP +9 / -9, VP 15.0 / 5.0', async ({ browser }) => {
  const pageA = await runTwoDeviceMatch(browser, [WIN_CONTRACT], [PASS_CONTRACT]);
  await assertOverview(pageA, 1, '+9', '-9', '15.0', '5.0', 8);
});

test('table 2 wins: IMP -9 / +9, VP 5.0 / 15.0', async ({ browser }) => {
  const pageA = await runTwoDeviceMatch(browser, [PASS_CONTRACT], [WIN_CONTRACT]);
  await assertOverview(pageA, 1, '-9', '+9', '5.0', '15.0', 8);
});

test('partial sync: t1 ma 2, t2 ma 4 -> rozegrane tylko board 1-2 (2 boards)', async ({ browser }) => {
  const pageA = await runTwoDeviceMatch(browser, [TIE_CONTRACT, TIE_CONTRACT], [TIE_CONTRACT, TIE_CONTRACT, TIE_CONTRACT, TIE_CONTRACT]);
  await assertOverview(pageA, 2, '0', '0', '10.0', '10.0', 8);
});

test('full sync: 16 boards, oba tabele 16x kontrakt 3NT=', async ({ browser }) => {
  const ties16 = Array.from({ length: 16 }, () => TIE_CONTRACT);
  const pageA = await runTwoDeviceMatch(browser, ties16, ties16, 16);
  await assertOverview(pageA, 16, '0', '0', '10.0', '10.0', 16);
});
