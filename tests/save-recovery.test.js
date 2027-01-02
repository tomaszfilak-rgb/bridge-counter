/**
 * Tests for saveState(), backup integrity, recovery and call-site rollback.
 * Every test fails loudly on thrown exceptions or failed assertions.
 */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const readJs = (name) => fs.readFileSync(path.join(ROOT, 'js', name), 'utf8');

const STORAGE_KEY = 'bridge-counter-v2';
const STORAGE_KEY_BACKUP = 'bridge-counter-v2-backup';

class LocalStorageMock {
  constructor() {
    this.store = {};
    this.setError = null; // { error, key }
    this.setItemCalls = [];
  }
  clear() {
    this.store = {};
    this.setError = null;
    this.setItemCalls = [];
  }
  getItem(key) {
    return Object.prototype.hasOwnProperty.call(this.store, key) ? this.store[key] : null;
  }
  setItem(key, value) {
    this.setItemCalls.push(key);
    if (this.setError && (!this.setError.key || this.setError.key === key)) {
      const err = typeof this.setError.error === 'function' ? this.setError.error() : this.setError.error;
      throw err;
    }
    this.store[key] = String(value);
  }
  removeItem(key) { delete this.store[key]; }
}

function makeError(name, code) {
  const err = new Error(name);
  err.name = name;
  if (code !== undefined) err.code = code;
  return err;
}

function createNode(id = '') {
  const classes = new Set();
  const node = {
    id,
    value: '',
    textContent: '',
    innerHTML: '',
    hidden: false,
    disabled: false,
    open: false,
    dataset: {},
    style: {},
    listeners: {},
    resetCalled: false,
    classList: {
      add(c) { classes.add(c); },
      remove(c) { classes.delete(c); },
      toggle(c, force) { if (force) classes.add(c); else classes.delete(c); return classes.has(c); },
      contains(c) { return classes.has(c); }
    },
    addEventListener(type, fn) { this.listeners[type] = fn; },
    dispatch(type, event = {}) {
      const fn = this.listeners[type];
      if (fn) fn({ preventDefault() {}, target: node, ...event });
    },
    querySelectorAll() { return []; },
    querySelector() { return null; },
    setAttribute() {},
    getAttribute() { return null; },
    showModal() { this.open = true; },
    close() { this.open = false; },
    reset() { this.resetCalled = true; },
    focus() {}
  };
  return node;
}

function createHarness({ pageScript = null, main = null, backup = null, lang = 'pl', extra = {} } = {}) {
  const localStorage = new LocalStorageMock();
  if (main !== null) localStorage.store[STORAGE_KEY] = typeof main === 'string' ? main : JSON.stringify(main);
  if (backup !== null) localStorage.store[STORAGE_KEY_BACKUP] = typeof backup === 'string' ? backup : JSON.stringify(backup);

  const nodes = new Map();
  const getNode = (id) => {
    if (!nodes.has(id)) nodes.set(id, createNode(id));
    return nodes.get(id);
  };
  const domReady = [];
  const document = {
    documentElement: { lang },
    getElementById: getNode,
    querySelector: () => null,
    querySelectorAll: () => [],
    createElement: (tag) => createNode(tag),
    addEventListener(type, fn) { if (type === 'DOMContentLoaded') domReady.push(fn); },
    body: { classList: { add() {}, remove() {} } }
  };
  const window = { location: { href: '' } };
  const ctx = {
    localStorage,
    document,
    window,
    setTimeout: () => 0,
    clearTimeout: () => {},
    cancelAnimationFrame: () => {},
    requestAnimationFrame: () => 0,
    confirm: () => true,
    Date,
    console,
    ...extra
  };
  ctx.global = ctx;
  vm.createContext(ctx);
  const scripts = [fs.readFileSync(path.join(ROOT, 'scoring.js'), 'utf8'), readJs('i18n.js'), readJs('app.js'), readJs('match-results.js'), readJs('match-exchange.js')];
  if (pageScript === 'match-details.js' || pageScript === 'deals-entry.js') scripts.push(readJs('import-results-summary.js'), readJs('match-summary.js'), readJs('match-share.js'));
  if (pageScript) scripts.push(readJs('qr-render.js'));
  if (pageScript) scripts.push(readJs(pageScript));
  vm.runInContext(scripts.join('\n'), ctx);
  // Make scoring global available for deals-entry.js
  ctx.scoring = {
    contractToScore: ctx.contractToScore,
    impFromDiff: ctx.impFromDiff,
    impTable: ctx.IMP_TABLE,
    vpFromImpDiff: ctx.vpFromImpDiff,
    scoreContract: ctx.scoreContract,
    getBoardMeta: ctx.getBoardMeta,
    VUL_CYCLE: ctx.VUL_CYCLE,
    DEALER_CYCLE: ctx.DEALER_CYCLE,
    VUL_LABELS: ctx.VUL_LABELS,
    VUL_CLASSES: ctx.VUL_CLASSES,
  };
  return {
    ctx,
    localStorage,
    nodes,
    getNode,
    getState: () => vm.runInContext('state', ctx),
    getGlobal: (name) => vm.runInContext(name, ctx),
    run: (code) => vm.runInContext(code, ctx),
    fireDomReady: () => domReady.forEach((fn) => fn())
  };
}

