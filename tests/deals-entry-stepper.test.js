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
  },
  getSelectedValue(groupId) { return selections.get(groupId) || ''; },
  getCurrentBoard() { return 1; },
  contractToScore: scoring.contractToScore,
  state: { ui: { lang: 'pl' } },
};

vm.runInNewContext(
  fs.readFileSync(path.join(__dirname, '..', 'js', 'i18n.js'), 'utf8') + '\n' +
  fs.readFileSync(path.join(__dirname, '..', 'js', 'deals-entry.js'), 'utf8'),
  context,
);

context.setEntryResult('=');
assert.equal(nodes.get('entry-result').value, '=', 'result defaults to made');
context.changeEntryResult(-1);
assert.equal(nodes.get('entry-result').value, '-1', 'minus steps to one undertrick');
assert.equal(nodes.get('entry-result-display').textContent, '-1');
context.changeEntryResult(1);
assert.equal(nodes.get('entry-result').value, '=', 'plus returns to made');

for (let step = 0; step < 7; step++) context.changeEntryResult(1);
assert.equal(nodes.get('entry-result').value, '+6', 'stepper keeps the existing overtrick limit');
assert.equal(nodes.get('entry-result-up').disabled, true, 'plus disables at the maximum');
for (let step = 0; step < 19; step++) context.changeEntryResult(-1);
assert.equal(nodes.get('entry-result').value, '-13', 'stepper matches the Milton undertrick limit');
assert.equal(nodes.get('entry-result-down').disabled, true, 'minus disables at the minimum');

selections.set('entry-level-group', '');
assert.equal(context.contractFromForm().result, '', 'empty levels do not save a result');
selections.set('entry-level-group', '4');
selections.set('entry-strain-group', 'H');
selections.set('entry-dbl-group', 'X');
selections.set('entry-decl-group', 'S');
context.setEntryResult('+2');
assert.deepEqual(
  JSON.parse(JSON.stringify(context.contractFromForm())),
  { level: '4', strain: 'H', dbl: 'X', decl: 'S', result: '+2' },
  'selected result and contract details are read for saving',
);
selections.set('entry-level-group', 'PASS');
assert.equal(context.contractFromForm().result, '', 'PASS does not save a trick result');

selections.set('entry-level-group', '4');
selections.set('entry-strain-group', 'H');
selections.set('entry-dbl-group', '');
selections.set('entry-decl-group', 'S');
context.setEntryResult('+1');
context.showConfirmation();
assert.equal(nodes.get('confirm-contract-main').textContent, '4♥', 'confirmation displays the contract clearly');
assert.equal(nodes.get('confirm-contract-detail').textContent, 'S · wziął +1', 'confirmation displays declarer and tricks');
assert.equal(nodes.get('confirm-score-value').textContent, '+450', 'confirmation displays the score for the NS declarer side');
assert.equal(nodes.get('entry-confirm-dialog').open, true, 'confirmation dialog opens');

selections.set('entry-decl-group', 'W');
context.showConfirmation();
assert.equal(nodes.get('confirm-score-value').textContent, '+450', 'EW declarer side receives a positive score');

selections.set('entry-decl-group', 'S');
context.setEntryResult('-1');
context.showConfirmation();
assert.equal(nodes.get('confirm-score-value').textContent, '-50', 'undertrick penalty is negative for declarer side');

console.log('Duplicate deal-entry stepper and confirmation summary passed.');
