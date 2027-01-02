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
    dataset: {},
    disabled: false,
    textContent: '',
    innerHTML: '',
    className: '',
    attributes: {},
    setAttribute(name, value) { this.attributes[name] = value; },
    listeners: {},
    children: [],
    classList: {
      add(name) { classes.add(name); },
      remove(name) { classes.delete(name); },
      toggle(name, force) {
        if (force) classes.add(name);
        else classes.delete(name);
        return classes.has(name);
      },
      contains(name) { return classes.has(name); },
    },
    select() { this.selected = true; },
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
      nodes.get('milton-register-result').value = '=';
    },
    focus() {},
  };
}

const nodes = new Map();
function createDialogNode() {
  const node = createNode('milton-register-confirm');
  node.hidden = true;
  node.open = false;
  node.showModal = function () { this.open = true; };
  node.close = function () { this.open = false; };
  return node;
}
function createChoiceGroup(id, inputId, values) {
  const group = createNode(id);
  group.dataset.input = inputId;
  group.buttons = values.map((value) => {
    const button = createNode();
    button.dataset.value = value;
    return button;
  });
  group.querySelectorAll = () => group.buttons;
  group.clickValue = (value) => {
    const button = group.buttons.find((candidate) => candidate.dataset.value === value);
    assert.ok(button, `${id} has a ${value} button`);
    button.listeners.click();
  };
  group.selectedValues = () => group.buttons
    .filter((button) => button.classList.contains('selected'))
    .map((button) => button.dataset.value);
  return group;
}

function setup(initialState) {
  nodes.clear();
  for (const id of [
    'home-link', 'milton-ns-name', 'milton-ew-name', 'milton-tbody',
    'milton-board-prev', 'milton-board-next', 'milton-board-status',
    'milton-register-title', 'milton-register-desc', 'milton-register-submit',
    'milton-share-results', 'milton-share-dialog', 'milton-share-text',
    'milton-share-status', 'milton-share-copy', 'milton-share-close',
    'milton-total-count', 'milton-name-ns', 'milton-name-ew', 'milton-imp-ns',
    'milton-imp-ew', 'milton-played-count', 'milton-diff-line', 'milton-ref-body',
    'milton-vulnerability', 'milton-dealer', 'milton-board-number',
    'milton-board-status-icon', 'milton-board-status-icon-use',
    'milton-register-form', 'milton-register-hcp', 'milton-register-level',
    'milton-register-strain', 'milton-register-dbl', 'milton-register-decl',
    'milton-register-result', 'milton-register-result-display', 'milton-register-result-down',
    'milton-register-result-up', 'milton-register-status', 'milton-register-contract-details',
    'confirm-title', 'confirm-close', 'confirm-message', 'confirm-contract',
    'confirm-contract-main', 'confirm-contract-detail', 'confirm-score',
    'confirm-score-label', 'confirm-score-value', 'confirm-hcp-value', 'confirm-expected-value',
    'confirm-nsimp-value', 'confirm-ewimp-value', 'confirm-reject', 'confirm-accept',
    'milton-navigation-discard', 'milton-navigation-cancel', 'milton-navigation-close',
    'milton-edit-saved-message', 'milton-edit-saved-close', 'milton-edit-saved-continue',
  ]) nodes.set(id, createNode(id));
  nodes.set('milton-register-confirm', createDialogNode());
  nodes.set('milton-navigation-confirm', createDialogNode());
  nodes.set('milton-edit-saved-warning', createDialogNode());
  nodes.get('milton-register-result').value = '=';
  nodes.get('milton-register-contract-details').hidden = true;
  nodes.set('milton-register-level-group', createChoiceGroup(
    'milton-register-level-group',
    'milton-register-level',
    ['PASS', '1', '2', '3', '4', '5', '6', '7'],
  ));
  nodes.set('milton-register-strain-group', createChoiceGroup(
    'milton-register-strain-group',
    'milton-register-strain',
    ['C', 'D', 'H', 'S', 'NT'],
  ));
  nodes.set('milton-register-dbl-group', createChoiceGroup(
    'milton-register-dbl-group',
    'milton-register-dbl',
    ['', 'X', 'XX'],
  ));
  nodes.set('milton-register-decl-group', createChoiceGroup(
    'milton-register-decl-group',
    'milton-register-decl',
    ['N', 'E', 'S', 'W'],
  ));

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
    documentElement: { lang: 'pl' },
    querySelector() { return null; },
    querySelectorAll() { return []; },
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
    ensureMiltonBoardEntry(board, target) {
      if (!target.milton.boards) target.milton.boards = {};
      if (!target.milton.boards[board]) target.milton.boards[board] = { hcp: '', ...context.emptyContract() };
      return target.milton.boards[board];
    },
    saveState(candidate) { persisted = JSON.stringify(candidate || context.state); return true; },
    applyStateChange(updater) {
      const previous = context.state;
      const candidate = JSON.parse(JSON.stringify(previous));
      updater(candidate);
      if (!context.saveState(candidate)) {
        context.state = previous;
        return false;
      }
      context.state = candidate;
      return true;
    },
    uid(prefix) { return `${prefix}-test`; },
    scoreClass: scoring.scoreClass || ((value) => value > 0 ? 'score-positive' : value < 0 ? 'score-negative' : value === 0 ? 'score-zero' : ''),
    esc(value) { return String(value ?? '').replace(/[&<>"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]); },
    fmtSigned: (value) => value === null || value === undefined ? '—' : `${value > 0 ? '+' : ''}${value}`,
    fmtScore: (value) => value === null || value === undefined ? '—' : value,
    clampInt: (value, min, max, fallback) => Math.max(min, Math.min(max, Math.round(Number(value) || fallback))),
    Date,
  };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'i18n.js'), 'utf8'), context);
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