function validState(overrides = {}) {
  return {
    version: 2,
    mode: 'duplicate',
    matchId: 'match-good',
    createdAt: '2026-01-01T00:00:00.000Z',
    deviceId: 'device-good',
    role: 't1',
    ui: { lang: 'pl', currentBoard: 1, lastActiveMode: 'duplicate', dupSubtab: 'entry' },
    duplicate: {
      teamA: 'Team A',
      teamB: 'Team B',
      boardsCount: 8,
      vpScale: 20,
      players: { t1: { N: 'A', S: 'B', E: 'C', W: 'D' }, t2: { N: 'E', S: 'F', E: 'G', W: 'H' } },
      boards: {}
    },
    milton: { nsName: 'NS', ewName: 'EW', boardsCount: 8, boards: {} },
    ...overrides
  };
}

let passed = 0;
let failed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`✓ ${name}`);
  } catch (err) {
    failed++;
    console.error(`FAIL ${name}\n  ${err.stack || err.message}`);
  }
}

// ---------- Core save/load & backup integrity ----------

test('normal save/load writes main key and keeps previous state as backup', () => {
  const h = createHarness({ main: validState({ matchId: 'match-old' }) });
  const loaded = h.ctx.loadState();
  assert.equal(loaded.matchId, 'match-old');
  assert.equal(h.ctx.saveState(), true);
  assert.equal(h.ctx.loadState().matchId, 'match-old');
  assert.equal(JSON.parse(h.localStorage.getItem(STORAGE_KEY_BACKUP)).matchId, 'match-old');
});

test('backup recovery when main key contains corrupted JSON', () => {
  const h = createHarness({
    main: 'CORRUPTED_JSON{{{',
    backup: validState({ matchId: 'match-backup' })
  });
  const state = h.ctx.loadState();
  assert.equal(state.matchId, 'match-backup');
  assert.equal(h.getNode('entry-save-feedback').textContent, '');
});

test('backup recovery when main key is missing', () => {
  const h = createHarness({ backup: validState({ matchId: 'match-only-backup' }) });
  assert.equal(h.ctx.loadState().matchId, 'match-only-backup');
});

test('QuotaExceededError returns false and leaves main key and backup untouched (no swallowed exceptions)', () => {
  const h = createHarness({ main: validState({ matchId: 'match-good' }) });
  const mainBefore = h.localStorage.getItem(STORAGE_KEY);
  const backupBefore = h.localStorage.getItem(STORAGE_KEY_BACKUP);
  h.run("state.matchId = 'match-unsaved';");
  h.localStorage.setError = { error: makeError('QuotaExceededError', 22), key: STORAGE_KEY };

  h.localStorage.setItemCalls = [];
  const result = h.ctx.saveState(); // must NOT throw; try/catch would hide a regression
  assert.equal(result, false);
  assert.equal(h.localStorage.getItem(STORAGE_KEY), mainBefore, 'main key must remain unchanged');
  assert.equal(h.localStorage.getItem(STORAGE_KEY_BACKUP), backupBefore, 'backup must remain unchanged');
  assert.ok(!h.localStorage.setItemCalls.includes(STORAGE_KEY_BACKUP), 'backup must not be written before main succeeds');
  assert.equal(h.getNode('entry-save-feedback').textContent, 'Brak miejsca w pamięci urządzenia na zapisanie danych.');
});

