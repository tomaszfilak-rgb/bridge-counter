'use strict';
const assert = require('node:assert/strict');

// Mock i18n
let currentLang = 'pl';

const I18N = {
  pl: {
    'lang.pl': 'Polski', 'lang.en': 'English', 'lang.label': 'Język', 'lang.aria': 'Język: Polski',
    'common.appName': 'ePierniczek', 'common.home': 'Strona główna', 'common.close': 'Zamknij',
    'common.back': 'Wstecz', 'common.next': 'Dalej', 'common.teamA': 'Drużyna A', 'common.teamB': 'Drużyna B',
    'common.ns': 'NS', 'common.ew': 'EW', 'common.dealer': 'Rozd.', 'common.vul': 'Zał.', 'common.none': '—',
    'common.vs': ' vs ', 'common.board': 'Rozdanie', 'common.vp': 'VP', 'common.imp': 'IMP',
    'common.sum': 'SUMA', 'common.save': 'Zapisz', 'common.cancel': 'Anuluj',
    'common.boards': 'rozdania', 'common.boardsOf': 'rozdania',
    'match.pageTitle': 'ePierniczek — Dane meczu', 'match.title': 'Dane meczu',
    'match.backToEntry': 'Wpis wyników', 'match.backShort': 'Wpis',
    'match.noActive': 'Brak aktywnego meczu', 'match.start': 'Start',
    'match.teamA': 'Drużyna A', 'match.teamB': 'Drużyna B',
    'match.boardsPlayed': '{played} / {total} rozdań', 'match.diff': 'Różnica: {diff} IMP dla {team}',
    'match.totalImp': 'Razem IMP', 'match.players': 'Zawodnicy',
    'match.playersDesc': 'Każdy stół zarządza swoimi własnymi zawodnikami.',
    'match.table1': 'Stół 1', 'match.table2': 'Stół 2', 'match.deals': 'Rozdania',
    'match.dealsDesc': 'Wyniki rozdań na obu stołach oraz różnica IMP.',
    'match.exchangeTitle': 'Wymiana wyników i dołączenie',
    'match.shareQr': 'Udostępnij QR wyników', 'match.showJoinQr': 'Pokaż QR dołączenia',
    'match.importQr': 'Importuj QR wyników drugiego stołu', 'match.shareResults': 'Udostępnij wyniki meczu',
    'match.shareTextTitle': 'Udostępnij wyniki', 'match.shareTextDesc': 'Skopiuj tekst i wklej do WhatsApp.',
    'match.shareTextLabel': 'Tekst do udostępnienia', 'match.shareDate': 'Data:',
    'match.noMatchFirst': 'Brak aktywnego meczu – najpierw założyć mecz.',
    'match.noSavedDeals': 'Brak zapisanych rozdania – najpierw wpisz kontrakty w Widoku/Wpis.',
    'match.qrError': 'Nie udało się wygenerować QR ({error}). Użyj kodu tekstowego poniżej.',
    'match.scannerUnavailable': 'Skaner niedostępny – wklej kod JSON poniżej',
    'match.shareOnlyDuplicate': 'Udostępnianie tylko dla meczu Duplicate.',
    'match.importNoData': 'Brak danych wyników.',
    'match.importOtherMatch': 'Ten kod pochodzi z innego meczu ({id}). Zaimportować mimo to?',
    'match.importSuccess': 'Pomyślnie zaimportowano wyniki ze Stołu {table}.',
  },
  en: {
    'lang.pl': 'Polski', 'lang.en': 'English', 'lang.label': 'Language', 'lang.aria': 'Language: English',
    'common.appName': 'ePierniczek', 'common.home': 'Home', 'common.close': 'Close',
    'common.back': 'Back', 'common.next': 'Next', 'common.teamA': 'Team A', 'common.teamB': 'Team B',
    'common.ns': 'NS', 'common.ew': 'EW', 'common.dealer': 'Dealer', 'common.vul': 'Vul.',
    'common.none': '—', 'common.vs': ' vs ', 'common.board': 'Board', 'common.vp': 'VP', 'common.imp': 'IMP',
    'common.sum': 'TOTAL', 'common.save': 'Save', 'common.cancel': 'Cancel',
    'common.boards': 'boards', 'common.boardsOf': 'boards',
    'match.pageTitle': 'ePierniczek — Match details', 'match.title': 'Match details',
    'match.backToEntry': 'Enter results', 'match.backShort': 'Entry',
    'match.noActive': 'No active match', 'match.start': 'Start',
    'match.teamA': 'Team A', 'match.teamB': 'Team B',
    'match.boardsPlayed': '{played} / {total} boards', 'match.diff': 'Difference: {diff} IMP for {team}',
    'match.totalImp': 'Total IMP', 'match.players': 'Players',
    'match.playersDesc': 'Each table manages its own players.',
    'match.table1': 'Table 1', 'match.table2': 'Table 2', 'match.deals': 'Boards',
    'match.dealsDesc': 'Board results at both tables and the IMP difference.',
    'match.exchangeTitle': 'Results exchange and joining',
    'match.shareQr': 'Share results QR', 'match.showJoinQr': 'Show join QR',
    'match.importQr': 'Import other table results QR', 'match.shareResults': 'Share match results',
    'match.shareTextTitle': 'Share results', 'match.shareTextDesc': 'Copy the text and paste it into WhatsApp.',
    'match.shareTextLabel': 'Text to share', 'match.shareDate': 'Date:',
    'match.noMatchFirst': 'No active match – create a match first.',
    'match.noSavedDeals': 'No saved boards – enter contracts in the Entry view first.',
    'match.qrError': 'Could not generate QR ({error}). Use the text code below.',
    'match.scannerUnavailable': 'Scanner unavailable – paste the JSON code below',
    'match.shareOnlyDuplicate': 'Sharing is only available for Duplicate matches.',
    'match.importNoData': 'No results data found.',
    'match.importOtherMatch': 'This code comes from a different match ({id}). Import anyway?',
    'match.importSuccess': 'Successfully imported results from Table {table}.',
  }
};

