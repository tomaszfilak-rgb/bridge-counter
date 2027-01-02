'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const scoring = require(path.join(__dirname, '..', 'scoring.js'));

function createBrowserSim(initialStateObj) {
  const nodes = new Map();
  const groupButtons = new Map();
  const storage = new Map();
  let failStorageWrites = false;
  let storageWriteCount = 0;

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
      });
    }
    return nodes.get(id);
  }

  const documentMock = {
    _listeners: {},
    addEventListener(type, fn) { (this._listeners[type] ||= []).push(fn); },
    getElementById(id) { return getNode(id); },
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
        storageWriteCount++;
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
    ...scoring,
    scoring,
  };
  context.globalThis = context;
  context.window.location = context.location;
  vm.createContext(context);

  if (initialStateObj) {
    storage.set('bridge-counter-v2', JSON.stringify(initialStateObj));
  }

  for (const file of ['scoring.js', 'js/app.js', 'js/i18n.js', 'js/match-results.js', 'js/deals-entry.js', 'js/match-summary.js', 'js/match-share.js', 'js/match-exchange.js', 'js/qr-render.js', 'js/match-details.js']) {
    if (file === 'scoring.js') continue; // already spread scoring
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), context, { filename: file });
  }

  function clickChoice(groupId, value) {
    const btn = (groupButtons.get(groupId) || []).find(b => b.dataset.value === value);
    assert(btn, `choice ${value} exists in ${groupId}`);
    getNode(groupId).dispatch('click', { target: btn });
  }

  const getState = () => vm.runInContext('state', context);
  return {
    context,
    getState,
    getNode,
    clickChoice,
    storage,
    setFailStorage: (v) => { failStorageWrites = v; },
    resetStorageWriteCount: () => { storageWriteCount = 0; },
    getStorageWriteCount: () => storageWriteCount,
  };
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