test('SecurityError returns false and leaves main key and backup untouched', () => {
  const h = createHarness({ main: validState({ matchId: 'match-good' }) });
  const mainBefore = h.localStorage.getItem(STORAGE_KEY);
  const backupBefore = h.localStorage.getItem(STORAGE_KEY_BACKUP);
  h.localStorage.setError = { error: makeError('SecurityError', 18), key: STORAGE_KEY };

  assert.equal(h.ctx.saveState(), false);
  assert.equal(h.localStorage.getItem(STORAGE_KEY), mainBefore);
  assert.equal(h.localStorage.getItem(STORAGE_KEY_BACKUP), backupBefore);
  assert.equal(h.getNode('entry-save-feedback').textContent, 'Nie można zapisać danych: localStorage jest zablokowany.');
});

test('generic storage error returns false with PL message and generic EN message', () => {
  const h = createHarness({ main: validState({ matchId: 'match-good' }) });
  const backupBefore = h.localStorage.getItem(STORAGE_KEY_BACKUP);
  h.localStorage.setError = { error: new Error('disk failure'), key: STORAGE_KEY };
  assert.equal(h.ctx.saveState(), false);
  assert.equal(h.localStorage.getItem(STORAGE_KEY_BACKUP), backupBefore);
  assert.equal(h.getNode('entry-save-feedback').textContent, 'Nie udało się zapisać danych.');

  h.localStorage.setError = { error: makeError('QuotaExceededError', 1014), key: STORAGE_KEY };
  vm.runInContext("state.ui.lang = 'en';", h.ctx);
  assert.equal(h.ctx.saveState(), false);
  assert.equal(h.getNode('entry-save-feedback').textContent, 'Not enough storage space to save data.');
});

test('failed save never overwrites backup with corrupted main JSON', () => {
  const h = createHarness({
    main: 'CORRUPTED_JSON{{{',
    backup: validState({ matchId: 'match-backup-good' })
  });
  const backupBefore = h.localStorage.getItem(STORAGE_KEY_BACKUP);
  h.localStorage.setError = { error: makeError('QuotaExceededError'), key: STORAGE_KEY };
  assert.equal(h.ctx.saveState(), false);
  assert.equal(h.localStorage.getItem(STORAGE_KEY_BACKUP), backupBefore);
  assert.equal(h.ctx.loadState().matchId, 'match-backup-good');
});

test('applyStateChange restores previous state on failure or updater exception', () => {
  const h = createHarness({ main: validState({ matchId: 'match-good' }) });
  const before = JSON.stringify(h.getState());
  h.localStorage.setError = { error: makeError('QuotaExceededError'), key: STORAGE_KEY };
  assert.equal(h.ctx.applyStateChange((candidate) => { candidate.matchId = 'match-new'; }), false);
  assert.equal(JSON.stringify(h.getState()), before, 'in-memory state must be restored');

  h.localStorage.setError = null;
  assert.equal(h.ctx.applyStateChange(() => { throw new Error('updater failed'); }), false);
  assert.equal(JSON.stringify(h.getState()), before, 'updater exception must not mutate state');
});

// ---------- new-match.js ----------

function newMatchHarness(main) {
  const h = createHarness({ pageScript: 'new-match.js', main, extra: {
    qrcode: () => ({ addData() {}, make() {}, createSvgTag: () => '<svg></svg>' })
  } });
  h.getNode('new-team-a').value = 'Nowa A';
  h.getNode('new-team-b').value = 'Nowa B';
  h.getNode('new-boards').value = '10';
  h.getNode('new-vp-scale').value = '30';
  h.getNode('nm-step-2').hidden = true;
  h.getNode('new-submit').hidden = true;
  h.fireDomReady();
  return h;
}