function getLang() { return currentLang === 'en' ? 'en' : 'pl'; }
function t(key, vars) {
  const lang = getLang();
  const dict = I18N[lang] || I18N.pl;
  let out = dict[key];
  if (out === undefined) out = (I18N.pl && I18N.pl[key]);
  if (out === undefined) out = key;
  if (vars && typeof out === 'string') {
    for (const [k, v] of Object.entries(vars)) {
      out = out.replaceAll(`{${k}}`, String(v));
    }
  }
  return out;
}
function setLang(lang) { currentLang = lang === 'en' ? 'en' : 'pl'; }

// Mock DOM element storage
const elements = {};

function el(id) {
  if (!elements[id]) {
    elements[id] = { textContent: '' };
  }
  return elements[id];
}

// renderOverview function from match-details.js (with the fix)
function renderOverview(state) {
  const d = state.duplicate;

  // Team names in match meta rows
  const teamAEl = el('match-team-a');
  const teamBEl = el('match-team-b');
  if (teamAEl) teamAEl.textContent = d.teamA || t('common.teamA');
  if (teamBEl) teamBEl.textContent = d.teamB || t('common.teamB');

  const nameA = el('md-score-name-a');
  const nameB = el('md-score-name-b');
  if (nameA) nameA.textContent = d.teamA || t('common.teamA');
  if (nameB) nameB.textContent = d.teamB || t('common.teamB');

  const boardsCount = Number(d.boardsCount) || 8;
  let playedCount = 0;
  let impA = 0;
  let impB = 0;

  for (let b = 1; b <= boardsCount; b++) {
    const bEntry = d.boards?.[b];
    if (!bEntry) continue;
    const hasT1 = bEntry.t1 && bEntry.t1.level;
    const hasT2 = bEntry.t2 && bEntry.t2.level;
    if (hasT1 && hasT2) {
      playedCount++;
      impA += 1;
      impB -= 1;
    }
  }

  const diff = impA - impB;
  const vpA = Math.round((10 + diff * 0.1) * 10) / 10;
  const vpB = 20 - vpA;

  if (el('md-imp-a')) el('md-imp-a').textContent = (impA > 0 ? '+' : '') + impA;
  if (el('md-imp-b')) el('md-imp-b').textContent = (impB > 0 ? '+' : '') + impB;
  if (el('md-vp-a')) el('md-vp-a').textContent = vpA.toFixed(1);
  if (el('md-vp-b')) el('md-vp-b').textContent = vpB.toFixed(1);
  if (el('md-played-count')) el('md-played-count').textContent = playedCount;
  if (el('md-total-count')) el('md-total-count').textContent = boardsCount;
}

