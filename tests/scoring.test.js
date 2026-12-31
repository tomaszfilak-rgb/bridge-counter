'use strict';
const path = require('node:path');
const assert = require('node:assert/strict');

const scoring = require(path.join(__dirname, '..', 'scoring.js'));

let passed = 0;
let failed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
  } catch (err) {
    failed++;
    console.error(`FAIL ${name}\n  ${err.message}`);
  }
}
function contract(level, strain, dbl, decl, result) {
  return { level, strain, dbl, decl, result, updatedAt: null, deviceId: null };
}

const WBF_IMP = [
  [0, 10, 0], [20, 40, 1], [50, 80, 2], [90, 120, 3], [130, 160, 4],
  [170, 210, 5], [220, 260, 6], [270, 310, 7], [320, 360, 8], [370, 420, 9],
  [430, 490, 10], [500, 590, 11], [600, 740, 12], [750, 890, 13], [900, 1090, 14],
  [1100, 1290, 15], [1300, 1490, 16], [1500, 1740, 17], [1750, 1990, 18],
  [2000, 2240, 19], [2250, 2490, 20], [2500, 2990, 21], [3000, 3490, 22],
  [3500, 3990, 23], [4000, 100000, 24],
];

for (const [lo, hi, imps] of WBF_IMP) {
  test(`IMP ${imps}: granice ${lo}-${hi} (oraz wartości sąsiednie)`, () => {
    if (lo > 0) {
      assert.equal(scoring.impFromDiff(lo - 10), imps - 1);
      assert.equal(scoring.impFromDiff(lo - 1), imps - 1);
    }
    assert.equal(scoring.impFromDiff(lo), imps);
    assert.equal(scoring.impFromDiff(hi), imps);
    if (imps < 24) {
      assert.equal(scoring.impFromDiff(hi + 1), imps);
      assert.equal(scoring.impFromDiff(hi + 10), imps + 1);
    }
  });
}

test('IMP: symetria znaku dla wszystkich progów WBF Law 78B', () => {
  for (const [lo, hi] of WBF_IMP) {
    for (const d of [lo - 10, lo - 1, lo, hi, hi + 1, hi + 10]) {
      if (d < 0) continue;
      assert.equal(scoring.impFromDiff(-d) + 0, -scoring.impFromDiff(d) + 0, `diff=${d}`);
    }
  }
  assert.equal(scoring.impFromDiff(0), 0);
  assert.equal(scoring.impFromDiff(100000), 24);
});

test('Meta rozdania: założenia i rozdający dla 1–16', () => {
  assert.deepEqual(scoring.getBoardMeta(1), { vulnerability: 'none', dealer: 'N' });
  assert.deepEqual(scoring.getBoardMeta(2), { vulnerability: 'NS', dealer: 'E' });
  assert.deepEqual(scoring.getBoardMeta(8), { vulnerability: 'none', dealer: 'W' });
  assert.deepEqual(scoring.getBoardMeta(16), { vulnerability: 'EW', dealer: 'W' });
  assert.deepEqual(scoring.getBoardMeta(17), scoring.getBoardMeta(1));
  assert.equal(scoring.isVulnerable('NS', 'N'), true);
  assert.equal(scoring.isVulnerable('NS', 'E'), false);
  assert.equal(scoring.isVulnerable('both', 'W'), true);
  assert.equal(scoring.isVulnerable('none', 'S'), false);
});

test('Kontrakt: 3NT= NS nieprzed partią = 400 (AC-6)', () => {
  assert.equal(scoring.scoreContract({ level: 3, strain: 'NT', doubled: '', declarer: 'N', vulnerable: 'none', tricksMade: 9 }), 400);
  assert.equal(scoring.contractToScore(contract('3', 'NT', '', 'N', '='), 8), 400);
});

test('Kontrakt: wpadka bez 1 po partii z kontrą X = -200 (AC-6)', () => {
  assert.equal(scoring.scoreContract({ level: 1, strain: 'NT', doubled: 'X', declarer: 'S', vulnerable: 'NS', tricksMade: 6 }), -200);
  assert.equal(scoring.contractToScore(contract('1', 'NT', 'X', 'S', '-1'), 2), -200);
});