test('new-match: failed save keeps step 1, form data, wizard ID and previous state', () => {
  const h = newMatchHarness(validState({ matchId: 'match-good' }));
  const stateBefore = JSON.stringify(h.getState());
  h.localStorage.setError = { error: makeError('QuotaExceededError'), key: STORAGE_KEY };

  h.getNode('new-next').dispatch('click');
  assert.equal(h.getState().matchId, 'match-good', 'previous match must remain in memory');
  assert.equal(JSON.stringify(h.getState()), stateBefore);
  assert.equal(h.getGlobal('wizardMatchId'), null, 'wizardMatchId must not be assigned');
  assert.equal(h.getNode('nm-step-1').hidden, false, 'must stay on step 1');
  assert.equal(h.getNode('nm-step-2').hidden, true, 'QR step must not open');
  assert.equal(h.getNode('new-qr-visual').innerHTML, '');
  assert.equal(h.getNode('new-team-a').value, 'Nowa A', 'user input preserved');
  assert.equal(h.getNode('new-team-b').value, 'Nowa B');
  assert.equal(h.getNode('new-boards').value, '10');
  assert.equal(h.getNode('new-vp-scale').value, '30');
  assert.equal(h.getNode('entry-save-feedback').textContent, 'Brak miejsca w pamięci urządzenia na zapisanie danych.');
  assert.equal(h.localStorage.getItem(STORAGE_KEY), JSON.stringify(validState({ matchId: 'match-good' })));

  h.getNode('new-submit').dispatch('click');
  assert.equal(h.ctx.window.location.href, '', 'must not navigate on failed save');
});

test('new-match: successful save advances to QR step and navigates on submit', () => {
  const h = newMatchHarness(validState({ matchId: 'match-good' }));
  h.getNode('new-next').dispatch('click');
  assert.notEqual(h.getState().matchId, 'match-good');
  assert.equal(h.getState().duplicate.teamA, 'Nowa A');
  assert.equal(h.getState().duplicate.boardsCount, 10);
  assert.equal(h.getState().duplicate.vpScale, 30);
  assert.equal(h.getNode('nm-step-2').hidden, false);
  assert.equal(h.getNode('new-qr-visual').innerHTML, '<svg></svg>');
  assert.equal(h.getGlobal('wizardMatchId'), h.getState().matchId);

  h.localStorage.setError = { error: makeError('SecurityError'), key: STORAGE_KEY };
  const stateBefore = JSON.stringify(h.getState());
  h.getNode('new-submit').dispatch('click');
  assert.equal(h.ctx.window.location.href, '', 'submit must not navigate on failed save');
  assert.equal(JSON.stringify(h.getState()), stateBefore);

  h.localStorage.setError = null;
  h.getNode('new-submit').dispatch('click');
  assert.equal(h.ctx.window.location.href, 'deals-entry.html');
  assert.equal(h.getGlobal('wizardMatchId'), h.getState().matchId, 'QR match ID reused on submit');
});

// ---------- app.js QR join ----------

function joinHarness(main) {
  const timers = [];
  const h = createHarness({
    main,
    pageScript: 'home.js',
    extra: { setTimeout: (fn, ms) => { timers.push({ fn, ms }); return 0; } }
  });
  h.timers = timers;
  h.ctx.openScan('join', h.ctx.handleJoinScan);
  h.getNode('scan-input').value = JSON.stringify({
    kind: 'join',
    match: { id: 'match-joined', teamA: 'A2', teamB: 'B2', boardsCount: 8, vpScale: 30 }
  });
  return h;
}

test('QR join: failed save keeps previous state, dialog/input and shows no success', () => {
  const h = joinHarness(validState({ matchId: 'match-good' }));
  const stateBefore = JSON.stringify(h.getState());
  const inputBefore = h.getNode('scan-input').value;
  h.localStorage.setError = { error: makeError('QuotaExceededError'), key: STORAGE_KEY };

  h.ctx.applyScanInput();
  assert.equal(JSON.stringify(h.getState()), stateBefore, 'in-memory state must be restored');
  assert.equal(h.getState().role, 't1');
  assert.equal(h.getNode('scan-input').value, inputBefore, 'QR payload must stay in input');
  assert.equal(h.timers.some(t => t.ms === 800), false, 'must not schedule navigation');
  assert.equal(h.ctx.window.location.href, '', 'must not navigate');
  assert.equal(h.getNode('scan-dialog').open, true, 'dialog stays open');
  assert.notEqual(h.getNode('scan-status').textContent, 'Dołączono do meczu match-joined jako Stół 2.');
  assert.equal(h.getNode('scan-status').textContent, 'Brak miejsca w pamięci urządzenia na zapisanie danych.');
});