function submitDeal(context, { hcp = '24', level = '1', strain = 'NT', dbl = '', decl = 'N', result = '=' } = {}, { accept = true } = {}) {
  nodes.get('milton-register-hcp').value = hcp;
  nodes.get('milton-register-level-group').clickValue(level);
  if (level !== 'PASS') {
    nodes.get('milton-register-strain-group').clickValue(strain);
    nodes.get('milton-register-dbl-group').clickValue(dbl);
    nodes.get('milton-register-decl-group').clickValue(decl);
  }
  const resultValues = [
    '-13', '-12', '-11', '-10', '-9', '-8', '-7', '-6', '-5', '-4', '-3', '-2', '-1',
    '=', '+1', '+2', '+3', '+4', '+5', '+6',
  ];
  while (nodes.get('milton-register-result').value !== result) {
    const currentIndex = resultValues.indexOf(nodes.get('milton-register-result').value);
    const targetIndex = resultValues.indexOf(result);
    assert.notEqual(targetIndex, -1, `result ${result} is supported`);
    nodes.get(currentIndex < targetIndex ? 'milton-register-result-up' : 'milton-register-result-down')
      .listeners.click();
  }
  nodes.get('milton-register-form').listeners.submit({ preventDefault() {} });
  if (accept) {
    nodes.get('confirm-accept').listeners.click();
  }
}

const initialState = {
  deviceId: 'device-test',
  mode: 'milton',
  ui: { lang: 'en' },
  milton: { nsName: 'NS', ewName: 'EW', boards: emptyLegacyBoards(8) },
};

