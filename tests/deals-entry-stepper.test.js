'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const scoring = require(path.join(__dirname, '..', 'scoring.js'));

function createHarness() {
  const nodes = new Map();
  const selections = new Map();
  const storage = new Map();

  function getNode(id) {
    if (!nodes.has(id)) {
      nodes.set(id, {
        id,
        value: id === 'entry-result' ? '=' : '',
        textContent: '',
        hidden: id === 'entry-confirm-dialog',
        open: false,
        disabled: false,
        className: '',
        innerHTML: '',
        style: {},
        dataset: {},
        children: [],
        classList: {
          _set: new Set(),
          add(c) { this._set.add(c); },
          remove(c) { this._set.delete(c); },
          toggle(c, force) {
            if (force === undefined) {
              if (this._set.has(c)) this._set.delete(c);
              else this._set.add(c);
            } else if (force) this._set.add(c);
            else this._set.delete(c);
          },
          contains(c) { return this._set.has(c); },
        },
        _listeners: {},
        addEventListener(type, fn) {
          (this._listeners[type] ||= []).push(fn);
        },
        dispatch(type, ev = {}) {
          for (const fn of (this._listeners[type] || [])) fn({ preventDefault() {}, target: this, ...ev });
        },
        querySelector(sel) {
          if (sel === '.choice.selected' || sel.endsWith(' .choice.selected')) {
            const groupId = id || sel.match(/#([a-z-]+)/)?.[1];
            const val = selections.get(groupId);
            if (!val) return null;
            return makeChoiceBtn(groupId, val, true);
          }
          return null;
        },
        querySelectorAll(sel) {
          if (sel === '.choice') {
            return getGroupValues(id).map(v => makeChoiceBtn(id, v, selections.get(id) === v));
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

  const groupValuesMap = {
    'entry-level-group': ['PASS', '1', '2', '3', '4', '5', '6', '7'],
    'entry-strain-group': ['C', 'D', 'H', 'S', 'NT'],
    'entry-dbl-group': ['', 'X', 'XX'],
    'entry-decl-group': ['N', 'E', 'S', 'W'],
  };
  function getGroupValues(id) { return groupValuesMap[id] || []; }

  function makeChoiceBtn(groupId, value, selected) {
    return {
      dataset: { value },
      _selected: selected,
      classList: {
        contains(c) { return c === 'selected' ? selected : false; },
        toggle() {},
      },
    };
  }

  const documentMock = {
    _listeners: {},
    addEventListener(type, fn) { (this._listeners[type] ||= []).push(fn); },
    getElementById(id) { return getNode(id); },
    querySelectorAll(sel) {
      if (sel.includes('level-group') || sel.includes('strain-group') || sel.includes('dbl-group') || sel.includes('decl-group')) {
        return ['entry-level-group', 'entry-strain-group', 'entry-dbl-group', 'entry-decl-group']
          .map(id => getNode(id));
      }
      return [];
    },
    querySelector(sel) {
      const m = sel.match(/#(entry-[a-z-]+-group) \.choice\.selected/);
      if (m) {
        const groupId = m[1];
        const val = selections.get(groupId) || '';
        return val !== '' ? { dataset: { value: val } } : null;
      }
      return null;
    },
  };

  const context = {
    console,
    setTimeout,
    clearTimeout,
    localStorage: {
      getItem(k) { return storage.has(k) ? storage.get(k) : null; },
      setItem(k, v) { storage.set(k, String(v)); },
      removeItem(k) { storage.delete(k); },
    },
    location: { href: '' },
    window: { location: { href: '' } },
    navigator: {},
    document: documentMock,
    ...scoring,
  };
  context.globalThis = context;
  vm.createContext(context);

  const run = (file) => vm.runInContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), context, { filename: file });
  run('js/app.js');
  run('js/i18n.js');
  run('js/match-results.js');
  run('js/deals-entry.js');

  return { context, getNode, selections, storage, getGroupValues };
}

const h = createHarness();
const { context, getNode, selections } = h;

// Defaults
context.setEntryResult('=');
assert.equal(getNode('entry-result').value, '=', 'result defaults to made');
context.changeEntryResult(-1);
assert.equal(getNode('entry-result').value, '-1', 'minus steps to one undertrick');
assert.equal(getNode('entry-result-display').textContent, '-1');
context.changeEntryResult(1);
assert.equal(getNode('entry-result').value, '=', 'plus returns to made');

for (let step = 0; step < 10; step++) context.changeEntryResult(1);
assert.equal(getNode('entry-result').value, '+6', 'stepper keeps the existing overtrick limit');
assert.equal(getNode('entry-result-up').disabled, true, 'plus disables at the maximum');
for (let step = 0; step < 30; step++) context.changeEntryResult(-1);
assert.equal(getNode('entry-result').value, '-13', 'stepper matches the Milton undertrick limit');
assert.equal(getNode('entry-result-down').disabled, true, 'minus disables at the minimum');

selections.set('entry-level-group', '');
assert.equal(context.contractFromForm().level, '', 'empty level is not saved as level');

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
assert.equal(context.contractFromForm().level, 'PASS', 'PASS level is read');

selections.set('entry-level-group', '4');
selections.set('entry-strain-group', 'H');
selections.set('entry-dbl-group', '');
selections.set('entry-decl-group', 'S');
context.setEntryResult('+1');
context.showConfirmation();
assert.equal(getNode('confirm-contract-main').textContent, '4♥', 'confirmation displays the contract clearly');
assert.equal(getNode('confirm-contract-detail').textContent, 'S · wziął +1', 'confirmation displays declarer and tricks');
assert.equal(getNode('confirm-score-value').textContent, '+450', 'confirmation displays the score for the NS declarer side');
assert.equal(getNode('entry-confirm-dialog').open, true, 'confirmation dialog opens');

selections.set('entry-decl-group', 'W');
context.showConfirmation();
assert.equal(getNode('confirm-score-value').textContent, '+450', 'EW declarer side receives a positive score');

selections.set('entry-decl-group', 'S');
context.setEntryResult('-1');
context.showConfirmation();
assert.equal(getNode('confirm-score-value').textContent, '-50', 'undertrick penalty is negative for declarer side');

console.log('Duplicate deal-entry stepper and confirmation summary passed.');
