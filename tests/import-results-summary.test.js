/* Tests for real Import Results Summary module (js/import-results-summary.js) */

const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

function makeElement(id) {
  const el = {
    id,
    hidden: true,
    open: false,
    _innerHTML: '',
    textContent: '',
    disabled: false,
    dataset: {},
    children: [],
    appendChild(child) { this.children.push(child); },
    addEventListener() {},
    showModal() { this.open = true; },
    close() { this.open = false; }
  };
  Object.defineProperty(el, 'innerHTML', {
    get() { return this._innerHTML; },
    set(value) { this._innerHTML = value; this.children = []; }
  });
  return el;
}

const elements = {};
function resetDom() {
  for (const key of Object.keys(elements)) delete elements[key];
  global.document = {
    body: { classList: { add() {}, remove() {} } },
    getElementById(id) {
      if (!elements[id]) elements[id] = makeElement(id);
      return elements[id];
    },
    createElement(tag) { return makeElement(tag); },
    querySelectorAll() { return []; },
    addEventListener() {}
  };
}

let savedStateCount = 0;
let saveStateResult = true;
let stateDuringSave = null;
let candidateDuringSave = null;
let ensureBoardEntryCalls = 0;
let feedbackMessages = [];
let renderedOverview = 0;
let renderedBoardStatusTable = 0;

global.window = {};
global.navigator = {};
vm.runInThisContext(fs.readFileSync('./js/i18n.js', 'utf8'), { filename: 'js/i18n.js' });
assert.strictEqual(typeof global.t, 'function', 'real i18n t() must be loaded');
global.applyTranslations = () => {};
global.saveState = (candidate) => {
  savedStateCount++;
  stateDuringSave = JSON.stringify(global.state);
  candidateDuringSave = candidate ? JSON.stringify(candidate) : null;
  return saveStateResult;
};
global.renderOverview = () => { renderedOverview++; };
global.renderBoardStatusTable = () => { renderedBoardStatusTable++; };
global.showSaveFeedback = (msg) => { feedbackMessages.push(msg); };
global.closeScan = () => {};
global.ensureBoardEntry = () => { ensureBoardEntryCalls++; throw new Error('ensureBoardEntry must not be called during import'); };

const baseState = () => ({
  deviceId: 'dev-local',
  ui: { lang: 'pl' },
  matchId: 'm1',
  duplicate: {
    boardsCount: 4,
    boards: {
      1: { t2: { level: '3', strain: 'NT', dbl: '', decl: 'N', result: '+1', updatedAt: '2025-01-01', deviceId: 'dev-other' } }, // identical
      2: { t2: { level: '2', strain: 'S', dbl: '', decl: 'E', result: '-1', updatedAt: '2025-01-01', deviceId: 'dev-other' } }, // conflict
      3: { t1: { level: '4', strain: 'H', dbl: '', decl: 'W', result: '=', updatedAt: '2025-01-01', deviceId: 'dev-other' } }  // new for t2
      // board 4 -> waiting (no scanned result)
    }
  }
});

function resetCounters() {
  savedStateCount = 0;
  saveStateResult = true;
  stateDuringSave = null;
  candidateDuringSave = null;
  ensureBoardEntryCalls = 0;
  feedbackMessages = [];
  renderedOverview = 0;
  renderedBoardStatusTable = 0;
  resetDom();
  global.state = baseState();
}

vm.runInThisContext(fs.readFileSync('./js/match-results.js', 'utf8'), { filename: 'js/match-results.js' });
assert.strictEqual(typeof global.MatchResults.isCompleteContract, 'function', 'real MatchResults.isCompleteContract() must be loaded');

const appSrc = fs.readFileSync('./js/app.js', 'utf8');