test('Kontrakt: rozgrywający EW odwraca znak; PASS = 0; niekompletny = null', () => {
  assert.equal(scoring.scoreContract({ level: 3, strain: 'NT', doubled: '', declarer: 'E', vulnerable: 'none', tricksMade: 9 }), -400);
  assert.equal(scoring.contractToScore(contract('PASS', '', '', '', ''), 8), 0);
  assert.equal(scoring.contractToScore(contract('3', 'NT', '', 'N', ''), 8), null);
  assert.equal(scoring.contractToScore(contract('3', 'NT', '', 'N', '9'), 8), 400);
});

test('Kontrakt: brak wpisu rozdania (t1/t2) daje null zamiast TypeError', () => {
  assert.equal(scoring.contractToScore(undefined, 1), null);
  assert.equal(scoring.contractToScore(null, 1), null);
});

test('VP: remis daje połowę skali; skala 30 i granice tabeli', () => {
  assert.equal(scoring.vpFromImpDiff(0, 8, 20), 10);
  assert.equal(scoring.vpFromImpDiff(0, 8, 30), 15);
  assert.equal(scoring.vpFromImpDiff(0, 0, 20), 10);
  // 8 rozdań: próg 11 IMP daje 13:7 (skala 20), czyli 19.5:10.5 (skala 30)
  assert.equal(scoring.vpFromImpDiff(10, 8, 20), 13);
  assert.equal(scoring.vpFromImpDiff(-10, 8, 20), 7);
  assert.equal(scoring.vpFromImpDiff(100, 8, 20), 20);
  assert.equal(scoring.vpFromImpDiff(-100, 8, 20), 0);
  assert.equal(scoring.vpFromImpDiff(10, 8, 30), 19.5);
  assert.equal(scoring.vpFromImpDiff(1, 1, 20), 10);
  assert.equal(scoring.vpFromImpDiff(1, 16, 20), 10);
});

test('Milton: tabela oczekiwanego zapisu', () => {
  assert.equal(scoring.miltonExpected(20, false, false), 0);
  assert.equal(scoring.miltonExpected(24, false, false), 200);
  assert.equal(scoring.miltonExpected(24, true, false), 290);
  assert.equal(scoring.miltonExpected(30, false, false), 490);
  assert.equal(scoring.miltonExpected(30, true, false), 690);
  assert.equal(scoring.miltonExpected(37, false, false), 1400);
  assert.equal(scoring.miltonExpected(40, true, false), 2100);
});

test('Milton: PC < 20 daje ujemny oczekiwany zapisu (lustro EW, 40 - PC)', () => {
  assert.equal(scoring.miltonExpected(19, false, false), -50);
  assert.equal(scoring.miltonExpected(19, true, false), -50);
  assert.equal(scoring.miltonExpected(19, false, true), -50);
  assert.equal(scoring.miltonExpected(19, true, true), -50);

  // NS 15 (vulnerability reflected from EW)
  // NS 15, NSVul=F, EWVul=F. Mirror: EW 25, NSVul=F, EWVul=F. -> expected score EW(25, F) = 300. So NS = -300.
  assert.equal(scoring.miltonExpected(15, false, false), -300);
  // NS 15, NSVul=T, EWVul=F. Mirror: EW 25, NSVul=F, EWVul=T. -> expected score EW(25, T) = 440. So NS = -440.
  assert.equal(scoring.miltonExpected(15, true, false), -300);
  // NS 15, NSVul=F, EWVul=T. Mirror: EW 25, NSVul=T, EWVul=F. -> expected score EW(25, F) = 300. So NS = -440.
  assert.equal(scoring.miltonExpected(15, false, true), -440);
  // NS 15, NSVul=T, EWVul=T. Mirror: EW 25, NSVul=T, EWVul=T. -> expected score EW(25, T) = 440. So NS = -440.
  assert.equal(scoring.miltonExpected(15, true, true), -440);

  assert.equal(scoring.miltonExpected(10, false, false), -490);
  assert.equal(scoring.miltonExpected(10, true, false), -490);
  assert.equal(scoring.miltonExpected(10, false, true), -690);
  assert.equal(scoring.miltonExpected(10, true, true), -690);
  assert.equal(scoring.miltonExpected(0, false, false), -1400);
  assert.equal(scoring.miltonExpected(0, true, false), -1400);
  assert.equal(scoring.miltonExpected(0, false, true), -2100);
  assert.equal(scoring.miltonExpected(0, true, true), -2100);
});

console.log(`Testy scoringu: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