test('QR join: successful save updates state and triggers navigation callback', () => {
  const h = joinHarness(validState({ matchId: 'match-good' }));
  h.ctx.applyScanInput();
  assert.equal(h.getState().matchId, 'match-joined');
  assert.equal(h.getState().role, 't2');
  assert.equal(h.getState().duplicate.vpScale, 30);
  assert.equal(h.getNode('scan-status').textContent, 'Dołączono do meczu match-joined jako Stół 2.');
  const navTimer = h.timers.find(t => t.ms === 800);
  assert.ok(navTimer, 'navigation must be scheduled after 800 ms');
  assert.equal(h.ctx.window.location.href, '', 'must not navigate before the delay');
  navTimer.fn();
  assert.equal(h.ctx.window.location.href, 'deals-entry.html');
});

// ---------- match-details.js player editing ----------

test('match-details: player edit failure preserves previous state and typed input', () => {
  const h = createHarness({ pageScript: 'match-details.js', main: validState() });
  h.fireDomReady();
  const stateBefore = JSON.stringify(h.getState());
  const input = h.getNode('md-p-t1-N');
  h.localStorage.setError = { error: makeError('QuotaExceededError'), key: STORAGE_KEY };

  input.value = 'Nowy Gracz';
  input.dispatch('input');
  assert.equal(JSON.stringify(h.getState()), stateBefore, 'previous state must be restored');
  assert.equal(h.getState().duplicate.players.t1.N, 'A');
  assert.equal(input.value, 'Nowy Gracz', 'typed player name must stay in input');
  assert.equal(h.getNode('entry-save-feedback').textContent, 'Brak miejsca w pamięci urządzenia na zapisanie danych.');
  assert.equal(h.localStorage.getItem(STORAGE_KEY_BACKUP), JSON.stringify(validState()));
});

test('match-details: successful player edit updates state and backup', () => {
  const h = createHarness({ pageScript: 'match-details.js', main: validState() });
  h.fireDomReady();
  const input = h.getNode('md-p-t1-N');
  input.value = 'Nowy Gracz';
  input.dispatch('input');
  assert.equal(h.getState().duplicate.players.t1.N, 'Nowy Gracz');
  assert.equal(JSON.parse(h.localStorage.getItem(STORAGE_KEY)).duplicate.players.t1.N, 'Nowy Gracz');
  assert.equal(JSON.parse(h.localStorage.getItem(STORAGE_KEY_BACKUP)).duplicate.players.t1.N, 'A');
});

// ---------- deals-entry.js draft save ----------

function dealsEntryHarness(main) {
  const h = createHarness({ pageScript: 'deals-entry.js', main });
  h.fireDomReady();
  h.ctx.selectionValues = {
    'entry-level-group': '3',
    'entry-strain-group': 'NT',
    'entry-dbl-group': '',
    'entry-decl-group': 'N'
  };
  const groupForSelector = {
    '#entry-level-group .choice.selected': 'entry-level-group',
    '#entry-strain-group .choice.selected': 'entry-strain-group',
    '#entry-dbl-group .choice.selected': 'entry-dbl-group',
    '#entry-decl-group .choice.selected': 'entry-decl-group',
  };
  const entryCard = createNode('entry-card');
  h.entryCard = entryCard;
  h.getNode('confirmation-summary').hidden = true;
  h.ctx.document.querySelector = (sel) => {
    if (sel === '.entry-card') return entryCard;
    const gid = groupForSelector[sel];
    if (!gid) return null;
    const val = h.ctx.selectionValues[gid] || '';
    return val !== '' ? { dataset: { value: val } } : null;
  };
  h.getNode('entry-result').value = '=';
  return h;
}

test('deals-entry: save failure keeps board, dialog, form data and previous state', () => {
  const h = dealsEntryHarness(validState());
  const stateBefore = JSON.stringify(h.getState());
  h.ctx.showConfirmation();
  assert.equal(h.getNode('entry-confirm-dialog').open, true);
  h.localStorage.setError = { error: makeError('QuotaExceededError'), key: STORAGE_KEY };

  h.getNode('confirm-accept').dispatch('click');
  assert.equal(JSON.stringify(h.getState()), stateBefore, 'in-memory state must be restored');
  assert.notEqual(h.getState().duplicate.boards['1']?.t1?.level, '3', 'incomplete/uncommitted contract must not be saved');
  assert.equal(h.getState().ui.currentBoard, 1, 'must not advance to next board');
  assert.equal(h.getNode('entry-confirm-dialog').open, true, 'dialog must stay open');
  assert.equal(h.getNode('entry-result').value, '=', 'form data preserved');
  assert.equal(h.getNode('entry-save-feedback').textContent, 'Brak miejsca w pamięci urządzenia na zapisanie danych.');
});

