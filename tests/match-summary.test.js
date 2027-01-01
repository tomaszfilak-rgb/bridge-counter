'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');

const { calculateMatchSummary } = require(path.join(__dirname, '..', 'js', 'match-summary.js'));

function contract(level, strain, dbl, decl, result) {
  return { level, strain, dbl, decl, result, updatedAt: null, deviceId: null };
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

test('Podsumowanie: mecz bez rozegranych rozdań', () => {
  const summary = calculateMatchSummary({
    boardsCount: 8,
    vpScale: 20,
    boards: {}
  });
  assert.deepEqual(
    { playedCount: summary.playedCount, impA: summary.impA, impB: summary.impB, diff: summary.diff, vpA: summary.vpA, vpB: summary.vpB },
    { playedCount: 0, impA: 0, impB: 0, diff: 0, vpA: 10, vpB: 10 }
  );
});

test('Podsumowanie: częściowo rozegrany mecz', () => {
  const summary = calculateMatchSummary({
    boardsCount: 8,
    vpScale: 20,
    boards: {
      1: {
        t1: contract('3', 'NT', '', 'N', '='),
        t2: contract('2', 'NT', '', 'N', '=')
      },
      2: {
        t1: contract('3', 'NT', '', 'N', ''),
        t2: contract('3', 'NT', '', 'E', '=')
      }
    }
  });
  const scoring = require(path.join(__dirname, '..', 'scoring.js'));
  const score1 = scoring.contractToScore(contract('3', 'NT', '', 'N', '='), 1);
  const score2 = scoring.contractToScore(contract('2', 'NT', '', 'N', '='), 1);
  const impA = scoring.impFromDiff(score1 - score2);
  assert.equal(summary.playedCount, 1);
  assert.equal(summary.impA, impA);
  assert.equal(summary.impB, 0);
  assert.equal(summary.diff, impA);
  assert.equal(summary.vpA, scoring.vpFromImpDiff(impA, 8, 20));
  assert.equal(summary.vpB, 20 - summary.vpA);
});

test('Podsumowanie: kompletny mecz', () => {
  const boards = {};
  for (let board = 1; board <= 8; board++) {
    boards[board] = {
      t1: contract('3', 'NT', '', 'N', '='),
      t2: contract('3', 'NT', '', 'N', '=')
    };
  }
  const summary = calculateMatchSummary({ boardsCount: 8, vpScale: 20, boards });
  assert.equal(summary.playedCount, 8);
  assert.equal(summary.impA, 0);
  assert.equal(summary.impB, 0);
  assert.equal(summary.diff, 0);
  assert.equal(summary.vpA, 10);
  assert.equal(summary.vpB, 10);
});

test('Podsumowanie: skala VP 30 i ujemna różnica zachowuje dotychczasowe zasady', () => {
  const summary = calculateMatchSummary({
    boardsCount: 8,
    vpScale: 30,
    boards: {
      1: {
        t1: contract('1', 'NT', '', 'N', '-1'),
        t2: contract('3', 'NT', '', 'E', '=')
      }
    }
  });
  const scoring = require(path.join(__dirname, '..', 'scoring.js'));
  assert.equal(summary.playedCount, 1);
  assert.equal(summary.diff, summary.impA - summary.impB);
  assert.equal(summary.vpA, scoring.vpFromImpDiff(summary.diff, 8, 30));
  assert.equal(summary.vpB, 30 - summary.vpA);
});

if (failed) process.exitCode = 1;
console.log(`\nPodsumowanie testu match-summary: ${passed} passed, ${failed} failed`);