// Real state transaction helpers from app.js, wired to the mocked saveState below
const reportStart = appSrc.indexOf('function reportSaveError');
const saveStart = appSrc.indexOf('function saveState(candidate)');
const applyStart = appSrc.indexOf('function applyStateChange(updater)');
const stateInitStart = appSrc.indexOf('let state = loadState();');
vm.runInThisContext(appSrc.slice(reportStart, saveStart) + '\n' + appSrc.slice(applyStart, stateInitStart), { filename: 'js/app.js' });
assert.strictEqual(typeof global.applyStateChange, 'function', 'real applyStateChange() must be loaded');

vm.runInThisContext(fs.readFileSync('./js/import-results-summary.js', 'utf8'), { filename: 'js/import-results-summary.js' });

const samplePayload = () => ({
  matchId: 'm1',
  tableId: 't2',
  results: [
    { board: 1, contract: { level: '3', strain: 'NT', dbl: '', decl: 'N', result: '+1', updatedAt: '2026-01-01', deviceId: 'dev-t2' } },
    { board: 2, contract: { level: '4', strain: 'H', dbl: 'X', decl: 'S', result: '+1', updatedAt: '2026-01-01', deviceId: 'dev-t2' } },
    { board: 3, contract: { level: '1', strain: 'C', dbl: '', decl: 'W', result: '=', updatedAt: '2026-01-01', deviceId: 'dev-t2' } }
  ]
});

let passed = 0;
function test(name, fn) {
  resetCounters();
  fn();
  passed++;
  console.log(`✓ ${name}`);
}

test('preview does not mutate global state, call ensureBoardEntry or save', () => {
  const snapshot = JSON.stringify(global.state);
  showImportResultsSummary(samplePayload());
  assert.strictEqual(JSON.stringify(global.state), snapshot, 'state must be untouched before confirmation');
  assert.strictEqual(ensureBoardEntryCalls, 0, 'ensureBoardEntry must not be called');
  assert.strictEqual(savedStateCount, 0, 'saveState must not be called on preview');
  assert.strictEqual(elements['import-results-summary'].hidden, false, 'modal must be visible');
});

test('four status counters are rendered with agreed labels and totals', () => {
  showImportResultsSummary(samplePayload());
  const tiles = elements['import-status-tiles'].children;
  assert.strictEqual(tiles.length, 4, 'exactly four counters must be rendered');
  const expected = {
    'already-saved': { count: 1, label: 'Już zapisane' },
    'new': { count: 1, label: 'Nowe' },
    'conflict': { count: 1, label: 'Konflikt' },
    'waiting': { count: 1, label: 'Oczekiwanie' }
  };
  assert.deepStrictEqual(tiles.map(tile => tile.dataset.status), Object.keys(expected));
  for (const tile of tiles) {
    const item = expected[tile.dataset.status];
    assert.ok(tile.innerHTML.includes(`<span class="status-number">${item.count}</span>`), `wrong count for ${tile.dataset.status}`);
    assert.ok(tile.innerHTML.includes(item.label), `wrong label for ${tile.dataset.status}`);
  }
});

test('all five contract fields are compared (level, strain, dbl, decl, result)', () => {
  const fields = ['level', 'strain', 'dbl', 'decl', 'result'];
  const local = { level: '3', strain: 'NT', dbl: '', decl: 'N', result: '+1' };
  const scannedMap = buildImportScannedMap(samplePayload());
  for (const field of fields) {
    scannedMap[1] = { ...scannedMap[1], [field]: field === 'dbl' ? 'XX' : 'DIFFERENT' };
    assert.strictEqual(classifyImportBoard(1, scannedMap, global.state.duplicate.boards, 't2'), 'conflict', `difference in ${field} must be a conflict`);
    scannedMap[1] = { ...scannedMap[1], [field]: local[field] };
    assert.strictEqual(classifyImportBoard(1, scannedMap, global.state.duplicate.boards, 't2'), 'already-saved', `restoring ${field} must be already-saved`);
  }
});