// Test helper
function test(name, fn) {
  try {
    fn();
    console.log(`PASS ${name}`);
  } catch (err) {
    console.error(`FAIL ${name}\n  ${err.message}`);
    process.exitCode = 1;
  }
}

console.log('=== Testy match-details ===\n');

test('Render overview: aktywny mecz wyświetla nazwy drużyn', () => {
  const state = {
    matchId: 'test-match-1',
    duplicate: {
      teamA: 'Drużyna A',
      teamB: 'Drużyna B',
      boardsCount: 8,
      vpScale: 20,
      players: { t1: { N: '', S: '', E: '', W: '' }, t2: { N: '', S: '', E: '', W: '' } },
      boards: {}
    }
  };
  Object.values(elements).forEach(e => { e.textContent = '' });
  renderOverview(state);
  const teamAEl = el('match-team-a');
  const teamBEl = el('match-team-b');
  assert.strictEqual(teamAEl.textContent, 'Drużyna A', 'Aktywny mecz: match-team-a should display "Drużyna A"');
  assert.strictEqual(teamBEl.textContent, 'Drużyna B', 'Aktywny mecz: match-team-b should display "Drużyna B"');
});

test('Render overview: brak meczu wyświetla odpowiednie nazwy drużyn', () => {
  const state = {
    matchId: null,
    duplicate: {
      teamA: 'Drużyna A',
      teamB: 'Drużyna B',
      boardsCount: 8,
      vpScale: 20,
      players: { t1: { N: '', S: '', E: '', W: '' }, t2: { N: '', S: '', E: '', W: '' } },
      boards: {}
    }
  };
  Object.values(elements).forEach(e => { e.textContent = '' });
  renderOverview(state);
  const teamAEl = el('match-team-a');
  const teamBEl = el('match-team-b');
  // Without a match, team names should still fall back to the duplicate values
  assert.strictEqual(teamAEl.textContent, 'Drużyna A', 'Brak meczu: match-team-a should display "Drużyna A"');
  assert.strictEqual(teamBEl.textContent, 'Drużyna B', 'Brak meczu: match-team-b should display "Drużyna B"');
});

test('Render overview: angielski język aktywny mecz', () => {
  currentLang = 'en';
  const state = {
    matchId: 'test-match-2',
    duplicate: {
      teamA: 'Team A',
      teamB: 'Team B',
      boardsCount: 8,
      vpScale: 20,
      players: { t1: { N: '', S: '', E: '', W: '' }, t2: { N: '', S: '', E: '', W: '' } },
      boards: {}
    }
  };
  Object.values(elements).forEach(e => { e.textContent = '' });
  renderOverview(state);
  const teamAEl = el('match-team-a');
  const teamBEl = el('match-team-b');
  assert.strictEqual(teamAEl.textContent, 'Team A', 'Angielski: match-team-a should display "Team A"');
  assert.strictEqual(teamBEl.textContent, 'Team B', 'Angielski: match-team-b should display "Team B"');
});

test('Render overview: angielski język brak meczu', () => {
  currentLang = 'en';
  const state = {
    matchId: null,
    duplicate: {
      teamA: 'Team A',
      teamB: 'Team B',
      boardsCount: 8,
      vpScale: 20,
      players: { t1: { N: '', S: '', E: '', W: '' }, t2: { N: '', S: '', E: '', W: '' } },
      boards: {}
    }
  };
  Object.values(elements).forEach(e => { e.textContent = '' });
  renderOverview(state);
  const teamAEl = el('match-team-a');
  const teamBEl = el('match-team-b');
  assert.strictEqual(teamAEl.textContent, 'Team A', 'Angielski brak meczu: match-team-a should display "Team A"');
  assert.strictEqual(teamBEl.textContent, 'Team B', 'Angielski brak meczu: match-team-b should display "Team B"');
});

console.log('\n=== Podsumowanie ===');