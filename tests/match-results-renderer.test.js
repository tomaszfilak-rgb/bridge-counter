'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const scoring = require(path.join(__dirname, '..', 'scoring.js'));

const container = { innerHTML: '' };
const context = {
  document: { addEventListener() {} },
  state: {
    ui: { lang: 'en' },
    duplicate: {
      boardsCount: 17,
      teamA: 'Team A',
      teamB: 'Team B',
      boards: {
        1: {
          t1: { level: '3', strain: 'NT', dbl: '', decl: 'N', result: '=' },
          t2: { level: '3', strain: 'NT', dbl: '', decl: 'N', result: '-1' },
        },
        2: {
          t1: { level: 'PASS', strain: '', dbl: '', decl: '', result: '' },
          t2: { level: 'PASS', strain: '', dbl: '', decl: '', result: '' },
        },
      },
    },
  },
  el(id) {
    return id === 'md-board-status-table' ? container : null;
  },
  isCompleteContract(c) { return c && !!c.level; },
  emptyContract() {
    return { level: '', strain: '', dbl: '', decl: '', result: '' };
  },
  esc(value) {
    return String(value ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');
  },
  ...scoring,
};

vm.runInNewContext(
  fs.readFileSync(path.join(__dirname, '..', 'js', 'i18n.js'), 'utf8') + '\n' +
  fs.readFileSync(path.join(__dirname, '..', 'js', 'match-results.js'), 'utf8') + '\n' +
  fs.readFileSync(path.join(__dirname, '..', 'js', 'match-details.js'), 'utf8'),
  context,
);
vm.runInNewContext('renderBoardStatusTable()', context);

const html = container.innerHTML;
const header = html.match(/<thead>([\s\S]*?)<\/thead>/)?.[1] || '';
assert.equal((header.match(/<th\b/g) || []).length, 5, 'table has five columns');
assert.match(html, /1 \(None\)/);
assert.match(html, /2 \(NS\)/);
assert.match(html, /3 \(EW\)/);
assert.match(html, /4 \(Both\)/);
assert.match(html, /5 \(NS\)/);
assert.match(html, /8 \(None\)/);
assert.match(html, /16 \(EW\)/);
assert.match(html, /17 \(None\)/);
assert.match(html, /Dealer N/);
assert.match(html, /3NT N · 9 · \+400/);
assert.match(html, /PASS · — · 0 · 0/);
assert.match(html, /class="team-imp-cell team-a-imp">10<\/td>/);
assert.match(html, /class="team-imp-cell team-b-imp">0<\/td>/);
assert.match(
  html,
  /class="results-total-row"[\s\S]*?>Total IMP[\s\S]*?>10<\/td>[\s\S]*?>0<\/td>/,
);
assert.doesNotMatch(html, /class="match-result-card/);

console.log('Duplicate results renderer: passed');
