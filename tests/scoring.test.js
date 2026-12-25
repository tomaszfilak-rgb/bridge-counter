'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const APP_PATH = path.join(__dirname, '..', 'app.js');
const SCORING_PATH = path.join(__dirname, '..', 'scoring.js');
const scoring = require(SCORING_PATH);

class FakeElement {
  constructor(id = '') {
    this.id = id;
    this.value = '';
    this.textContent = '';
    this.innerHTML = '';
    this.className = '';
    this.dataset = {};
    this.style = {};
    this.disabled = false;
    this.classList = { toggle() {}, add() {}, remove() {} };
  }
  addEventListener() {}
  appendChild() {}
  querySelectorAll() { return []; }
  close() {}
  setAttribute() {}
  click() {}
  remove() {}
  select() {}
  showModal() {}
}

function loadApp() {
  const elements = new Map();
  const store = new Map();
  const getEl = (id) => {
    if (!elements.has(id)) elements.set(id, new FakeElement(id));
    return elements.get(id);
  };
  const document = {
    body: new FakeElement('body'),
    getElementById: getEl,
    createElement: (tag) => new FakeElement(tag),
    querySelector: () => null,
    querySelectorAll: () => [],
    execCommand() {},
  };
  const localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };
  const sandbox = {
    document,
    localStorage,
    confirm: () => true,
    navigator: {},
    console,
  };
  vm.runInNewContext(fs.readFileSync(SCORING_PATH, 'utf8'), sandbox, { filename: SCORING_PATH });
  const source = fs.readFileSync(APP_PATH, 'utf8');
  const exports = `;globalThis.__app = {
    get state() { return state; },
    setState(s) { state = s; },
    defaultState,
    renderDuplicateTotals, renderMilton, recalcMilton,
    buildDuplicateExport, buildMiltonExport,
  };`;
  vm.runInNewContext(source + exports, sandbox, { filename: APP_PATH });
  return { app: sandbox.__app, elements };
}

const { app, elements } = loadApp();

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
function text(id) { return String(elements.get(id).textContent ?? ''); }
function reset(captain = true) {
  app.setState(app.defaultState());
  app.state.role = captain ? 'captain' : 't1';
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
});

test('Duplicate: każde kompletne rozdanie daje dokładnie jedno porównanie', () => {
  reset();
  app.state.duplicate.boardsCount = 3;
  const win = contract('3', 'NT', '', 'N', '=');
  const pass = contract('PASS', '', '', '', '');
  app.state.duplicate.boards[1] = { t1: win, t2: pass };
  app.state.duplicate.boards[2] = { t1: win, t2: pass };
  app.renderDuplicateTotals();
  const expected = [1, 2].reduce((sum, b) => sum + scoring.impFromDiff(scoring.contractToScore(win, b) - 0), 0);
  assert.equal(text('dup-imp-a'), String(expected));
  assert.equal(text('dup-imp-b'), '0');
  assert.equal(text('dup-played-count'), '2');
  assert.equal(Number(text('dup-vp-a')) + Number(text('dup-vp-b')), 20);
  assert.match(text('dup-diff-line'), /Kompletne: 2\/3/);
});

test('Duplicate: odwrócenie wyników stołów odwraca znak IMP', () => {
  reset();
  app.state.duplicate.boardsCount = 2;
  const win = contract('3', 'NT', '', 'N', '=');
  const pass = contract('PASS', '', '', '', '');
  app.state.duplicate.boards[1] = { t1: pass, t2: win };
  app.renderDuplicateTotals();
  const one = scoring.impFromDiff(0 - scoring.contractToScore(win, 1));
  assert.equal(text('dup-imp-a'), '0');
  assert.equal(text('dup-imp-b'), String(-one));
});

test('Duplicate: rozdania niekompletne nie wpływają na sumy i eksport', () => {
  reset();
  app.state.duplicate.boardsCount = 3;
  const win = contract('3', 'NT', '', 'N', '=');
  const pass = contract('PASS', '', '', '', '');
  app.state.duplicate.boards[1] = { t1: win, t2: pass };
  app.state.duplicate.boards[2] = { t1: win, t2: app.emptyContract ? app.emptyContract() : contract('', '', '', '', '') };
  app.renderDuplicateTotals();
  const impA = Number(text('dup-imp-a'));
  const impB = Number(text('dup-imp-b'));
  const exp = app.buildDuplicateExport();
  assert.match(exp.text, new RegExp(`Wynik: .* \\(${impA} IMP\\) \\| .* \\(${impB} IMP\\)`));
  assert.match(exp.text, /Rozegrano: 1\/3/);
  assert.match(exp.csv, new RegExp(`IMP ${impA}-${impB}`));
});

test('Milton: tabela oczekiwanego zapisu', () => {
  assert.equal(scoring.miltonExpected(19, false), 0);
  assert.equal(scoring.miltonExpected(20, false), 0);
  assert.equal(scoring.miltonExpected(24, false), 200);
  assert.equal(scoring.miltonExpected(24, true), 290);
  assert.equal(scoring.miltonExpected(30, false), 490);
  assert.equal(scoring.miltonExpected(30, true), 690);
  assert.equal(scoring.miltonExpected(37, false), 1400);
  assert.equal(scoring.miltonExpected(40, true), 2100);
});