function runTests() {
  // 1 & 2: Selecting level alone does not save; incomplete save rejected
  {
    const sim = createBrowserSim(freshState());
    sim.context.initDealsEntry();

    sim.clickChoice('entry-level-group', '3');
    assert.notEqual(sim.getState().duplicate.boards[1]?.t1?.level, '3', 'level selection must not save level 3');
    const persisted1 = JSON.parse(sim.storage.get('bridge-counter-v2'));
    assert.notEqual(persisted1.duplicate?.boards?.[1]?.t1?.level, '3', 'no partial level 3 in localStorage');

    sim.getNode('entry-save-next').click();
    assert.equal(sim.context.MatchResults.isCompleteContract(sim.getState().duplicate.boards[1]?.t1), false, 'incomplete save rejected');
    assert.notEqual(sim.getNode('entry-save-feedback').textContent, '', 'validation message shown');
    assert.equal(sim.getNode('entry-confirm-dialog').open, false, 'confirmation dialog not opened for invalid form');

    sim.clickChoice('entry-strain-group', 'H');
    sim.getNode('entry-save-next').click();
    assert.notEqual(sim.getState().duplicate.boards[1]?.t1?.level, '3', 'partial level+strain still not saved');

    console.log('✓ selecting level alone or partial fields does not save and is rejected');
  }

  // 3 & 4: Complete contract saves; PASS saves without other fields
  {
    const sim = createBrowserSim(freshState());
    sim.context.initDealsEntry();

    sim.clickChoice('entry-level-group', '3');
    sim.clickChoice('entry-strain-group', 'NT');
    sim.getNode('entry-dbl-group').dispatch('click', { target: sim.getNode('entry-dbl-group').querySelectorAll('.choice').find(b => b.dataset.value === '') });
    sim.clickChoice('entry-decl-group', 'S');
    sim.getNode('entry-save-next').click();
    assert.equal(sim.getNode('entry-confirm-dialog').open, true, 'confirm dialog opens for valid contract');
    sim.getNode('confirm-accept').click();

    assert.equal(sim.getState().duplicate.boards[1].t1.level, '3');
    assert.equal(sim.getState().duplicate.boards[1].t1.strain, 'NT');
    assert.equal(sim.getState().duplicate.boards[1].t1.decl, 'S');
    assert.equal(sim.getState().duplicate.boards[1].t1.dbl, '');
    assert.equal(sim.context.MatchResults.isCompleteContract(sim.getState().duplicate.boards[1].t1), true);
    // Board stays at 1 - confirmation summary shown instead of auto-navigating
    assert.equal(sim.context.getCurrentBoard(), 1, 'board stays at 1 after save - user clicks "Next deal" to proceed');

    // Verify confirmation summary is visible
    assert.ok(sim.getNode('confirmation-summary'), 'confirmation summary element exists');
    assert.equal(sim.getNode('confirmation-summary').style.display, 'block', 'confirmation summary is visible');

    // PASS on board 1 - save then proceed via "Next deal"
    sim.clickChoice('entry-level-group', 'PASS');
    sim.getNode('entry-save-next').click();
    sim.getNode('confirm-accept').click();
    assert.equal(sim.getState().duplicate.boards[1].t1.level, 'PASS');

    // Now click "Next deal" to advance
    sim.getNode('next-deal-btn').click();
    assert.equal(sim.context.getCurrentBoard(), 2, 'board advances after "Next deal" clicked');

    console.log('✓ complete contract saves and PASS saves without other fields');
  }

  // 5 & 6 & 7 & 8: Editing existing deal, failed storage, navigation discard confirmation
  {
    const st = freshState();
    st.duplicate.boards[1] = { t1: { level: '4', strain: 'S', dbl: '', decl: 'N', result: '=', updatedAt: 'x', deviceId: 'd' } };
    const sim = createBrowserSim(st);
    sim.context.initDealsEntry();

    // Form is populated with saved deal — clean form must NOT prompt on navigation
    assert.equal(sim.context.isFormDirty(), false, 'pristine populated form is not dirty');
    sim.getNode('entry-next').click();
    assert.equal(sim.context.getCurrentBoard(), 2, 'clean form navigates immediately without prompt');
    assert.equal(sim.getNode('entry-confirm-dialog').open, false, 'no dialog for clean form');
    sim.getNode('entry-prev').click();
    assert.equal(sim.context.getCurrentBoard(), 1);

    // Start editing: change strain to H
    sim.clickChoice('entry-strain-group', 'H');
    assert.equal(sim.context.isFormDirty(), true, 'changed form is dirty');
    assert.equal(sim.getState().duplicate.boards[1].t1.strain, 'S', 'original saved contract remains intact while editing');

    // Try Next board — discard confirmation appears, board does not change
    sim.getNode('entry-next').click();
    assert.equal(sim.getNode('entry-confirm-dialog').open, true, 'discard confirmation shown');
    assert.equal(sim.context.getCurrentBoard(), 1, 'still on board 1 while prompt open');

    // Cancel discard -> keep form unchanged, stay on board
    sim.getNode('confirm-reject').click();
    assert.equal(sim.getNode('entry-confirm-dialog').open, false, 'dialog closed after cancel');
    assert.equal(sim.context.getCurrentBoard(), 1, 'still on board 1 after cancel');
    assert.equal(sim.context.readFormToContract().strain, 'H', 'user form selections kept after cancel');

    // Navigate Next and confirm discard -> moves to board 2, saved contract on board 1 preserved
    sim.getNode('entry-next').click();
    assert.equal(sim.getNode('entry-confirm-dialog').open, true, 'discard confirmation shown again');
    sim.getNode('confirm-accept').click();
    assert.equal(sim.getNode('entry-confirm-dialog').open, false);
    assert.equal(sim.context.getCurrentBoard(), 2, 'moved to board 2 after confirming discard');
    assert.equal(sim.getState().duplicate.boards[1].t1.strain, 'S', 'saved contract preserved after confirmed discard');
    assert.equal(sim.getState().duplicate.boards[1].t1.result, '=', 'unsaved result not persisted');

    // Navigate back to board 1 — form shows saved contract, not unsaved edits
    sim.getNode('entry-prev').click();
    assert.equal(sim.context.getCurrentBoard(), 1);
    assert.equal(sim.context.readFormToContract().strain, 'S', 'form restored from saved contract');

    // Now edit and try to save with storage failure
    sim.clickChoice('entry-strain-group', 'H');
    const beforeRaw = sim.storage.get('bridge-counter-v2');
    sim.setFailStorage(true);
    sim.getNode('entry-save-next').click();
    sim.getNode('confirm-accept').click();
    assert.equal(sim.getState().duplicate.boards[1].t1.strain, 'S', 'in-memory saved contract unchanged after storage failure');
    assert.equal(sim.storage.get('bridge-counter-v2'), beforeRaw, 'localStorage unchanged after failure');
    sim.setFailStorage(false);

    // Cancel the still-open save confirmation dialog, then re-open & save successfully
    sim.getNode('confirm-reject').click();
    assert.equal(sim.context.readFormToContract().strain, 'H', 'form stays visible after rejecting save');
    sim.getNode('entry-save-next').click();
    sim.getNode('confirm-accept').click();
    assert.equal(sim.getState().duplicate.boards[1].t1.strain, 'H', 'replacement saved successfully');

    console.log('✓ editing existing deals, discard confirmation and failed persistence pass');
  }

  // Home & Match Data & Table role switch discard confirmation
  {
    const st = freshState();
    st.duplicate.boards[1] = { t1: { level: '3', strain: 'NT', dbl: '', decl: 'S', result: '=' } };
    const sim = createBrowserSim(st);
    sim.context.initDealsEntry();

    // Dirty form (only level selected on an unsaved board after moving there, or changed here)
    sim.clickChoice('entry-level-group', '5');

    // Home
    sim.getNode('home-link').click();
    assert.equal(sim.getNode('entry-confirm-dialog').open, true, 'Home prompts for discard when dirty');
    assert.equal(sim.context.location.href, 'deals-entry.html', 'did not navigate Home before confirming');
    sim.getNode('confirm-reject').click();
    assert.equal(sim.context.location.href, 'deals-entry.html', 'cancel keeps us on Deals Entry');
    assert.equal(sim.context.readFormToContract().level, '5', 'form still has level 5 after cancel');

    // Match Data
    sim.getNode('match-data-link').click();
    assert.equal(sim.getNode('entry-confirm-dialog').open, true, 'Match Data prompts for discard when dirty');
    sim.getNode('confirm-accept').click();
    assert.equal(sim.context.location.href, 'match-details.html', 'confirmed discard navigates to Match Data');
    assert.equal(sim.getState().duplicate.boards[1].t1.level, '3', 'saved contract unchanged');
    assert.notEqual(sim.getState().duplicate.boards[1].t1.level, '5', 'unsaved edit never saved');

    // Role switcher (attach radio and fire change)
    const radio = { value: 't2', listeners: {}, addEventListener(t, fn) { this.listeners[t] = fn; }, dispatch(t) { this.listeners[t] && this.listeners[t]({ target: this }); } };
    sim.context.document.querySelectorAll = (sel) => sel === 'input[name="entry-role"]' ? [radio] : [];
    sim.context.bindEntryEvents();

    // Level 5 is still dirty in form from board 1 state? After location change in sim, DOM wasn't reset.
    // Reset form via updateEntryUI then make dirty
    sim.context.updateEntryUI();
    sim.clickChoice('entry-level-group', '7');
    radio.dispatch('change');
    assert.equal(sim.getNode('entry-confirm-dialog').open, true, 'role switch prompts when form dirty');
    assert.equal(sim.getState().role, 't1', 'role not switched before confirmation');
    sim.getNode('confirm-accept').click();
    assert.equal(sim.getState().role, 't2', 'role switched after confirming discard');
    assert.equal(sim.getState().duplicate.boards[1].t1.level, '3', 'saved t1 contract untouched by role switch');

    console.log('✓ Home, Match Data and role-switch discard confirmation pass');
  }

  // 9: Legacy incomplete records excluded from saved status and scoring; QR only exports complete
  {
    const st = freshState();
    st.duplicate.boards[1] = { t1: { level: '3', strain: '', dbl: '', decl: '', result: '=' }, t2: { level: 'PASS' } };
    st.duplicate.boards[2] = { t1: { level: '2', strain: 'H', dbl: '', decl: 'N', result: '=' }, t2: { level: 'PASS' } };
    const sim = createBrowserSim(st);
    sim.context.initDealsEntry();
    assert.equal(sim.context.MatchResults.isCompleteContract(sim.getState().duplicate.boards[1].t1), false, 'incomplete legacy record not complete');
    assert.equal(sim.context.MatchResults.isCompleteContract(sim.getState().duplicate.boards[1].t2), true, 'legacy PASS record remains valid');
    assert.equal(sim.context.MatchResults.isCompleteContract(sim.getState().duplicate.boards[2].t1), true, 'valid legacy record remains valid');

    // Verify real renderMatchQr('results') from match-details.js exports only complete contracts
    sim.getNode('md-qr-visual');
    sim.getNode('md-qr-text');
    sim.getNode('md-import-status');
    sim.context.renderMatchQr('results');
    const exported = JSON.parse(sim.getNode('md-qr-text').value);
    assert.equal(exported.kind, 'results');
    const exportedBoards = exported.results.map(r => r.board);
    assert.ok(!exportedBoards.includes(1), 'board 1 incomplete t1 contract must NOT be exported');
    assert.ok(exportedBoards.includes(2), 'board 2 complete t1 contract must be exported');
    assert.ok(exported.results.every(r => sim.context.MatchResults.isCompleteContract(r.contract)), 'every exported contract satisfies isCompleteContract');

    // Board indicators / summary table must show '—' for incomplete board 1 and score for complete board 2
    sim.getNode('md-board-status-table');
    sim.context.renderBoardStatusTable();
    const tableHtml = sim.getNode('md-board-status-table').innerHTML;
    assert.ok(tableHtml.includes('2♥'), 'complete board 2 appears in status table');
    const rows = tableHtml.split('</tr>');
    const board1Row = rows.find(r => r.includes('<span>1 (')) || '';
    const board1Cells = board1Row.split('</td>');
    assert.ok(board1Cells.some(c => c.includes('table-result-cell">—')), 'board 1 incomplete t1 renders as dash in status table');

    console.log('✓ legacy incomplete records excluded from QR export and status table, valid records kept');
  }

  // 10: Entry screen initialization updates persisted UI markers through applyStateChange
  {
    const st = freshState();
    st.ui = { lang: 'pl', currentBoard: 1, lastActiveMode: 'milton' };
    const sim = createBrowserSim(st);
    sim.context.initDealsEntry();

    const saved = JSON.parse(sim.storage.get('bridge-counter-v2'));
    assert.equal(saved.ui.lastActiveMode, 'duplicate', 'lastActiveMode is persisted');
    assert.equal(saved.ui.matchDataVisible, false, 'matchDataVisible is normalized and persisted');
    assert.equal(saved.ui.lastEntryBoard, 1, 'lastEntryBoard is initialized and persisted');

    const failed = createBrowserSim(st);
    failed.setFailStorage(true);
    failed.context.initDealsEntry();
    assert.equal(failed.getState().ui.lastActiveMode, 'milton', 'marker-only save failure does not mutate in-memory state');
    assert.equal(failed.getNode('deals-entry').style.display, 'block', 'marker-only save failure does not block entry screen setup');

    console.log('✓ entry screen initialization persists UI markers transactionally');
  }

  // 11: Current board normalizes on load, while reading it never mutates state
  {
    const st = freshState();
    st.ui.currentBoard = 9;
    const loaded = createBrowserSim(st);
    assert.equal(loaded.getState().ui.currentBoard, 4, 'loaded currentBoard is clamped to boardsCount');

    const sim = createBrowserSim(freshState());
    const state = sim.getState();
    state.ui.currentBoard = 99;
    const before = JSON.stringify(state);
    const storedBefore = sim.storage.get('bridge-counter-v2');
    assert.equal(sim.context.getCurrentBoard(), 4, 'getter still returns the clamped board');
    assert.equal(JSON.stringify(sim.getState()), before, 'getter does not mutate state');
    assert.equal(sim.storage.get('bridge-counter-v2'), storedBefore, 'getter does not save state');

    console.log('✓ current board is normalized on load without mutating on read');
  }

  // 12: Failed home -> duplicate transition prevents entry-screen initialization
  {
    const st = freshState();
    st.mode = 'home';
    st.ui = { lang: 'pl', currentBoard: 1, lastActiveMode: 'milton' };
    const sim = createBrowserSim(st);
    sim.setFailStorage(true);
    sim.context.initDealsEntry();

    assert.equal(sim.getState().mode, 'home', 'mode remains home after failed transition');
    assert.equal(sim.getState().ui.lastActiveMode, 'milton', 'failed transition rolls back UI markers');
    assert.equal(sim.getNode('match-name').textContent, '', 'entry UI is not initialized after failed transition');

    console.log('✓ failed home to duplicate transition prevents entry-screen initialization');
  }

  // 13: Initialization skips saving when all target fields already match
  {
    const st = freshState();
    st.ui = {
      lang: 'pl',
      currentBoard: 1,
      lastActiveMode: 'duplicate',
      matchDataVisible: false,
      lastEntryBoard: 1,
    };
    const sim = createBrowserSim(st);
    sim.resetStorageWriteCount();
    sim.context.initDealsEntry();

    assert.equal(sim.getStorageWriteCount(), 0, 'initialization does not save when target state is already current');
    assert.equal(sim.getState().mode, 'duplicate', 'mode remains duplicate');
    assert.notEqual(sim.getNode('match-name').textContent, '', 'entry UI still initializes without saving');

    console.log('✓ entry-screen initialization skips saving when state is already normalized');
  }
}

runTests();
console.log('Deals entry all-or-nothing tests passed.');