const app = setup(initialState);
const { context } = app;
function assertMiltonDealInfo(board) {
  const { vulnerability, dealer } = scoring.getBoardMeta(board);
  const vulnerabilityLabels = { none: '-', NS: 'NS', EW: 'EW', both: 'NS / EW' };
  assert.equal(nodes.get('milton-vulnerability').textContent, vulnerabilityLabels[vulnerability]);
  assert.equal(nodes.get('milton-vulnerability').className, `badge-vul ${scoring.VUL_CLASSES[vulnerability]}`);
  assert.equal(nodes.get('milton-dealer').textContent, dealer);
  assert.equal(nodes.get('milton-board-number').textContent, `Board ${board}`);
}
assertMiltonDealInfo(1);
context.state.milton.boardsCount = 8;
context.updateMiltonDealInfo(1);
assert.equal(nodes.get('milton-board-number').textContent, 'Board 1', 'navigation shows only the current board when a count is configured');
context.state.ui.lang = 'pl';
context.updateMiltonDealInfo(1);
assert.equal(nodes.get('milton-board-number').textContent, 'Rozd. 1', 'Polish navigation shows only the current board');
context.state.ui.lang = 'en';
delete context.state.milton.boardsCount;
context.updateMiltonDealInfo(1);
assert.equal(nodes.get('milton-board-number').textContent, 'Board 1', 'navigation without a board count keeps the board label');
context.state.ui.lang = 'pl';
context.updateMiltonDealInfo(1);
assert.equal(nodes.get('milton-board-number').textContent, 'Rozd. 1', 'Polish fallback board label is compact');
context.state.ui.lang = 'en';
for (const board of [2, 3, 4]) {
  context.updateMiltonDealInfo(board);
  assertMiltonDealInfo(board);
}
context.updateMiltonDealInfo(1);
assert.equal(nodes.get('milton-board-status').textContent, 'Not saved', 'empty current deal is marked not saved');
assert.equal(nodes.get('milton-board-status-icon-use').attributes.href, '#i-cards', 'unsaved status uses the circular card icon');
assert.equal(nodes.get('milton-board-prev').disabled, true, 'previous navigation is disabled at the first deal');
assert.equal(nodes.get('milton-board-next').disabled, true, 'next navigation is disabled at the only available deal');
assert.equal(nodes.get('milton-register-result').value, '=', 'trick result defaults to made');
assert.equal(nodes.get('milton-register-result-display').textContent, '=', 'default result is displayed');
nodes.get('milton-register-result-down').listeners.click();
assert.equal(nodes.get('milton-register-result').value, '-1', 'minus button steps down one trick');
nodes.get('milton-register-result-up').listeners.click();
assert.equal(nodes.get('milton-register-result').value, '=', 'plus button returns to made');
for (let step = 0; step < 6; step++) nodes.get('milton-register-result-up').listeners.click();
assert.equal(nodes.get('milton-register-result').value, '+6', 'plus button reaches the overtrick limit');
assert.equal(nodes.get('milton-register-result-up').disabled, true, 'plus button disables at the maximum');
for (let step = 0; step < 19; step++) nodes.get('milton-register-result-down').listeners.click();
assert.equal(nodes.get('milton-register-result').value, '-13', 'minus button reaches the undertrick limit');
assert.equal(nodes.get('milton-register-result-down').disabled, true, 'minus button disables at the minimum');
for (let step = 0; step < 13; step++) nodes.get('milton-register-result-up').listeners.click();
assert.equal(nodes.get('milton-register-result').value, '=', 'trick result can return to made');
const levelGroup = nodes.get('milton-register-level-group');
levelGroup.clickValue('1');
levelGroup.clickValue('4');
assert.deepEqual(levelGroup.selectedValues(), ['4'], 'only one contract level remains selected');
assert.equal(nodes.get('milton-register-level').value, '4', 'level button updates the saved value');
assert.equal(nodes.get('milton-register-contract-details').hidden, false, 'numbered level shows contract details');
nodes.get('milton-register-strain-group').clickValue('H');
nodes.get('milton-register-strain-group').clickValue('S');
assert.deepEqual(nodes.get('milton-register-strain-group').selectedValues(), ['S'], 'only one strain remains selected');
nodes.get('milton-register-dbl-group').clickValue('X');
nodes.get('milton-register-dbl-group').clickValue('XX');
assert.deepEqual(nodes.get('milton-register-dbl-group').selectedValues(), ['XX'], 'only one double option remains selected');
nodes.get('milton-register-decl-group').clickValue('E');
nodes.get('milton-register-decl-group').clickValue('W');
assert.deepEqual(nodes.get('milton-register-decl-group').selectedValues(), ['W'], 'only one declarer remains selected');
nodes.get('milton-register-result').value = '=';
levelGroup.clickValue('PASS');
assert.deepEqual(levelGroup.selectedValues(), ['PASS'], 'PASS is selected');
assert.equal(nodes.get('milton-register-contract-details').hidden, true, 'PASS hides contract details');
for (const [groupId, valueId] of [
  ['milton-register-strain-group', 'milton-register-strain'],
  ['milton-register-dbl-group', 'milton-register-dbl'],
  ['milton-register-decl-group', 'milton-register-decl'],
]) {
  assert.deepEqual(nodes.get(groupId).selectedValues(), [], `${groupId} selection clears for PASS`);
  assert.equal(nodes.get(valueId).value, '', `${valueId} clears for PASS`);
}
assert.equal(nodes.get('milton-register-result').value, '=', 'result remains at its default for PASS');
let writesBeforeInvalid = JSON.stringify(context.state);
submitDeal(context, { hcp: '41' });
assert.equal(JSON.stringify(context.state), writesBeforeInvalid, 'invalid HCP must not persist a deal');

