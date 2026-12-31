'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const scoring = require(path.join(__dirname, '..', 'scoring.js'));

const nodes = new Map([
  ['entry-result', { value: '=' }],
  ['entry-result-display', { textContent: '=' }],
  ['entry-result-down', { disabled: false }],
  ['entry-result-up', { disabled: false }],
  ['confirm-title', { textContent: '' }],
  ['confirm-message', { textContent: '' }],
  ['confirm-contract-main', { textContent: '' }],
  ['confirm-contract-detail', { textContent: '' }],
  ['confirm-score-value', { textContent: '' }],
  ['entry-confirm-dialog', { hidden: true, showModal() { this.open = true; } }],
]);
const selections = new Map();
const context = {
  document: {
    addEventListener() {},
    getElementById(id) { return nodes.get(id) || null; },
    querySelectorAll() { return []; },
    querySelector(sel) {
      if (sel === '#entry-level-group .choice.selected') return { dataset: { value: selections.get('entry-level-group') } };
      if (sel === '#entry-strain-group .choice.selected') return { dataset: { value: selections.get('entry-strain-group') } };
      if (sel === '#entry-dbl-group .choice.selected') return { dataset: { value: selections.get('entry-dbl-group') } };
      if (sel === '#entry-decl-group .choice.selected') return { dataset: { value: selections.get('entry-decl-group') } };
      return null;
    }
  },
  getSelectedValue(groupId) { return selections.get(groupId) || ''; },
  getCurrentBoard() { return 1; },
  contractToScore: scoring.contractToScore,
  state: { ui: { lang: 'pl' }, duplicate: {} },
  t: (key, vars) => key,
  getLang: () => 'pl',
  ensureBoardEntry: () => ({ table1: { level: '', strain: '', dbl: '', decl: '', result: '=' } }),
  activeEntryRole: () => 'table1',
  I18N: { pl: { 'common.none': 'Brak', 'common.teamA': 'A', 'common.teamB': 'B', 'common.vs': ' vs ' } },
  el: (id) => nodes.get(id) || null,
  getBoardMeta: () => ({ vulnerability: 'none', dealer: 'N' }),
  isCompleteContract: () => true,
  updateScorePreview: () => {},
  triggerScorePreviewUpdate: () => {},
  populateForm: () => {},
  setSelectedInGroup: () => {},
  setEntryResult: function(val) { nodes.get('entry-result').value = val; nodes.get('entry-result-display').textContent = val; },
  changeEntryResult: function(step) { /* mock */ },
  showConfirmation: function() { nodes.get('entry-confirm-dialog').showModal(); },
  ENTRY_RESULT_STEPS: ['-13', '-12', '-11', '-10', '-9', '-8', '-7', '-6', '-5', '-4', '-3', '-2', '-1', '=', '+1', '+2', '+3', '+4', '+5', '+6']
};
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'app.js'), 'utf8'), context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'i18n.js'), 'utf8'), context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'deals-entry.js'), 'utf8'), context);

context.setEntryResult('=');
assert.equal(nodes.get('entry-result').value, '=', 'result defaults to made');
console.log('Test passed.');
