'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');

const { computeBoardResults } = require(path.join(__dirname, '..', 'js', 'match-results.js'));
const { buildMatchShareText } = require(path.join(__dirname, '..', 'js', 'match-share.js'));

function contract(level, strain, dbl, decl, result) {
  return { level, strain, dbl, decl, result };
}

function makeT(dict) {
  return (key) => dict[key] || key;
}

let passed = 0;
let failed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`PASS ${name}`);
  } catch (err) {
    failed++;
    console.error(`FAIL ${name}\n  ${err.message}`);
  }
}

test('English share text preserves table layout, contracts, IMPs, and summary', () => {
  const duplicate = {
    teamA: 'Team A',
    teamB: 'Team B',
    boardsCount: 2,
    createdAt: '2026-01-05T12:00:00',
    vpScale: 20,
    players: { t1: { N: 'Anna', S: '', E: '', W: '' }, t2: {} },
    boards: {
      1: {
        t1: contract('3', 'NT', '', 'N', '='),
        t2: contract('3', 'NT', '', 'N', '-1'),
      },
      2: {
        t1: contract('PASS', '', '', '', ''),
        t2: contract('PASS', '', '', '', ''),
      },
    },
  };
  const t = makeT({
    'common.teamA': 'Team A',
    'common.teamB': 'Team B',
    'common.boards': 'boards',
    'common.none': '—',
    'match.table1': 'Table 1',
    'match.table2': 'Table 2',
  });
  const text = buildMatchShareText({
    duplicate,
    rows: computeBoardResults(duplicate).rows,
    summary: { playedCount: 2, diff: 10, vpA: 15.2, vpB: 4.8 },
    lang: 'en',
    t,
  });

  assert.deepEqual(text.split('\n'), [
    '```',
    'ePierniczek — Team A vs Team B',
    'Data: Monday 05/01',
    'Game: Duplicate · 2 boards',
    '',
    'Players:',
    'Table 1 (Team A NS / Team B EW): N: Anna S: — E: — W: —',
    'Table 2 (Team A EW / Team B NS): N: — S: — E: — W: —',
    '',
    'Boards:',
    'Rozd     | Stol 1          | Stol 2           | IMP A   | Imp B  ',
    '-------- | --------------- | ---------------- | ------- | -------',
    '1 -/N    | 3NT N = (400)   | 3NT N -1 (-50)   | 10      | 0      ',
    '2 NS/E   | PAS             | PAS              | 0       | 0      ',
    'Summary: 2/2 boards completed; 10 IMP dla Team A; VP: 15.2 / 4.8',
    '```',
  ]);
});

test('Polish share text uses fallbacks and leaves IMP cells empty for missing boards', () => {
  const duplicate = {
    teamA: '',
    teamB: '',
    boardsCount: 1,
    createdAt: null,
    vpScale: 20,
    players: {},
    boards: {},
  };
  const t = makeT({
    'common.teamA': 'Drużyna A',
    'common.teamB': 'Drużyna B',
    'common.boards': 'rozdania',
    'common.none': '—',
    'match.table1': 'Stół 1',
    'match.table2': 'Stół 2',
  });
  const text = buildMatchShareText({
    duplicate,
    rows: computeBoardResults(duplicate).rows,
    summary: { playedCount: 0, diff: 0, vpA: 10, vpB: 10 },
    lang: 'pl',
    t,
  });

  assert.deepEqual(text.split('\n'), [
    '```',
    'ePierniczek — Drużyna A vs Drużyna B',
    'Data: —',
    'Gra: Duplicate · 1 rozdania',
    '',
    'Zawodnicy:',
    'Stół 1 (Drużyna A NS / Drużyna B EW): N: — S: — E: — W: —',
    'Stół 2 (Drużyna A EW / Drużyna B NS): N: — S: — E: — W: —',
    '',
    'Rozdania:',
    'Rozd    | Stol 1   | Stol 2   | IMP A   | Imp B  ',
    '------- | -------- | -------- | ------- | -------',
    '1 -/N   | —        | —        |         |        ',
    'Podsumowanie: 0/1 rozdań ukończonych; 0 IMP dla Drużyna A; VP: 10.0 / 10',
    '```',
  ]);
});

test('Board numbers above 16 cycle share metadata', () => {
  const duplicate = {
    teamA: 'A',
    teamB: 'B',
    boardsCount: 17,
    vpScale: 20,
    players: {},
    boards: {},
  };
  const text = buildMatchShareText({
    duplicate,
    rows: computeBoardResults(duplicate).rows,
    summary: { playedCount: 0, diff: 0, vpA: 10, vpB: 10 },
    lang: 'en',
    t: makeT({ 'common.boards': 'boards' }),
  });
  const rows = text.split('\n').filter(line => /^\d+ /.test(line));
  assert.equal(rows.length, 17);
  assert.match(rows[0], /^1 -\/N/);
  assert.match(rows[16], /^1 -\/N/);
});

if (failed) process.exitCode = 1;
console.log(`\nMatch share: ${passed} passed, ${failed} failed`);