submitDeal(context, { level: '4', strain: 'H', dbl: 'X', decl: 'S', result: '=' });
assertMiltonDealInfo(2);
assert.equal(nodes.get('milton-register-hcp').value, '', 'successful registration clears the form for the next deal');
submitDeal(context, { level: '2', strain: 'S', dbl: 'XX', decl: 'W', result: '+1' });
assertMiltonDealInfo(3);
for (let board = 3; board < 20; board++) {
  submitDeal(context);
  assertMiltonDealInfo(board + 1);
}
submitDeal(context);
assertMiltonDealInfo(21);
const registered = context.state.milton.boards;
let expectedTotalImp = 0;
for (let board = 1; board <= 20; board++) {
  assert.equal(registered[board].hcp, '24', `deal ${board} should be saved`);
  const result = context.miltonBoardCalc(board);
  const meta = scoring.getBoardMeta(board);
  const expected = scoring.miltonExpected(24, meta.vulnerability === 'NS' || meta.vulnerability === 'both', meta.vulnerability === 'EW' || meta.vulnerability === 'both');
  const actual = scoring.contractToScore(registered[board], board);
  assert.deepEqual(JSON.parse(JSON.stringify(result.meta)), meta, `deal ${board} metadata should cycle`);
  assert.equal(result.expected, expected, `deal ${board} expected score`);
  assert.equal(result.actual, actual, `deal ${board} actual score`);
  assert.equal(result.diff, actual - expected, `deal ${board} difference`);
  assert.equal(result.nsImp, scoring.impFromDiff(actual - expected), `deal ${board} IMP`);
  expectedTotalImp += result.nsImp;
}
assert.equal(registered[1].level, '4', 'button selection saves the contract level');
assert.equal(registered[1].strain, 'H', 'button selection saves the strain');
assert.equal(registered[1].dbl, 'X', 'button selection saves X');
assert.equal(registered[1].decl, 'S', 'button selection saves the declarer');
assert.equal(registered[2].dbl, 'XX', 'button selection saves XX');
assert.equal(registered[2].decl, 'W', 'button selection saves West');
assert.equal(registered[2].result, '+1', 'stepper saves the overtrick value');
assert.equal(nodes.get('milton-played-count').textContent, 20, 'all registered deals are scored');
assert.equal(nodes.get('milton-tbody').children.length, 20, 'table renders all 20 deals');
assert.equal(nodes.get('milton-imp-ns').textContent, expectedTotalImp, 'total IMP updates on registration');
assert.equal(nodes.get('milton-imp-ew').textContent, -expectedTotalImp, 'EW total mirrors NS');
assert.equal(nodes.get('milton-register-hcp').value, '', 'next deal registration form is cleared');
assert.equal(nodes.get('milton-register-status').textContent, 'Board 20 registered.', 'success feedback names the deal');
assert.equal(nodes.get('milton-board-number').textContent, 'Board 21', 'registration advances to the next deal');
assert.equal(nodes.get('milton-board-status').textContent, 'Not saved', 'next deal is marked not saved');