test('deals grid shows board numbers with agreed symbols and statuses (no result details or deltas)', () => {
  showImportResultsSummary(samplePayload());
  const html = elements['import-deals-grid'].innerHTML;
  assert.strictEqual((html.match(/class="deal-tile"/g) || []).length, 4);
  for (const forbidden of ['NT', '+1', '-1', 'IMP', 'VP', 'updatedAt', 'deviceId']) {
    assert.ok(!html.includes(forbidden), `deal grid must not show ${forbidden}`);
  }
  const expectedSymbols = [
    ['status-already', '✓'],
    ['status-conflict', '!'],
    ['status-new', '↓'],
    ['status-waiting', '⌛']
  ];
  expectedSymbols.forEach(([cssClass, symbol], i) => {
    const board = i + 1;
    assert.ok(html.includes(`<span class="deal-number">${board}</span>`), `board ${board} number must be shown`);
    assert.ok(html.includes(`<span class="deal-status ${cssClass}" aria-hidden="true">${symbol}</span>`), `board ${board} must show ${symbol}`);
  });
  assert.ok(html.includes('aria-label="Rozdanie 1: ✓ Już zapisane"'));
  assert.ok(html.includes('aria-label="Rozdanie 2: ! Konflikt"'));
  assert.ok(html.includes('aria-label="Rozdanie 3: ↓ Nowe"'));
  assert.ok(html.includes('aria-label="Rozdanie 4: ⌛ Oczekiwanie"'));

  const css = fs.readFileSync('./css/style.css', 'utf8');
  assert.ok(!/\.deal-status\s*\{[^}]*border-radius:\s*50%/.test(css), 'deal status must render symbols, not colored dots');
  assert.ok(css.includes('.deal-status.status-new { color: var(--color-forest); }'));
  assert.ok(css.includes('.deal-status.status-conflict { color: var(--color-conflict); }'));
});

test('save imports new results, overwrites conflicts, keeps identical and missing boards unchanged', () => {
  const originalSnapshot = JSON.stringify(global.state);
  const previousStateRef = global.state;
  const initialBoard1 = JSON.stringify(global.state.duplicate.boards[1]);
  showImportResultsSummary(samplePayload());
  assert.strictEqual(JSON.stringify(global.state), originalSnapshot, 'preview must not touch global state');
  handleSavePackage();

  assert.strictEqual(ensureBoardEntryCalls, 0, 'ensureBoardEntry must not be called');
  assert.strictEqual(savedStateCount, 1, 'saveState must be called once (one atomic operation)');
  assert.strictEqual(stateDuringSave, originalSnapshot, 'global state must remain untouched during save attempt');
  assert.notStrictEqual(candidateDuringSave, originalSnapshot, 'full candidate copy must be passed to saveState');
  assert.notStrictEqual(global.state, previousStateRef, 'committed state must be the saved candidate');
  assert.strictEqual(renderedOverview, 1);
  assert.strictEqual(renderedBoardStatusTable, 1);
  assert.strictEqual(elements['import-results-summary'].hidden, true, 'modal must close after success');
  assert.strictEqual(elements['import-results-summary'].open, false, 'modal must be closed (open=false)');
  assert.ok(feedbackMessages.includes(global.t('match.importSuccess', { table: '2' })), 'success feedback must be shown');

  const boards = global.state.duplicate.boards;
  // identical: untouched, including updatedAt and deviceId
  assert.strictEqual(JSON.stringify(boards[1]), initialBoard1, 'identical result must remain byte-for-byte unchanged');
  // conflict: all fields overwritten
  assert.deepStrictEqual(
    { level: boards[2].t2.level, strain: boards[2].t2.strain, dbl: boards[2].t2.dbl, decl: boards[2].t2.decl, result: boards[2].t2.result },
    { level: '4', strain: 'H', dbl: 'X', decl: 'S', result: '+1' }
  );
  assert.strictEqual(boards[2].t2.updatedAt, '2026-01-01');
  assert.strictEqual(boards[2].t2.deviceId, 'dev-t2');
  // new: added for t2, t1 preserved
  assert.strictEqual(boards[3].t2.result, '=');
  assert.strictEqual(boards[3].t2.level, '1');
  assert.strictEqual(boards[3].t2.strain, 'C');
  assert.strictEqual(boards[3].t2.decl, 'W');
  assert.strictEqual(boards[3].t1.result, '=', 'other table data must be preserved');
  // waiting: board 4 must not be created
  assert.strictEqual(boards[4], undefined, 'missing result must not be created');
});

