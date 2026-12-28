'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const scoring = require(path.join(__dirname, '..', 'scoring.js'));

const source = fs.readFileSync(path.join(__dirname, '..', 'js', 'milton.js'), 'utf8');

function createNode(id = '') {
  const classes = new Set();
  return {
    id,
    value: '',
    textContent: '',
    innerHTML: '',
    className: '',
    listeners: {},
    children: [],
    classList: {
      add(name) { classes.add(name); },
      remove(name) { classes.delete(name); },
      contains(name) { return classes.has(name); },
    },
    addEventListener(type, handler) { this.listeners[type] = handler; },
    appendChild(child) {
      this.children.push(child);
      for (const [, childId] of child.innerHTML.matchAll(/\sid="([^"]+)"/g)) {
        nodes.set(childId, createNode(childId));
      }
    },
    reset() {
      for (const fieldId of [
        'milton-register-hcp', 'milton-register-level', 'milton-register-strain',
        'milton-register-dbl', 'milton-register-decl', 'milton-register-result',
      ]) nodes.get(fieldId).value = '';
    },
    focus() {},
  };
}

const nodes = new Map();
function setup(initialState) {
  nodes.clear();
  for (const id of [
    'home-link', 'milton-ns-name', 'milton-ew-name', 'milton-tbody',
    'milton-total-count', 'milton-name-ns', 'milton-name-ew', 'milton-imp-ns',
    'milton-imp-ew', 'milton-played-count', 'milton-diff-line', 'milton-ref-body',
    'milton-register-form', 'milton-register-hcp', 'milton-register-level',
    'milton-register-strain', 'milton-register-dbl', 'milton-register-decl',
    'milton-register-result', 'milton-register-status',
  ]) nodes.set(id, createNode(id));

  const tbody = nodes.get('milton-tbody');
  Object.defineProperty(tbody, 'innerHTML', {
    get() { return ''; },
    set() {
      tbody.children = [];
      for (const id of nodes.keys()) {
        if (/^milton-(?:expected|actual|diff|nsimp|ewimp)-\d+$/.test(id)) nodes.delete(id);
      }
    },
  });

  let domReady;
  const document = {
    addEventListener(type, callback) { if (type === 'DOMContentLoaded') domReady = callback; },
    getElementById(id) { return nodes.get(id) || null; },
    createElement(tag) { return createNode(tag); },
  };
  let persisted = JSON.stringify(initialState);
  const context = {
    document,
    state: initialState,
    window: { location: {} },
    VUL_CLASSES: scoring.VUL_CLASSES,
    VUL_LABELS: scoring.VUL_LABELS,
    MILTON_TABLE: scoring.MILTON_TABLE,
    getBoardMeta: scoring.getBoardMeta,
    miltonExpected: scoring.miltonExpected,
    contractToScore: scoring.contractToScore,
    impFromDiff: scoring.impFromDiff,
    el(id) { return document.getElementById(id); },
    emptyContract() { return { level: '', strain: '', dbl: '', decl: '', result: '', updatedAt: null, deviceId: null }; },
    ensureMiltonBoardEntry(board) {
      if (!context.state.milton.boards[board]) context.state.milton.boards[board] = { hcp: '', ...context.emptyContract() };
      return context.state.milton.boards[board];
    },
    saveState() { persisted = JSON.stringify(context.state); },
    uid(prefix) { return `${prefix}-test`; },
    scoreClass: scoring.scoreClass || ((value) => value > 0 ? 'score-positive' : value < 0 ? 'score-negative' : value === 0 ? 'score-zero' : ''),
    esc(value) { return String(value ?? '').replace(/[&<>"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]); },
    fmtSigned: (value) => value === null || value === undefined ? '—' : `${value > 0 ? '+' : ''}${value}`,
    fmtScore: (value) => value === null || value === undefined ? '—' : value,
    clampInt: (value, min, max, fallback) => Math.max(min, Math.min(max, Math.round(Number(value) || fallback))),
    Date,
  };
  vm.createContext(context);
  vm.runInContext(source, context);
  domReady();
  return { context, persisted: () => persisted };
}

function emptyLegacyBoards(count) {
  const boards = {};
  for (let board = 1; board <= count; board++) {
    boards[board] = { hcp: '', level: '', strain: '', dbl: '', decl: '', result: '' };
  }
  return boards;
}

function submitDeal(context, { hcp = '24', level = '1', strain = 'NT', dbl = '', decl = 'N', result = '=' } = {}) {
  nodes.get('milton-register-hcp').value = hcp;
  nodes.get('milton-register-level').value = level;
  nodes.get('milton-register-strain').value = strain;
  nodes.get('milton-register-dbl').value = dbl;
  nodes.get('milton-register-decl').value = decl;
  nodes.get('milton-register-result').value = result;
  nodes.get('milton-register-form').listeners.submit({ preventDefault() {} });
}

const initialState = {
  deviceId: 'device-test',
  mode: 'milton',
  ui: {},
  milton: { nsName: 'NS', ewName: 'EW', boardsCount: 8, boards: emptyLegacyBoards(8) },
};

const app = setup(initialState);
const { context } = app;
let writesBeforeInvalid = JSON.stringify(context.state);
submitDeal(context, { hcp: '41' });
assert.equal(JSON.stringify(context.state), writesBeforeInvalid, 'invalid HCP must not persist a deal');

for (let board = 1; board <= 20; board++) submitDeal(context);
const registered = context.state.milton.boards;
let expectedTotalImp = 0;
for (let board = 1; board <= 20; board++) {
  assert.equal(registered[board].hcp, '24', `deal ${board} should be saved`);
  const result = context.miltonBoardCalc(board);
  const meta = scoring.getBoardMeta(board);
  const expected = scoring.miltonExpected(24, meta.vulnerability === 'NS' || meta.vulnerability === 'both');
  const actual = scoring.contractToScore(registered[board], board);
  assert.deepEqual(JSON.parse(JSON.stringify(result.meta)), meta, `deal ${board} metadata should cycle`);
  assert.equal(result.expected, expected, `deal ${board} expected score`);
  assert.equal(result.actual, actual, `deal ${board} actual score`);
  assert.equal(result.diff, actual - expected, `deal ${board} difference`);
  assert.equal(result.nsImp, scoring.impFromDiff(actual - expected), `deal ${board} IMP`);
  expectedTotalImp += result.nsImp;
}
assert.equal(nodes.get('milton-total-count').textContent, 20, 'registered total includes deal 20');
assert.equal(nodes.get('milton-played-count').textContent, 20, 'all registered deals are scored');
assert.equal(nodes.get('milton-tbody').children.length, 20, 'table renders all 20 deals');
assert.equal(nodes.get('milton-imp-ns').textContent, expectedTotalImp, 'total IMP updates on registration');
assert.equal(nodes.get('milton-imp-ew').textContent, -expectedTotalImp, 'EW total mirrors NS');
assert.equal(nodes.get('milton-register-hcp').value, '', 'form clears after registration');
assert.equal(nodes.get('milton-register-status').textContent, 'Deal 20 registered.', 'success feedback names the deal');

const restored = setup(JSON.parse(app.persisted()));
assert.equal(restored.context.state.milton.boards[20].hcp, '24', 'deal 20 survives reload');
assert.equal(nodes.get('milton-tbody').children.length, 20, 'reload renders all 20 saved deals');
submitDeal(restored.context);
assert.equal(restored.context.state.milton.boards[21].hcp, '24', 'registration continues after reload');
submitDeal(restored.context, { hcp: '20', level: 'PASS' });
assert.equal(restored.context.state.milton.boards[22].level, 'PASS', 'PASS can be registered');
assert.equal(restored.context.miltonBoardCalc(22).actual, 0, 'PASS actual score is zero');

console.log('Milton registration: 20 deals, metadata/scoring, validation, reload persistence, deal 21+ and PASS passed.');