const restored = setup(JSON.parse(app.persisted()));
assert.equal(restored.context.state.milton.boards[20].hcp, '24', 'deal 20 survives reload');
assert.equal(restored.context.state.milton.boards[1].dbl, 'X', 'registered X survives reload');
assert.equal(restored.context.state.milton.boards[2].dbl, 'XX', 'registered XX survives reload');
assert.equal(restored.context.state.milton.boards[2].decl, 'W', 'registered declarer survives reload');
assert.equal(restored.context.state.milton.boards[2].result, '+1', 'registered trick result survives reload');
assert.equal(nodes.get('milton-tbody').children.length, 20, 'reload renders all 20 saved deals');
submitDeal(restored.context);
assert.equal(restored.context.state.milton.boards[21].hcp, '24', 'registration continues after reload');
submitDeal(restored.context, { hcp: '20', level: 'PASS' });
assert.equal(restored.context.state.milton.boards[22].level, 'PASS', 'PASS can be registered');
assert.equal(restored.context.miltonBoardCalc(22).actual, 0, 'PASS actual score is zero');

// Confirmation popup: submitting the registration form opens the dialog first
const stateBeforePopup = JSON.stringify(restored.context.state);
submitDeal(restored.context, { hcp: '24', level: '4', strain: 'H', dbl: 'X', decl: 'S', result: '=' }, { accept: false });
assert.equal(nodes.get('milton-register-confirm').open, true, 'submitting the registration form opens the confirmation dialog');
assert.equal(nodes.get('milton-register-confirm').hidden, false, 'confirmation dialog is visible');
assert.equal(nodes.get('confirm-contract-main').textContent, '4♥X', 'dialog shows the contract');
assert.ok(nodes.get('confirm-contract-detail').textContent.includes('S'), 'dialog shows the declarer');
assert.ok(nodes.get('confirm-score-value').textContent.length > 0, 'dialog shows the score');
assert.equal(nodes.get('confirm-hcp-value').textContent, '24', 'dialog shows the PC');
assert.ok(nodes.get('confirm-expected-value').textContent.length > 0, 'dialog shows the expected NS score');
assert.ok(nodes.get('confirm-nsimp-value').textContent.length > 0, 'dialog shows the IMP NS');
assert.ok(nodes.get('confirm-ewimp-value').textContent.length > 0, 'dialog shows the IMP EW');
assert.equal(JSON.stringify(restored.context.state), stateBeforePopup, 'submit alone does not register the deal');
assert.equal(nodes.get('milton-register-hcp').value, '24', 'form values are preserved while the dialog is open');
nodes.get('confirm-reject').listeners.click();
assert.equal(nodes.get('milton-register-confirm').open, false, 'reject closes the dialog');
assert.equal(JSON.stringify(restored.context.state), stateBeforePopup, 'reject does not register the deal');
assert.equal(nodes.get('milton-register-hcp').value, '24', 'form values are preserved after reject');
submitDeal(restored.context, { hcp: '24', level: '4', strain: 'H', dbl: 'X', decl: 'S', result: '=' }, { accept: false });
nodes.get('confirm-accept').listeners.click();
assert.equal(restored.context.state.milton.boards[23].hcp, '24', 'accepted registration saves the deal');
assert.equal(restored.context.state.milton.boards[23].level, '4', 'accepted registration saves the contract level');
assert.equal(nodes.get('milton-register-hcp').value, '', 'next deal form is cleared after confirmation');
assert.equal(nodes.get('milton-register-status').textContent, 'Board 23 registered.', 'success feedback names the deal');
assert.equal(nodes.get('milton-board-number').textContent, 'Board 24', 'successful confirmation advances to the next deal');
submitDeal(restored.context, { hcp: '20', level: 'PASS' }, { accept: false });
assert.equal(nodes.get('confirm-contract-main').textContent, 'PASS', 'PASS contract is shown in the dialog');
assert.equal(nodes.get('milton-register-confirm').open, true, 'PASS submission also opens the dialog');
const stateAfterPassSubmit = JSON.stringify(restored.context.state);
nodes.get('confirm-reject').listeners.click();
assert.equal(nodes.get('milton-register-confirm').open, false, 'PASS reject closes the dialog');
assert.equal(JSON.stringify(restored.context.state), stateAfterPassSubmit, 'PASS reject does not register the deal');
assert.equal(nodes.get('milton-board-number').textContent, 'Board 24', 'cancelled confirmation does not advance');