test('saveState() returning false preserves state, keeps modal open and shows no success', () => {
  saveStateResult = false;
  const originalSnapshot = JSON.stringify(global.state);
  const previousStateRef = global.state;
  showImportResultsSummary(samplePayload());
  handleSavePackage();

  assert.strictEqual(savedStateCount, 1, 'saveState must be called');
  assert.strictEqual(global.state, previousStateRef, 'previous in-memory state object must be restored');
  assert.strictEqual(JSON.stringify(global.state), originalSnapshot, 'global state must be immutable on save error');
  assert.strictEqual(stateDuringSave, originalSnapshot, 'global state must stay untouched even during failing save');
  assert.notStrictEqual(candidateDuringSave, originalSnapshot, 'candidate state was passed to saveState');
  assert.strictEqual(elements['import-results-summary'].hidden, false, 'modal must stay open');
  assert.strictEqual(elements['import-results-summary'].open, true, 'modal must be open (open=true)');
  assert.strictEqual(elements['import-save-package'].disabled, false, 'save button must be re-enabled');
  assert.strictEqual(renderedOverview, 0);
  assert.strictEqual(renderedBoardStatusTable, 0);
  assert.ok(!feedbackMessages.includes(global.t('match.importSuccess', { table: '2' })), 'no success feedback on failed save');
});

test('saveState() throwing preserves state and shows error feedback', () => {
  global.saveState = () => { savedStateCount++; throw new Error('QuotaExceededError'); };
  const originalSnapshot = JSON.stringify(global.state);
  showImportResultsSummary(samplePayload());
  handleSavePackage();

  assert.strictEqual(JSON.stringify(global.state), originalSnapshot, 'global state must remain unchanged');
  assert.strictEqual(elements['import-results-summary'].hidden, false, 'modal must stay open');
  assert.strictEqual(elements['import-save-package'].disabled, false, 'save button must be re-enabled');
  assert.ok(feedbackMessages.includes(global.t('save.error.generic', { message: 'QuotaExceededError' })), 'error feedback must be shown');
  global.saveState = (candidate) => {
    savedStateCount++;
    stateDuringSave = JSON.stringify(global.state);
    candidateDuringSave = candidate ? JSON.stringify(candidate) : null;
    return saveStateResult;
  };
});

test('exception while preparing the candidate rolls back via applyStateChange and preserves recovery', () => {
  const originalSnapshot = JSON.stringify(global.state);
  const previousStateRef = global.state;
  const originalIsComplete = global.MatchResults.isCompleteContract;
  global.MatchResults.isCompleteContract = () => { throw new Error('boom'); };
  try {
    showImportResultsSummary(samplePayload());
    handleSavePackage();

    assert.strictEqual(savedStateCount, 0, 'saveState must not be called when the updater throws');
    assert.strictEqual(global.state, previousStateRef, 'previous in-memory state object must be restored');
    assert.strictEqual(JSON.stringify(global.state), originalSnapshot, 'global state must remain unchanged');
    assert.strictEqual(elements['import-results-summary'].hidden, false, 'modal must stay open');
    assert.strictEqual(elements['import-results-summary'].open, true, 'modal must be open (open=true)');
    assert.strictEqual(elements['import-save-package'].disabled, false, 'save button must be re-enabled');
    assert.ok(feedbackMessages.includes(global.t('save.error.generic', { message: 'boom' })), 'error feedback must be shown');
  } finally {
    global.MatchResults.isCompleteContract = originalIsComplete;
  }

  // Recovery: the same modal can be saved again after the failure
  handleSavePackage();
  assert.strictEqual(savedStateCount, 1, 'retry must call saveState exactly once');
  assert.strictEqual(elements['import-results-summary'].hidden, true, 'modal must close after successful retry');
  assert.strictEqual(elements['import-results-summary'].open, false, 'modal must be closed after successful retry');
  assert.ok(feedbackMessages.includes(global.t('match.importSuccess', { table: '2' })), 'success feedback must be shown after retry');
  assert.strictEqual(global.state.duplicate.boards[2].t2.level, '4', 'conflict must be overwritten after retry');
});