test('deals-entry: successful save shows confirmation summary, does not auto-advance', () => {
  const h = dealsEntryHarness(validState());
  h.ctx.showConfirmation();
  h.getNode('confirm-accept').dispatch('click');
  // Board stays at 1 - confirmation summary shown instead of auto-navigating
  assert.equal(h.getState().ui.currentBoard, 1, 'board stays at 1 after save - user clicks "Next deal" to proceed');
  assert.equal(h.getState().duplicate.boards['1'].t1.level, '3');
  assert.equal(h.getNode('entry-confirm-dialog').open, false);
  // Confirmation summary is visible (save feedback displayed in summary, not transient feedback)
  assert.ok(h.getNode('confirmation-summary'), 'confirmation summary element exists');
  assert.equal(h.getNode('confirmation-summary').style.display, 'block', 'confirmation summary is visible');
});

test('deals-entry: successful save hides entry form and shows confirmation summary', () => {
  const h = dealsEntryHarness(validState());
  assert.equal(h.entryCard.hidden, false, 'entry form starts visible');
  assert.equal(h.getNode('confirmation-summary').hidden, true, 'summary starts hidden');

  h.ctx.showConfirmation();
  h.getNode('confirm-accept').dispatch('click');

  assert.equal(h.entryCard.hidden, true, 'entry form must be hidden after save');
  assert.equal(h.getNode('confirmation-summary').hidden, false, 'summary must be shown after save');
  assert.equal(h.getNode('confirmation-summary').style.display, 'block', 'summary must be immediately visible');
  assert.equal(h.getState().ui.currentBoard, 1, 'board must not auto-advance');
});

test('deals-entry: failed save keeps entry form visible and summary hidden', () => {
  const h = dealsEntryHarness(validState());
  h.ctx.showConfirmation();
  h.localStorage.setError = { error: makeError('QuotaExceededError'), key: STORAGE_KEY };

  h.getNode('confirm-accept').dispatch('click');

  assert.equal(h.entryCard.hidden, false, 'entry form must remain visible on save failure');
  assert.equal(h.getNode('confirmation-summary').hidden, true, 'summary must remain hidden on save failure');
  assert.notEqual(h.getNode('confirmation-summary').style.display, 'block', 'summary must not be displayed on save failure');
});

test('deals-entry: Next deal hides summary, restores entry form and shows next board', () => {
  const h = dealsEntryHarness(validState());
  h.ctx.showConfirmation();
  h.getNode('confirm-accept').dispatch('click');
  assert.equal(h.entryCard.hidden, true);
  assert.equal(h.getNode('confirmation-summary').hidden, false);

  h.getNode('next-deal-btn').dispatch('click');

  assert.equal(h.getNode('confirmation-summary').hidden, true, 'summary must be hidden after Next deal');
  assert.equal(h.getNode('confirmation-summary').style.display, 'none', 'summary must not override hidden with inline display');
  assert.equal(h.entryCard.hidden, false, 'entry form must be restored after Next deal');
  assert.equal(h.getState().ui.currentBoard, 2, 'must advance to board 2');
  assert.ok(h.getNode('entry-board-num').textContent.includes('2'), 'board navigation must show board 2');
  assert.equal(h.getNode('entry-result').value, '=', 'next board form must be refreshed');
});

test('deals-entry: Next deal on last board hides summary and leaves entry via goHomeFromEntry', () => {
  const h = dealsEntryHarness(validState({ ui: { lang: 'pl', currentBoard: 8, lastActiveMode: 'duplicate', dupSubtab: 'entry' } }));
  let wentHome = false;
  h.ctx.goHomeFromEntry = () => { wentHome = true; };

  h.ctx.showConfirmationSummary(8, 't1');
  h.getNode('next-deal-btn').dispatch('click');

  assert.equal(wentHome, true, 'last board must leave entry screen');
  assert.equal(h.getNode('confirmation-summary').hidden, true, 'summary must be hidden');
  assert.equal(h.entryCard.hidden, false, 'entry form must be restored');
  assert.equal(h.getState().ui.currentBoard, 8, 'board must not advance past last board');
});