const navigation = setup({
  deviceId: 'navigation-test',
  mode: 'milton',
  ui: { lang: 'en' },
  milton: {
    nsName: 'NS',
    ewName: 'EW',
    boards: {
      1: { hcp: '22', level: '4', strain: 'S', dbl: '', decl: 'N', result: '=' },
      2: { hcp: '23', level: '2', strain: 'H', dbl: '', decl: 'E', result: '+1' },
    },
  },
});
assert.equal(nodes.get('milton-board-number').textContent, 'Board 3', 'navigation starts at the next deal');
assert.equal(nodes.get('milton-board-status').textContent, 'Not saved', 'next deal starts with an unsaved status');
assert.equal(nodes.get('milton-board-next').disabled, true, 'right navigation is disabled at the last available deal');
nodes.get('milton-board-prev').listeners.click();
assert.equal(nodes.get('milton-board-number').textContent, 'Board 2', 'left navigation selects the previous deal');
assert.equal(nodes.get('milton-board-status').textContent, 'Saved', 'saved deal status reflects persisted data');
assert.equal(nodes.get('milton-board-status-icon-use').attributes.href, '#i-check', 'saved status uses the circular check icon');
assert.equal(nodes.get('milton-register-hcp').value, '23', 'saved deal data is loaded for editing');
assert.equal(nodes.get('milton-edit-saved-warning').open, true, 'saved deal navigation warns before editing');
assert.ok(nodes.get('milton-edit-saved-message').textContent.includes('Deal 2'), 'saved deal warning names the selected deal');
nodes.get('milton-edit-saved-continue').listeners.click();
nodes.get('milton-register-hcp').value = '24';
nodes.get('milton-register-hcp').listeners.input();
assert.equal(nodes.get('milton-board-status').textContent, 'Unsaved changes', 'editing a saved deal marks the draft unsaved');
assert.equal(nodes.get('milton-board-status-icon-use').attributes.href, '#i-alert', 'unsaved changes use the circular alert icon');
nodes.get('milton-board-next').listeners.click();
assert.equal(nodes.get('milton-navigation-confirm').open, true, 'navigation prompts before discarding an edited deal');
assert.equal(nodes.get('milton-board-number').textContent, 'Board 2', 'navigation waits while unsaved changes are pending');
assert.equal(nodes.get('milton-register-hcp').value, '24', 'draft is preserved while discard confirmation is open');
nodes.get('milton-navigation-cancel').listeners.click();
assert.equal(nodes.get('milton-board-number').textContent, 'Board 2', 'cancel keeps the current deal selected');
assert.equal(nodes.get('milton-register-hcp').value, '24', 'cancel preserves the draft');
nodes.get('milton-board-next').listeners.click();
nodes.get('milton-navigation-discard').listeners.click();
assert.equal(nodes.get('milton-board-number').textContent, 'Board 3', 'confirming discard completes navigation');
assert.equal(nodes.get('milton-register-hcp').value, '', 'discard confirmation loads the next deal without stale form values');
assert.equal(nodes.get('milton-board-status').textContent, 'Not saved', 'status changes after navigating to an unsaved deal');
nodes.get('milton-board-prev').listeners.click();
nodes.get('milton-edit-saved-continue').listeners.click();
assert.equal(nodes.get('milton-edit-saved-warning').open, false, 'saved deal warning can be dismissed');
submitDeal(navigation.context, { hcp: '24', level: '3', strain: 'NT', decl: 'N', result: '=' }, { accept: false });
assert.ok(nodes.get('confirm-message').textContent.includes('update saved deal 2'), 'editing a saved deal has an update confirmation');
nodes.get('confirm-accept').listeners.click();
assert.equal(navigation.context.state.milton.boards[2].hcp, '24', 'editing a saved deal remains possible');
assert.equal(nodes.get('milton-board-number').textContent, 'Board 2', 'saving an edit keeps the edited deal selected');
assert.equal(nodes.get('milton-board-status').textContent, 'Saved', 'saving an edit restores the saved status');
assert.equal(nodes.get('milton-edit-saved-warning').open, false, 'rendering after save does not repeat the navigation warning');

