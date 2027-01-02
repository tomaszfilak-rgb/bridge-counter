'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');

const { isCompleteContract, computeBoardResults } = require(path.join(__dirname, '..', 'js', 'match-results.js'));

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

test('Contract completeness accepts complete contracts and PASS', () => {
  assert.equal(isCompleteContract(contract('3', 'NT', '', 'N', '=')), true);
  assert.equal(isCompleteContract(contract('PASS', '', '', '', '')), true);
});

test('Contract completeness rejects incomplete or invalid contracts', () => {
  assert.equal(isCompleteContract(null), false);
  assert.equal(isCompleteContract(contract('3', 'NT', '', 'N', '')), false);
  assert.equal(isCompleteContract(contract('3', '', '', 'N', '=')), false);
  assert.equal(isCompleteContract(contract('8', 'NT', '', 'N', '=')), false);
});

test('Board results calculate scores, IMPs, and totals for complete pairs', () => {
  const result = computeBoardResults({
    boardsCount: 2,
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
  });

  assert.equal(result.rows.length, 2);
  assert.equal(result.rows[0].hasT1, true);
  assert.equal(result.rows[0].hasT2, true);
  assert.equal(result.rows[0].score1, 400);
  assert.equal(result.rows[0].score2, -50);
  assert.equal(result.rows[0].teamAImp, 10);
  assert.equal(result.rows[0].teamBImp, 0);
  assert.equal(result.rows[1].teamAImp, 0);
  assert.equal(result.rows[1].teamBImp, 0);
  assert.equal(result.totalTeamAImp, 10);
  assert.equal(result.totalTeamBImp, 0);
});

test('Board results leave IMPs empty for incomplete pairs', () => {
  const result = computeBoardResults({
    boardsCount: 2,
    boards: {
      1: {
        t1: contract('3', 'NT', '', 'N', '='),
        t2: contract('3', 'NT', '', 'N', ''),
      },
    },
  });

  assert.equal(result.rows[0].hasT1, true);
  assert.equal(result.rows[0].hasT2, false);
  assert.equal(result.rows[0].teamAImp, null);
  assert.equal(result.rows[0].teamBImp, null);
  assert.equal(result.rows[1].hasT1, false);
  assert.equal(result.totalTeamAImp, 0);
  assert.equal(result.totalTeamBImp, 0);
});

test('Board results use standard board metadata above 16', () => {
  const result = computeBoardResults({ boardsCount: 17, boards: {} });

  assert.equal(result.rows.length, 17);
  assert.equal(result.rows[0].meta.dealer, 'N');
  assert.equal(result.rows[16].board, 17);
  assert.deepEqual(result.rows[16].meta, result.rows[0].meta);
});

if (failed) process.exitCode = 1;
console.log(`\nMatch results: ${passed} passed, ${failed} failed`);