// Confirmation summary IMP direction, team identification and escaping.
// Board 1 is not vulnerable: 3NT= (NS +400) vs 2S= (NS +110) => diff 290 => 7 IMP.
// Team A plays NS at t1 / EW at t2; Team B plays EW at t1 / NS at t2.
const c3NT = { level: '3', strain: 'NT', dbl: '', decl: 'N', result: '=' };
const c2S = { level: '2', strain: 'S', dbl: '', decl: 'N', result: '=' };

function confirmationHtml(role, t1, t2, teamA = 'Alpha', teamB = 'Beta') {
  const s = validState({
    role,
    duplicate: {
      teamA,
      teamB,
      boardsCount: 8,
      vpScale: 20,
      players: { t1: { N: 'A', S: 'B', E: 'C', W: 'D' }, t2: { N: 'E', S: 'F', E: 'G', W: 'H' } },
      boards: { '1': { t1, t2 } }
    }
  });
  const h = dealsEntryHarness(s);
  h.ctx.showConfirmationSummary(1, role);
  return h.getNode('confirmation-summary').innerHTML;
}

test('deals-entry: confirmation IMP direction and team at t1 role', () => {
  // Team A (NS at t1) scores 400 vs Team B's 110 -> Team A wins 7 IMP as NS
  const htmlA = confirmationHtml('t1', c3NT, c2S);
  assert.ok(htmlA.includes('NS +7 IMP'), 't1 / Team A win must display NS +7 IMP');
  assert.ok(htmlA.includes('class="imp-winner">Alpha</div>'), 't1 / Team A win must identify Alpha');
  assert.ok(!htmlA.includes('EW +'), 't1 / Team A win must not display EW');

  // Team B (EW at t1) scores 400 vs Team A's 110 -> Team B wins 7 IMP as EW
  const htmlB = confirmationHtml('t1', c2S, c3NT);
  assert.ok(htmlB.includes('EW +7 IMP'), 't1 / Team B win must display EW +7 IMP');
  assert.ok(htmlB.includes('class="imp-winner">Beta</div>'), 't1 / Team B win must identify Beta');
  assert.ok(!htmlB.includes('NS +'), 't1 / Team B win must not display NS');
});

test('deals-entry: confirmation IMP direction and team at t2 role', () => {
  // Team A (EW at t2) scores 400 vs Team B's 110 -> Team A wins 7 IMP as EW
  const htmlA = confirmationHtml('t2', c3NT, c2S);
  assert.ok(htmlA.includes('EW +7 IMP'), 't2 / Team A win must display EW +7 IMP');
  assert.ok(htmlA.includes('class="imp-winner">Alpha</div>'), 't2 / Team A win must identify Alpha');
  assert.ok(!htmlA.includes('NS +'), 't2 / Team A win must not display NS');

  // Team B (NS at t2) scores 400 vs Team A's 110 -> Team B wins 7 IMP as NS
  const htmlB = confirmationHtml('t2', c2S, c3NT);
  assert.ok(htmlB.includes('NS +7 IMP'), 't2 / Team B win must display NS +7 IMP');
  assert.ok(htmlB.includes('class="imp-winner">Beta</div>'), 't2 / Team B win must identify Beta');
  assert.ok(!htmlB.includes('EW +'), 't2 / Team B win must not display EW');
});

test('deals-entry: confirmation escapes team names and displays spades symbol', () => {
  const html = confirmationHtml('t1', c3NT, c2S, 'Alpha <script>alert(1)</script>', 'Beta & Co');
  assert.ok(html.includes('Alpha &lt;script&gt;alert(1)&lt;/script&gt;'), 'team A must be HTML-escaped');
  assert.ok(!html.includes('<script>'), 'unescaped script tag must not appear in innerHTML');
  assert.ok(html.includes('2♠'), 'spades contract must display ♠');
});

console.log(`\nSave/recovery tests: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exitCode = 1;