const navigationBoundaries = setup({
  deviceId: 'navigation-boundaries-test',
  mode: 'milton',
  ui: { lang: 'en' },
  milton: { nsName: 'NS', ewName: 'EW', boards: {} },
});
assert.equal(nodes.get('milton-board-prev').disabled, true, 'left navigation is disabled at deal one');
submitDeal(navigationBoundaries.context);
assert.equal(nodes.get('milton-board-number').textContent, 'Board 2', 'new registration advances from deal one');
assert.equal(nodes.get('milton-board-status').textContent, 'Not saved', 'next deal is marked not saved');
nodes.get('milton-board-prev').listeners.click();
assert.equal(nodes.get('milton-board-status').textContent, 'Saved', 'previous navigation returns to the saved deal');
nodes.get('milton-board-next').listeners.click();
assert.equal(nodes.get('milton-board-number').textContent, 'Board 2', 'right navigation selects the next deal');
assert.equal(nodes.get('milton-board-next').disabled, true, 'right navigation is disabled at the new last deal');

const failedSave = setup({
  deviceId: 'failed-save-test',
  mode: 'milton',
  ui: { lang: 'en' },
  milton: { nsName: 'NS', ewName: 'EW', boards: {} },
});
nodes.get('milton-register-hcp').value = '24';
nodes.get('milton-register-level-group').clickValue('PASS');
nodes.get('milton-register-form').listeners.submit({ preventDefault() {} });
const applyStateChange = failedSave.context.applyStateChange;
failedSave.context.applyStateChange = () => false;
nodes.get('confirm-accept').listeners.click();
failedSave.context.applyStateChange = applyStateChange;
assert.equal(nodes.get('milton-board-number').textContent, 'Board 1', 'failed save does not advance');
assert.equal(nodes.get('milton-register-hcp').value, '24', 'failed save preserves the registration draft');

console.log('Milton navigation: deal boundaries, saved status, edit warning, edit confirmation and draft discard guard passed.');

