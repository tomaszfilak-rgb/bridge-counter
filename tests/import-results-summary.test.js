/* Tests for Import Results Summary module */

const assert = require('assert');
const fs = require('fs');

// Mock DOM / global environment for import-results-summary.js
global.t = (key, vars) => key + (vars ? JSON.stringify(vars) : '');
global.applyTranslations = () => {};
global.showSaveFeedback = (msg) => { global.lastFeedback = msg; };
global.saveState = () => { global.savedStateCalled = true; };
global.renderOverview = () => { global.renderOverviewCalled = true; };
global.renderBoardStatusTable = () => { global.renderBoardStatusTableCalled = true; };
global.closeScan = () => { global.closeScanCalled = true; };

global.state = {
  deviceId: 'test-device',
  duplicate: {
    boardsCount: 4,
    boards: {}
  }
};

global.ensureBoardEntry = (b) => {
  if (!global.state.duplicate.boards[b]) {
    global.state.duplicate.boards[b] = {};
  }
};

// Mock DOM elements and document methods with complete container helpers
const elements = {};
global.document = {
  body: {
    classList: {
      add: () => {},
      remove: () => {}
    }
  },
  getElementById: (id) => {
    if (!elements[id]) {
      const containerObj = {
        hidden: true,
        innerHTML: '',
        textContent: '',
        disabled: false,
        dataset: {},
        appendChild: function(child) {
          if (!this.children) this.children = [];
          this.children.push(child);
        }
      };
      elements[id] = containerObj;
    }
    return elements[id];
  },
  createElement: (tag) => ({
    className: '',
    dataset: {},
    innerHTML: '',
    addEventListener: () => {},
    appendChild: function(child) {
      if (!this.children) this.children = [];
      this.children.push(child);
    }
  }),
  querySelectorAll: () => [],
  addEventListener: () => {}
};
global.window = {};
global.navigator = {};

// Load and evaluate js/import-results-summary.js in this context
const summaryCode = fs.readFileSync('./js/import-results-summary.js', 'utf8');
eval(summaryCode);

console.log('Running robust import results summary tests...');

// Test 1: handleSavePackage() with actual function execution, saveState(), render functions, and conflict/identical/new handling
function testHandleSavePackageExecution() {
  global.savedStateCalled = false;
  global.renderOverviewCalled = false;
  global.renderBoardStatusTableCalled = false;
  global.lastFeedback = null;

  global.state = {
    deviceId: 'test-device',
    duplicate: {
      boardsCount: 3,
      boards: {
        1: { t2: { level: '3', strain: 'NT', dbl: '', decl: 'N', result: '+1', updatedAt: '2025-01-01', deviceId: 'd1' } }, // Identical
        2: { t2: { level: '2', strain: 'S', dbl: '', decl: 'E', result: '-1', updatedAt: '2025-01-01', deviceId: 'd1' } }  // Conflict
      }
    }
  };

  showImportResultsSummary({
    matchId: 'match-1',
    tableId: 't2',
    results: [
      { board: 1, contract: { level: '3', strain: 'NT', dbl: '', decl: 'N', result: '+1', updatedAt: '2026-01-01', deviceId: 'd2' } }, // Identical
      { board: 2, contract: { level: '4', strain: 'H', dbl: '', decl: 'S', result: '+1', updatedAt: '2026-01-01', deviceId: 'd2' } }, // Conflict -> should overwrite
      { board: 3, contract: { level: '1', strain: 'C', dbl: '', decl: 'W', result: '=', updatedAt: '2026-01-01', deviceId: 'd2' } }   // New -> should add
    ]
  });

  try {
    handleSavePackage();
  } catch (err) {
    console.error('Error in handleSavePackage:', err);
    throw err;
  }

  assert.strictEqual(global.savedStateCalled, true, 'saveState() must be called');
  assert.strictEqual(global.renderOverviewCalled, true, 'renderOverview() must be called');
  assert.strictEqual(global.renderBoardStatusTableCalled, true, 'renderBoardStatusTable() must be called');

  assert.strictEqual(global.state.duplicate.boards[1].t2.updatedAt, '2025-01-01', 'Board 1 (identical) must not be overwritten');
  assert.strictEqual(global.state.duplicate.boards[2].t2.result, '+1', 'Board 2 (conflict) must be overwritten');
  assert.strictEqual(global.state.duplicate.boards[2].t2.updatedAt, '2026-01-01', 'Board 2 timestamp must be updated');
  assert.strictEqual(global.state.duplicate.boards[3].t2.result, '=', 'Board 3 (new) must be added');

  console.log('✓ testHandleSavePackageExecution passed.');
}

// Test 2: handleCancel() closes modal without changing state
function testHandleCancelExecution() {
  global.state = {
    deviceId: 'test-device',
    duplicate: {
      boardsCount: 2,
      boards: {
        1: { t2: { level: '1', strain: 'S', result: '=', updatedAt: '2025-01-01' } }
      }
    }
  };

  const initialBoardsState = JSON.stringify(global.state.duplicate.boards);

  showImportResultsSummary({ matchId: 'm1', tableId: 't2', results: [{ board: 2, contract: { level: '3', result: '+1' } }] });

  handleCancel();

  const postCancelBoardsState = JSON.stringify(global.state.duplicate.boards);
  assert.strictEqual(initialBoardsState, postCancelBoardsState, 'Cancel must not modify boards state');

  console.log('✓ testHandleCancelExecution passed.');
}

// Test 3: Save package error handling
function testSavePackageErrorHandling() {
  // Pass null payload by resetting importPayload via hiding/resetting
  hideImportResultsSummary();

  let feedbackMsg = '';
  global.showSaveFeedback = (msg) => { feedbackMsg = msg; };

  handleSavePackage();

  assert.ok(feedbackMsg.includes('save.error.generic'), 'Should show generic save error message');

  console.log('✓ testSavePackageErrorHandling passed.');
}

testHandleSavePackageExecution();
testHandleCancelExecution();
testSavePackageErrorHandling();

console.log('All robust import results summary tests passed successfully!');