test('double click on save calls saveState() only once', () => {
  showImportResultsSummary(samplePayload());
  handleSavePackage();
  handleSavePackage();
  assert.strictEqual(savedStateCount, 1, 'saveState must not be called on second click');
});

test('re-importing the same package is idempotent', () => {
  showImportResultsSummary(samplePayload());
  handleSavePackage();
  const afterFirst = JSON.stringify(global.state);

  showImportResultsSummary(samplePayload());
  const tiles = elements['import-status-tiles'].children;
  assert.deepStrictEqual(tiles.map(tile => [tile.dataset.status, tile.innerHTML.match(/status-number">(\d+)</)[1]]), [
    ['already-saved', '3'], ['new', '0'], ['conflict', '0'], ['waiting', '1']
  ]);
  handleSavePackage();
  assert.strictEqual(JSON.stringify(global.state), afterFirst, 're-import must not change any data');
});

test('cancel closes modal without mutating state or calling saveState()', () => {
  const originalSnapshot = JSON.stringify(global.state);
  showImportResultsSummary(samplePayload());
  handleCancel();
  assert.strictEqual(JSON.stringify(global.state), originalSnapshot);
  assert.strictEqual(savedStateCount, 0);
  assert.strictEqual(elements['import-results-summary'].hidden, true);
  assert.strictEqual(elements['import-results-summary'].open, false);
});

test('modal offers only two package actions and i18n covers PL/EN', () => {
  const html = fs.readFileSync('./match-details.html', 'utf8');
  const modal = html.slice(html.indexOf('id="import-results-summary"'), html.indexOf('<dialog id="scan-dialog"'));
  const buttons = [...modal.matchAll(/<button[^>]*>/g)].map(m => m[0]);
  assert.strictEqual(buttons.length, 2, 'only two buttons are allowed in the import modal');
  assert.ok(buttons[0].includes('id="import-save-package"') && buttons[0].includes('data-i18n="import.results.summary.save"'));
  assert.ok(buttons[1].includes('id="import-cancel"') && buttons[1].includes('data-i18n="import.results.summary.cancel"'));

  const i18n = fs.readFileSync('./js/i18n.js', 'utf8');
  const keys = [
    'import.results.summary.status', 'import.results.summary.counter.already-saved', 'import.results.summary.counter.new',
    'import.results.summary.counter.conflict', 'import.results.summary.counter.waiting', 'import.results.summary.save',
    'import.results.summary.cancel', 'import.results.summary.deal.aria'
  ];
  for (const key of keys) {
    assert.strictEqual((i18n.match(new RegExp(`'${key.replace(/\./g, '\\.')}'`, 'g')) || []).length, 2, `${key} must exist in PL and EN`);
  }
});

test('real saveState(candidate) writes candidate atomically and preserves backup mechanism', () => {
  const store = {};
  const ctx = {
    localStorage: {
      getItem: k => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); }
    },
    document: { getElementById: () => null, documentElement: { lang: 'pl' }, addEventListener() {} },
    window: {}, setTimeout: () => {}, clearTimeout: () => {}
  };
  ctx.global = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync('./js/i18n.js', 'utf8') + '\n' + fs.readFileSync('./js/app.js', 'utf8'), ctx);
  store['bridge-counter-v2'] = JSON.stringify({ matchId: 'm-old', version: 2 });
  const liveState = ctx.loadState();
  const candidate = { ...liveState, matchId: 'm-new' };
  assert.strictEqual(ctx.saveState(candidate), true);
  assert.strictEqual(liveState.matchId, 'm-old', 'global state must not be mutated by saveState(candidate)');
  assert.strictEqual(JSON.parse(store['bridge-counter-v2']).matchId, 'm-new', 'candidate must be persisted');
  assert.strictEqual(JSON.parse(store['bridge-counter-v2-backup']).matchId, 'm-old', 'previous state must be kept as backup');
});