const share = setup({
  deviceId: 'share-test',
  mode: 'milton',
  ui: { lang: 'en' },
  milton: {
    nsName: 'Jan / Anna',
    ewName: 'Piotr / Maria',
    boards: {
      1: { hcp: '22', level: '4', strain: 'S', dbl: '', decl: 'N', result: '=' },
      2: { hcp: '21', level: '3', strain: 'NT', dbl: '', decl: 'E', result: '-1' },
      3: { hcp: '24', level: 'PASS', strain: '', dbl: '', decl: '', result: '' },
      4: { hcp: '23', level: '', strain: '', dbl: '', decl: '', result: '' },
    },
  },
});
const report = share.context.buildMiltonShareText();
const boardOne = share.context.miltonBoardCalc(1);
const boardTwo = share.context.miltonBoardCalc(2);
const signed = (value) => `${value > 0 ? '+' : ''}${value}`;
assert.ok(report.includes('NS: Jan / Anna'), 'share report includes the saved NS pair name');
assert.ok(report.includes('EW: Piotr / Maria'), 'share report includes the saved EW pair name');
assert.ok(report.includes(`Total: NS Jan / Anna ${signed(boardOne.nsImp + boardTwo.nsImp + share.context.miltonBoardCalc(3).nsImp)} IMP | EW Piotr / Maria ${signed(-(boardOne.nsImp + boardTwo.nsImp + share.context.miltonBoardCalc(3).nsImp))} IMP`), 'totals retain opposite NS/EW perspectives');
assert.ok(report.includes(`#1 | NS 22 HCP | ${signed(boardOne.nsImp)} IMP\n4♠ N = ${signed(boardOne.actual)}`), 'NS board uses NS HCP, IMP and declarer score');
assert.ok(report.includes(`#2 | EW 19 HCP | ${signed(boardTwo.ewImp)} IMP\n3NT E -1 ${signed(-boardTwo.actual)}`), 'EW board uses complementary HCP and EW-perspective scores');
assert.ok(report.includes('#3 | NS 24 HCP |'), 'PASS boards are included with the recorded NS HCP');
assert.ok(report.includes('\nPASS 0'), 'PASS is rendered with its zero score');
assert.ok(!report.includes('#4 |'), 'boards without a completed result are not invented in the report');
assert.ok(report.includes('\n\n#2 |'), 'boards are separated by one empty line');
nodes.get('milton-share-results').listeners.click();
assert.equal(nodes.get('milton-share-text').value, report, 'share action places generated report in the copy fallback');
assert.equal(nodes.get('milton-share-dialog').open, true, 'share action opens fallback when native share is unavailable');
nodes.get('milton-share-copy').listeners.click();
assert.equal(nodes.get('milton-share-status').textContent, 'Select the text above and copy it.', 'copy fallback explains manual copy when clipboard is unavailable');
share.context.state.ui.lang = 'pl';
const polishReport = share.context.buildMiltonShareText();
assert.ok(polishReport.includes('Suma: NS Jan / Anna'), 'Polish share report translates the total label');
assert.ok(polishReport.includes('NS 22 PC'), 'Polish share report localizes HCP units');

console.log('Milton registration: button choices, PASS, X/XX, declarers, 20+ deals, scoring, reload persistence and confirmation popup passed.');
console.log('Milton share report: localized names and totals, paired HCP/IMP perspective, contract scores, PASS and incomplete boards passed.');

const calcBefore = JSON.stringify(share.context.state);
share.context.miltonBoardCalc(1);
share.context.miltonBoardCalc(99);
assert.equal(JSON.stringify(share.context.state), calcBefore, 'calculating Milton boards must not mutate state');
assert.equal(share.context.state.milton.boards[99], undefined, 'calculation must not create missing board entries');
console.log('Milton calculations: read-only board lookups passed.');

let sharedReport;
let copiedReport;
share.context.state.ui.lang = 'en';
share.context.navigator = {
  share(payload) {
    sharedReport = payload;
    return Promise.resolve();
  },
  clipboard: {
    writeText(text) {
      copiedReport = text;
      return Promise.resolve();
    },
  },
};
Promise.all([
  share.context.shareMiltonResults(),
  share.context.copyMiltonShareText(),
]).then(() => {
  assert.equal(sharedReport.text, report, 'native sharing receives the generated report');
  assert.equal(copiedReport, report, 'clipboard receives the generated report');
  assert.equal(nodes.get('milton-share-status').textContent, 'Text copied.', 'successful clipboard copy is confirmed');
  console.log('Milton share actions: native share and clipboard copy passed.');
}).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
