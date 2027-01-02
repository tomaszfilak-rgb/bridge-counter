'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const tests = [];

function test(name, fn) {
  tests.push({ name, fn });
}

function createBrowserSim(initialStateObj) {
  const nodes = new Map();
  const groupButtons = new Map();
  const storage = new Map();
  let failStorageWrites = false;

  const groupValuesMap = {
    'entry-level-group': ['PASS', '1', '2', '3', '4', '5', '6', '7'],
    'entry-strain-group': ['C', 'D', 'H', 'S', 'NT'],
    'entry-dbl-group': ['', 'X', 'XX'],
    'entry-decl-group': ['N', 'E', 'S', 'W'],
  };

  function makeBtn(groupId, value) {
    const classes = new Set();
    return {
      tagName: 'BUTTON',
      dataset: { value },
      classList: {
        add: (c) => classes.add(c),
        remove: (c) => classes.delete(c),
        toggle: (c, force) => {
          if (force === undefined) { if (classes.has(c)) classes.delete(c); else classes.add(c); }
          else if (force) classes.add(c); else classes.delete(c);
        },
        contains: (c) => classes.has(c),
      },
      closest(sel) { return sel === '.choice' ? this : null; },
    };
  }

  for (const [groupId, values] of Object.entries(groupValuesMap)) {
    groupButtons.set(groupId, values.map(v => makeBtn(groupId, v)));
  }

  function getNode(id) {
    if (!nodes.has(id)) {
      const classes = new Set();
      nodes.set(id, {
        id,
        value: id === 'entry-result' ? '=' : '',
        textContent: '',
        hidden: id === 'entry-confirm-dialog' || id === 'entry-contract-details',
        open: false,
        disabled: false,
        className: '',
        style: {},
        innerHTML: '',
        _listeners: {},
        classList: {
          add(c) { classes.add(c); },
          remove(c) { classes.delete(c); },
          toggle(c, f) { if (f) classes.add(c); else classes.delete(c); },
          contains(c) { return classes.has(c); },
        },
        addEventListener(type, fn) { (this._listeners[type] ||= []).push(fn); },
        dispatch(type, ev = {}) {
          for (const fn of (this._listeners[type] || [])) fn({ preventDefault() {}, target: this, ...ev });
        },
        click() { this.dispatch('click', { target: this }); },
        querySelector(sel) {
          if (sel === '.choice.selected') {
            return (groupButtons.get(id) || []).find(b => b.classList.contains('selected')) || null;
          }
          if (sel === 'use') return { setAttribute() {} };
          return null;
        },
        querySelectorAll(sel) {
          if (sel === '.choice') {
            const buttons = groupButtons.get(id) || [];
            return buttons.map(b => ({ ...b, parentNode: this }));
          }
          return [];
        },
        showModal() { this.open = true; },
        close() { this.open = false; },
        setAttribute() {},
        appendChild(child) {
          if (!this._children) this._children = [];
          this._children.push(child);
        },
      });
    }
    return nodes.get(id);
  }

  const documentMock = {
    _listeners: {},
    addEventListener(type, fn) { (this._listeners[type] ||= []).push(fn); },
    getElementById(id) { return getNode(id); },
    createElement: (tag) => ({
      tagName: tag,
      className: '',
      dataset: {},
      innerHTML: '',
      style: {},
      _listeners: {},
      addEventListener(type, fn) { (this._listeners[type] ||= []).push(fn); },
      setAttribute() {},
      removeAttribute() {},
      appendChild(child) {
        if (!this._children) this._children = [];
        this._children.push(child);
      },
    }),
    body: { classList: { add() {}, remove() {}, toggle() {} } },
    documentElement: { lang: 'pl' },
    querySelectorAll(sel) {
      if (sel.includes('.level-group')) {
        return ['entry-level-group', 'entry-strain-group', 'entry-dbl-group', 'entry-decl-group'].map(getNode);
      }
      return [];
    },
    querySelector(sel) {
      const m = sel.match(/#(entry-[a-z-]+-group) \.choice\.selected/);
      if (m) return (groupButtons.get(m[1]) || []).find(b => b.classList.contains('selected')) || null;
      return null;
    },
  };

  const context = {
    console,
    setTimeout: () => 0,
    clearTimeout: () => {},
    localStorage: {
      getItem(k) { return storage.has(k) ? storage.get(k) : null; },
      setItem(k, v) {
        if (failStorageWrites) {
          const err = new Error('QuotaExceededError');
          err.name = 'QuotaExceededError';
          throw err;
        }
        storage.set(k, String(v));
      },
      removeItem(k) { storage.delete(k); },
    },
    location: { href: 'deals-entry.html' },
    window: { location: { href: '' } },
    navigator: {},
    document: documentMock,
  };
  context.globalThis = context;
  context.window.location = context.location;
  vm.createContext(context);

  if (initialStateObj) {
    storage.set('bridge-counter-v2', JSON.stringify(initialStateObj));
  }

  for (const file of ['js/qrcode.min.js', 'scoring.js', 'js/app.js', 'js/i18n.js', 'js/match-results.js', 'js/import-results-summary.js', 'js/match-summary.js', 'js/match-share.js', 'js/match-exchange.js', 'js/qr-render.js', 'js/deals-entry.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), context, { filename: file });
  }

  // Override showImportResultsSummary with a spy, keeping the real one for integration tests
  const realShowImportResultsSummary = context.showImportResultsSummary;
  context.showImportResultsSummary = function (p) { context.__summaryCalls.push(p); };
  context.__summaryCalls = [];

  function clickChoice(groupId, value) {
    const btn = (groupButtons.get(groupId) || []).find(b => b.dataset.value === value);
    assert(btn, `choice ${value} exists in ${groupId}`);
    getNode(groupId).dispatch('click', { target: btn });
  }

  const getState = () => vm.runInContext('state', context);
  return { context, getState, getNode, clickChoice, storage, setFailStorage: (v) => { failStorageWrites = v; }, summaryCalls: context.__summaryCalls, realShowImportResultsSummary };
}

function freshState() {
  return {
    version: 2,
    mode: 'duplicate',
    role: 't1',
    matchId: 'm-test',
    createdAt: '2026-01-01T10:00:00.000Z',
    ui: { lang: 'pl', currentBoard: 1, lastActiveMode: 'duplicate' },
    duplicate: {
      teamA: 'A', teamB: 'B', boardsCount: 4,
      boards: {},
    },
  };
}
// ============================================================
// State helpers for QR/import exchange tests
// ============================================================
function emptyContractLike() {
  return { level: '', strain: '', dbl: '', decl: '', result: '' };
}

function c(level, strain, dbl, decl, result) {
  return { level: level, strain: strain || '', dbl: dbl || '', decl: decl || '', result: result || '=' };
}

function mkState(opts) {
  opts = opts || {};
  const st = {
    version: 2,
    mode: 'duplicate',
    role: 't1',
    matchId: 'm-1',
    createdAt: '2026-01-01T10:00:00.000Z',
    ui: { lang: 'pl', currentBoard: 1, lastActiveMode: 'duplicate' },
    duplicate: {
      teamA: opts.teamA || 'A',
      teamB: opts.teamB || 'B',
      boardsCount: opts.boardsCount || 4,
      vpScale: 20,
      players: { t1: { N: '', S: '', E: '', W: '' }, t2: { N: '', S: '', E: '', W: '' } },
      boards: opts.boards || {}
    }
  };
  if (opts.role) { st.role = opts.role; }
  if (opts.matchId !== undefined) { st.matchId = opts.matchId; }
  return st;
}

test('T1: Results QR exports only complete contracts for active role', () => {
  const st = mkState({
    boards: {
      1: { t1: { level: '3', strain: '', dbl: '', decl: '', result: '' }, t2: emptyContractLike() },
      2: { t1: c('4', 'H', '', 'N'), t2: emptyContractLike() }
    }
  });
  const sim = createBrowserSim(st);
  sim.context.initDealsEntry();
  sim.context.renderDealsEntryQr('results');
  const exported = JSON.parse(sim.getNode('de-qr-text').value);
  assert.equal(exported.kind, 'results');
  assert.equal(exported.tableId, 't1');
  assert.equal(exported.matchId, 'm-1');
  assert.deepEqual(exported.results.map(function (r) { return r.board; }), [2]);
  for (const r of exported.results) {
    assert.ok(sim.context.MatchResults.isCompleteContract(r.contract));
  }
  assert.ok(sim.getNode('de-qr-visual').innerHTML.indexOf('<svg') !== -1);
  assert.equal(sim.getNode('de-qr-text').hidden, false);
  assert.equal(sim.getNode('de-import-status').textContent, '');
});

test('T2: Results QR on empty match state (no saved complete boards for role)', () => {
  const st = mkState({
    boards: {
      1: { t1: { level: '3', strain: '', dbl: '', decl: '', result: '' }, t2: emptyContractLike() }
    }
  });
  const sim = createBrowserSim(st);
  sim.context.initDealsEntry();
  sim.context.renderDealsEntryQr('results');
  assert.equal(sim.getNode('de-import-status').textContent, sim.context.t('match.noSavedDeals'));
  assert.equal(sim.getNode('de-qr-text').hidden, true);
});

test('T3: Results QR with t2 role when only t1 has saved deals', () => {
  const st = mkState({
    role: 't2',
    boards: {
      1: { t1: c('4', 'H', '', 'N'), t2: emptyContractLike() }
    }
  });
  const sim = createBrowserSim(st);
  sim.context.initDealsEntry();
  sim.context.renderDealsEntryQr('results');
  assert.equal(sim.getNode('de-import-status').textContent, sim.context.t('match.noSavedDeals'));
  assert.equal(sim.getNode('de-qr-text').hidden, true);
});

test('T4: Results QR when t2 has a complete PASS deal', () => {
  const st = mkState({
    role: 't2',
    boards: {
      1: { t1: emptyContractLike(), t2: { level: 'PASS', strain: '', dbl: '', decl: '', result: '=' } }
    }
  });
  const sim = createBrowserSim(st);
  sim.context.initDealsEntry();
  sim.context.renderDealsEntryQr('results');
  const exported = JSON.parse(sim.getNode('de-qr-text').value);
  assert.equal(exported.kind, 'results');
  assert.equal(exported.tableId, 't2');
  assert.equal(exported.results.length, 1);
  assert.equal(exported.results[0].board, 1);
  assert.equal(exported.results[0].contract.level, 'PASS');
});

test('T5: No active match - renderDealsEntryQr results shows noMatchFirst', () => {
  const st = mkState({});
  const sim = createBrowserSim(st);
  const state = sim.getState();
  state.matchId = null;
  sim.context.initDealsEntry();
  sim.context.renderDealsEntryQr('results');
  assert.equal(sim.getNode('de-import-status').textContent, sim.context.t('match.noMatchFirst'));
  assert.equal(sim.getNode('de-qr-text').hidden, true);
});
test('T6: Join QR - exports join payload with match details', () => {
  const st = mkState({ teamA: 'Pierniki', teamB: 'Gwiazdka', boardsCount: 8 });
  const sim = createBrowserSim(st);
  sim.context.initDealsEntry();
  sim.getNode('de-btn-join-qr').click();
  const exported = JSON.parse(sim.getNode('de-qr-text').value);
  assert.equal(exported.kind, 'join');
  assert.equal(exported.match.id, 'm-1');
  assert.equal(exported.match.teamA, 'Pierniki');
  assert.equal(exported.match.teamB, 'Gwiazdka');
  assert.equal(exported.match.boardsCount, 8);
  assert.equal(exported.match.vpScale, 20);
  assert.ok(sim.getNode('de-qr-visual').innerHTML.indexOf('<svg') !== -1);
  assert.equal(sim.getNode('de-qr-text').hidden, false);
});

test('T7: Import button clean form opens #scan-dialog immediately', () => {
  const st = mkState({});
  const sim = createBrowserSim(st);
  sim.context.initDealsEntry();
  sim.getNode('de-btn-import-qr').click();
  assert.equal(sim.getNode('scan-dialog').open, true);
});

test('T8: Import button dirty form opens #entry-confirm-dialog discard prompt', () => {
  const st = mkState({});
  const sim = createBrowserSim(st);
  sim.context.initDealsEntry();
  sim.clickChoice('entry-level-group', '5');
  sim.getNode('de-btn-import-qr').click();
  assert.equal(sim.getNode('entry-confirm-dialog').open, true);
  assert.equal(sim.getNode('scan-dialog').open, false);
});

test('T9: Import button dirty form: Cancel keeps form edits unsaved', () => {
  const st = mkState({});
  const sim = createBrowserSim(st);
  sim.context.initDealsEntry();
  sim.clickChoice('entry-level-group', '5');
  sim.getNode('de-btn-import-qr').click();
  sim.getNode('confirm-reject').click();
  assert.equal(sim.getNode('entry-confirm-dialog').open, false);
  assert.equal(sim.context.readFormToContract().level, '5');
  assert.equal(sim.getState().duplicate.boards[1]?.t1?.level, undefined);
});

test('T10: Import button dirty form: Confirm discards and opens scan', () => {
  const st = mkState({});
  const sim = createBrowserSim(st);
  sim.context.initDealsEntry();
  sim.clickChoice('entry-level-group', '5');
  sim.getNode('de-btn-import-qr').click();
  sim.getNode('confirm-accept').click();
  assert.equal(sim.getNode('entry-confirm-dialog').open, false);
  assert.equal(sim.getNode('scan-dialog').open, true);
  assert.equal(sim.getState().duplicate.boards[1]?.t1?.level, undefined);
});
test('T11: Share button fallback - shows fallback with team names and contract', () => {
  const st = mkState({
    teamA: 'Pierniki',
    teamB: 'Gwiazdka',
    boards: {
      1: { t1: c('4', 'H', '', 'N'), t2: emptyContractLike() }
    }
  });
  const sim = createBrowserSim(st);
  sim.context.initDealsEntry();
  sim.getNode('de-btn-share-whatsapp').click();
  assert.equal(sim.getNode('de-share-fallback').open, true);
  const text = sim.getNode('de-share-fallback-text').value;
  assert.ok(text.indexOf('Pierniki') !== -1);
  assert.ok(text.indexOf('Gwiazdka') !== -1);
  assert.ok(text.indexOf('4♥') !== -1);
});

test('T12: Share button fallback close - hides fallback', () => {
  const st = mkState({
    teamA: 'Pierniki',
    teamB: 'Gwiazdka',
    boards: {
      1: { t1: c('4', 'H', '', 'N'), t2: emptyContractLike() }
    }
  });
  const sim = createBrowserSim(st);
  sim.context.initDealsEntry();
  sim.getNode('de-btn-share-whatsapp').click();
  assert.equal(sim.getNode('de-share-fallback').open, true);
  sim.getNode('de-share-fallback-close').click();
  assert.equal(sim.getNode('de-share-fallback').open, false);
});

test('T13: applyResultsPayload - invalid payloads throw', () => {
  const sim = createBrowserSim(mkState({}));
  assert.throws(function () { sim.context.applyResultsPayload({ tableId: 't1', results: [] }); });
  assert.throws(function () { sim.context.applyResultsPayload({ matchId: 'm-1', results: 'not-array' }); });
  assert.throws(function () { sim.context.applyResultsPayload({}); });
});

test('T14: applyResultsPayload mismatched matchId returns false', () => {
  const sim = createBrowserSim(mkState({}));
  sim.context.window.confirm = function () { return false; };
  const payload = { matchId: 'other-match', tableId: 't1', results: [] };
  const result = sim.context.applyResultsPayload(payload);
  assert.equal(result, false);
  assert.equal(sim.getState().matchId, 'm-1');
});

test('T15: applyResultsPayload matching matchId calls showImportResultsSummary spy, returns true', () => {
  const sim = createBrowserSim(mkState({}));
  const payload = { matchId: 'm-1', tableId: 't1', results: [{ board: 1, contract: c('4', 'H', '', 'N') }] };
  const result = sim.context.applyResultsPayload(payload);
  assert.equal(result, true);
  assert.equal(sim.summaryCalls.length, 1);
  assert.equal(sim.summaryCalls[0].matchId, 'm-1');
  assert.equal(sim.summaryCalls[0].tableId, 't1');
  assert.ok(Array.isArray(sim.summaryCalls[0].results));
  assert.equal(sim.getState().duplicate.boards[1]?.t1?.level, undefined);
});

test('T16: Integration with js/import-results-summary.js', () => {
  const st = mkState({
    boards: {
      1: { t1: c('4', 'H', '', 'N'), t2: emptyContractLike() },
      2: { t1: c('3', 'NT', '', 'S'), t2: { level: '5', strain: '', dbl: '', decl: '', result: '' } },
      3: { t1: c('2', 'S', '', 'W'), t2: c('2', 'C', '', 'N') }
    }
  });
  const sim = createBrowserSim(st);
  sim.context.showImportResultsSummary = sim.realShowImportResultsSummary;
  sim.context.initDealsEntry();
  const payload = {
    matchId: 'm-1',
    tableId: 't2',
    results: [
      { board: 1, contract: c('3', 'NT', '', 'E') },
      { board: 2, contract: { level: '5', strain: '', dbl: '', decl: '', result: '' } },
      { board: 3, contract: c('2', 'S', '', 'W') }
    ]
  };
  const result = sim.context.applyResultsPayload(payload);
  assert.equal(result, true);
  assert.equal(sim.getNode('import-results-summary').open, true);
  assert.equal(sim.getNode('import-results-summary').hidden, false);
  sim.context.handleSavePackage();
  const state = sim.getState();
  assert.equal(state.duplicate.boards[1].t2.level, '3');
  assert.equal(state.duplicate.boards[2].t2.level, '5');
  assert.equal(state.duplicate.boards[3].t2.strain, 'S');
  assert.equal(sim.getNode('import-results-summary').open, false);
  assert.notEqual(sim.getNode('entry-save-feedback').textContent, '');
});

test('T17: deals-entry scan handler closes scan dialog immediately after opening summary', () => {
  const sim = createBrowserSim(mkState({}));
  const payload = { matchId: 'm-1', tableId: 't1', results: [] };
  sim.getNode('scan-dialog').open = true;
  const applied = sim.context.handleDealsEntryScan(payload);
  assert.equal(applied, true);
  assert.equal(sim.summaryCalls.length, 1);
  assert.equal(sim.getNode('scan-dialog').open, false);
});

test('T18: cancelled mismatched-match import keeps dialog open and returns false from shared handler', () => {
  const sim = createBrowserSim(mkState({}));
  sim.context.window.confirm = function () { return false; };
  sim.getNode('scan-dialog').open = true;
  const payload = { matchId: 'other-match', tableId: 't1', results: [] };
  const shared = sim.context.applyResultsPayload(payload);
  assert.equal(shared, false);
  const applied = sim.context.handleDealsEntryScan(payload);
  assert.equal(applied, true);
  assert.equal(sim.summaryCalls.length, 0);
  assert.equal(sim.getNode('scan-dialog').open, true);
});

// Run all tests
(function runAllTests() {
  let passed = 0;
  let failed = 0;
  for (const t of tests) {
    try {
      t.fn();
      passed++;
      console.log('✓ ' + t.name);
    } catch (e) {
      failed++;
      console.log('✗ ' + t.name);
      console.log('  ' + e.message);
    }
  }
  console.log(passed + ' passed, ' + failed + ' failed');
  process.exitCode = failed > 0 ? 1 : 0;
})();
