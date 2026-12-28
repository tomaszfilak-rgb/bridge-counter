'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const nodes = new Map([
  ['entry-result', { value: '=' }],
  ['entry-result-display', { textContent: '=' }],
  ['entry-result-down', { disabled: false }],
  ['entry-result-up', { disabled: false }],
]);
const selections = new Map();
const context = {
  document: {
    addEventListener() {},
    getElementById(id) { return nodes.get(id) || null; },
  },
  getSelectedValue(groupId) { return selections.get(groupId) || ''; },
};

vm.runInNewContext(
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

console.log('Duplicate deal-entry result stepper: defaults, bounds, and saved contract values passed.');