test('Milton: rozdania niekompletne nie wpływają na sumy', () => {
  reset(false);
  app.state.milton.boardsCount = 2;
  app.state.milton.boards[1] = { hcp: 24, ...contract('', '', '', '', '') };
  app.state.milton.boards[2] = { hcp: '', ...contract('3', 'NT', '', 'N', '=') };
  app.renderMilton();
  assert.equal(text('milton-imp-ns'), '0');
  assert.equal(text('milton-imp-ew'), '0');
  assert.equal(text('milton-played-count'), '0');
  assert.equal(text('milton-diff-line'), 'Saldo: 0 IMP');
  app.state.milton.boards[1] = { hcp: 24, ...contract('3', 'NT', '', 'N', '=') };
  app.recalcMilton();
  assert.equal(text('milton-played-count'), '1');
  assert.equal(text('milton-imp-ns'), '5');
  assert.equal(text('milton-imp-ew'), '-5');
});

function findMiltonCase(targetImp) {
  const candidates = [
    contract('3', 'NT', '', 'N', '='),
    contract('3', 'NT', '', 'N', '+1'),
    contract('2', 'NT', '', 'N', '='),
    contract('4', 'H', '', 'N', '='),
    contract('1', 'NT', 'X', 'N', '-1'),
    contract('3', 'NT', '', 'N', '-1'),
    contract('4', 'S', '', 'N', '='),
  ];
  for (let b = 1; b <= 16; b++) {
    const meta = scoring.getBoardMeta(b);
    const nsVul = meta.vulnerability === 'NS' || meta.vulnerability === 'both';
    for (let pc = 20; pc <= 40; pc++) {
      const expected = scoring.miltonExpected(pc, nsVul);
      for (const c of candidates) {
        const actual = scoring.contractToScore(c, b);
        if (actual !== null && scoring.impFromDiff(actual - expected) === targetImp) {
          return { board: b, hcp: pc, c, expected, actual };
        }
      }
    }
  }
  return null;
}

for (const target of [5, -5]) {
  test(`Milton: bilans to jeden podpisany IMP (${target > 0 ? 'NS +5 / EW -5' : 'NS -5 / EW +5'})`, () => {
    const found = findMiltonCase(target);
    assert.ok(found, 'nie znaleziono rozdania dającego zadany IMP');
    reset(false);
    app.state.milton.boardsCount = found.board;
    app.state.milton.boards[found.board] = { hcp: found.hcp, ...found.c };
    app.renderMilton();
    const impNS = target;
    const impEW = -target;
    assert.equal(text('milton-imp-ns'), String(impNS));
    assert.equal(text('milton-imp-ew'), String(impEW));
    assert.equal(text('milton-played-count'), '1');
    const saldo = `Saldo: ${target > 0 ? 'NS' : 'EW'} +5 IMP`;
    assert.equal(text('milton-diff-line'), saldo);
    app.recalcMilton();
    assert.equal(text('milton-diff-line'), saldo);
    const exp = app.buildMiltonExport();
    assert.match(exp.text, new RegExp(`Wynik: NS ${impNS} IMP \\| EW ${impEW} IMP`));
    assert.match(exp.csv, new RegExp(`IMP ${impNS}-${impEW}`));
  });
}

test('Milton: zgodność sum ekranowych z eksportem przy wielu rozdaniach', () => {
  const positive = findMiltonCase(5);
  const negative = findMiltonCase(-5);
  assert.ok(positive && negative);
  reset(false);
  app.state.milton.boardsCount = 3;
  app.state.milton.boards[1] = { hcp: positive.hcp, ...positive.c };
  app.state.milton.boards[2] = { hcp: negative.hcp, ...negative.c };
  app.state.milton.boards[3] = { hcp: 24, ...contract('3', 'NT', '', 'N', '') };
  app.renderMilton();
  const impNS = Number(text('milton-imp-ns'));
  const impEW = Number(text('milton-imp-ew'));
  assert.equal(text('milton-played-count'), '2');
  assert.equal(impEW, -impNS);
  const exp = app.buildMiltonExport();
  assert.match(exp.text, new RegExp(`Wynik: NS ${impNS} IMP \\| EW ${impEW} IMP`));
  assert.match(exp.text, /Rozegrano: 2\/3/);
  assert.match(exp.csv, new RegExp(`IMP ${impNS}-${impEW}`));
  const saldoLine = text('milton-diff-line');
  if (impNS === 0) assert.equal(saldoLine, 'Saldo: 0 IMP');
  else assert.equal(saldoLine, `Saldo: ${impNS > 0 ? 'NS' : 'EW'} +${Math.abs(impNS)} IMP`);
  app.recalcMilton();
  assert.equal(text('milton-diff-line'), saldoLine);
});

console.log(`Testy scoringu: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