test('service worker caches the summary module with bumped cache version', () => {
  const sw = fs.readFileSync('./service-worker.js', 'utf8');
  assert.ok(sw.includes("'bridge-counter-v2-r54'"), 'cache version must be bumped');
  assert.ok(sw.includes("'./js/match-summary.js'"), 'match summary module must be in ASSETS');
  assert.ok(sw.includes("'./js/match-results.js'"), 'match results module must be in ASSETS');
  assert.ok(sw.includes("'./js/match-share.js'"), 'match share module must be in ASSETS');
  assert.ok(sw.includes("'./js/match-exchange.js'"), 'match exchange module must be in ASSETS');
  assert.ok(sw.includes("'./js/qr-render.js'"), 'qr render module must be in ASSETS');
});

test('QR import skips incomplete contracts and never overwrites valid local contracts with partial data', () => {
  const payload = {
    matchId: 'm1',
    tableId: 't2',
    results: [
      { board: 1, contract: { level: '5', strain: '', dbl: '', decl: '', result: '=' } }, // incomplete conflict with valid local board 1
      { board: 3, contract: { level: '2', strain: 'H' } }, // incomplete on new board
      { board: 4, contract: { level: 'PASS' } }, // complete PASS
    ]
  };
  const board1Before = JSON.stringify(global.state.duplicate.boards[1]);
  showImportResultsSummary(payload);
  handleSavePackage();

  const boards = global.state.duplicate.boards;
  assert.strictEqual(JSON.stringify(boards[1]), board1Before, 'valid local contract must not be overwritten by incomplete QR record');
  assert.ok(!boards[3].t2 || boards[3].t2.level !== '2', 'incomplete QR record must not be imported into saved boards');
  assert.strictEqual(boards[4].t2.level, 'PASS', 'valid PASS QR record must still be imported');
});

test('deals entry compatibility when renderOverview/renderBoardStatusTable are absent', () => {
  const savedRenderOverview = global.renderOverview;
  const savedRenderBoardStatusTable = global.renderBoardStatusTable;
  const savedUpdateEntryUI = global.updateEntryUI;
  try {
    delete global.renderOverview;
    delete global.renderBoardStatusTable;
    let updateUiCalls = 0;
    global.updateEntryUI = () => { updateUiCalls++; };
    resetCounters();
    showImportResultsSummary(samplePayload());
    handleSavePackage();
    assert.strictEqual(savedStateCount, 1);
    assert.strictEqual(updateUiCalls, 1);
    assert.strictEqual(elements['import-results-summary'].hidden, true);
    assert.strictEqual(elements['import-results-summary'].open, false);
    showImportResultsSummary(samplePayload());
    assert.strictEqual(elements['import-results-summary'].hidden, false);
    assert.strictEqual(elements['import-results-summary'].open, true);
    handleCancel();
    assert.strictEqual(elements['import-results-summary'].open, false);
  } finally {
    global.renderOverview = savedRenderOverview;
    global.renderBoardStatusTable = savedRenderBoardStatusTable;
    global.updateEntryUI = savedUpdateEntryUI;
  }
});

console.log(`\nImport results summary: ${passed} passed, 0 failed`);
