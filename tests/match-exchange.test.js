'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');

const {
  buildJoinPayload,
  buildResultsPayload,
  isValidJoinPayload,
  isValidResultsPayload,
} = require(path.join(__dirname, '..', 'js', 'match-exchange.js'));

function contract(level, strain, dbl, decl, result) {
  return { level, strain, dbl, decl, result };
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

test('Join payload keeps the existing JSON shape', () => {
  const payload = buildJoinPayload('m-1', {
    teamA: 'Team A',
    teamB: 'Team B',
    boardsCount: 8,
    vpScale: 20,
  });

  assert.deepEqual(payload, {
    kind: 'join',
    match: {
      id: 'm-1',
      teamA: 'Team A',
      teamB: 'Team B',
      boardsCount: 8,
      vpScale: 20,
    },
  });
});

test('Results payload selects the active role table and exports complete contracts only', () => {
  const payload = buildResultsPayload('m-1', {
    boardsCount: 3,
    boards: {
      1: {
        t1: contract('3', 'NT', '', 'N', '='),
        t2: contract('PASS', '', '', '', ''),
      },
      2: {
        t2: contract('2', 'S', '', 'N', '+1'),
      },
      3: {
        t2: contract('4', 'S', '', 'N', ''),
      },
    },
  }, 't2');

  assert.deepEqual(payload, {
    kind: 'results',
    matchId: 'm-1',
    tableId: 't2',
    results: [
      { board: 1, contract: contract('PASS', '', '', '', '') },
      { board: 2, contract: contract('2', 'S', '', 'N', '+1') },
    ],
  });
});

test('Roles other than t2 export table 1', () => {
  const duplicate = {
    boardsCount: 1,
    boards: {
      1: {
        t1: contract('1', 'NT', '', 'N', '='),
        t2: contract('PASS', '', '', '', ''),
      },
    },
  };

  assert.equal(buildResultsPayload('m-1', duplicate, 't1').tableId, 't1');
  assert.equal(buildResultsPayload('m-1', duplicate, undefined).tableId, 't1');
});

test('Results payload is null when the active table has no complete contracts', () => {
  const duplicate = {
    boardsCount: 2,
    boards: {
      1: { t1: contract('3', 'NT', '', 'N', '=') },
    },
  };

  assert.equal(buildResultsPayload('m-1', duplicate, 't2'), null);
});

test('Results envelope validation accepts the minimal payload and rejects missing parts', () => {
  assert.equal(isValidResultsPayload({ matchId: 'm-1', tableId: 't1', results: [] }), true);
  assert.equal(isValidResultsPayload(null), false);
  assert.equal(isValidResultsPayload({ matchId: 'm-1', tableId: 't1' }), false);
  assert.equal(isValidResultsPayload({ matchId: 'm-1', results: [] }), false);
});

test('Join envelope validation requires a match object with an id', () => {
  assert.equal(isValidJoinPayload({ kind: 'join', match: { id: 'm-1' } }), true);
  assert.equal(isValidJoinPayload(null), false);
  assert.equal(isValidJoinPayload({ kind: 'join' }), false);
  assert.equal(isValidJoinPayload({ kind: 'join', match: {} }), false);
});

if (failed) process.exitCode = 1;
console.log(`\nMatch exchange: ${passed} passed, ${failed} failed`);
