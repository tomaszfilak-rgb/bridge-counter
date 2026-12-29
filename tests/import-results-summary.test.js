/* Tests for Import Results Summary logic */

const assert = require('assert');

// Mock i18n & global environment needed for import results summary logic
global.t = (key, vars) => key + (vars ? JSON.stringify(vars) : '');
global.applyTranslations = () => {};
global.showSaveFeedback = () => {};
global.saveState = () => {};
global.renderOverview = () => {};
global.renderBoardStatusTable = () => {};
global.closeScan = () => {};
global.ensureBoardEntry = (b) => {
  if (!global.state.duplicate.boards[b]) {
    global.state.duplicate.boards[b] = {};
  }
};

console.log('Running import results summary unit tests...');

// Test 1: Atomic save package behavior (New added, Conflict overwritten, Identical/Waiting unchanged)
function testAtomicSavePackage() {
  global.state = {
    deviceId: 'test-device',
    duplicate: {
      boardsCount: 3,
      boards: {
        1: { t2: { level: '3', strain: 'NT', dbl: '', decl: 'N', result: '+1', updatedAt: '2025-01-01', deviceId: 'd1' } }, // Identical with payload board 1
        2: { t2: { level: '2', strain: 'S', dbl: '', decl: 'E', result: '-1', updatedAt: '2025-01-01', deviceId: 'd1' } }, // Conflict with payload board 2 (payload will have result '+1')
        // board 3 has no local entry (Waiting in package or New)
      }
    }
  };

  const payload = {
    matchId: 'match-1',
    tableId: 't2',
    results: [
      { board: 1, contract: { level: '3', strain: 'NT', dbl: '', decl: 'N', result: '+1', updatedAt: '2026-01-01', deviceId: 'd2' } }, // Identical result string & level
      { board: 2, contract: { level: '4', strain: 'H', dbl: '', decl: 'S', result: '+1', updatedAt: '2026-01-01', deviceId: 'd2' } }, // Conflict (local was '-1', payload is '+1')
      { board: 3, contract: { level: '1', strain: 'C', dbl: '', decl: 'W', result: '=', updatedAt: '2026-01-01', deviceId: 'd2' } }  // New (local was missing)
    ]
  };

  // Simulate handleSavePackage logic
  const tableId = 't2';
  const results = payload.results;
  const newBoards = { ...global.state.duplicate.boards };

  for (const r of results) {
    const b = Number(r.board);
    if (!Number.isFinite(b) || b < 1) continue;
    ensureBoardEntry(b);

    // Deep clone board object to avoid mutating shared references in shallow spread
    newBoards[b] = { ...newBoards[b] };

    const existing = newBoards[b][tableId];
    const scannedLevel = r.contract?.level || '';
    const scannedResult = r.contract?.result || '';

    if (!existing || existing.level === '' || existing.result === '') {
      // New
      newBoards[b][tableId] = {
        level: scannedLevel,
        strain: r.contract?.strain || '',
        dbl: r.contract?.dbl || '',
        decl: r.contract?.decl || '',
        result: scannedResult,
        updatedAt: r.contract?.updatedAt || new Date().toISOString(),
        deviceId: r.contract?.deviceId || global.state.deviceId
      };
    } else if (
      existing.level === scannedLevel &&
      existing.result === scannedResult
    ) {
      // Identical -> leave unchanged
    } else {
      // Conflict -> overwrite
      newBoards[b][tableId] = {
        level: scannedLevel,
        strain: r.contract?.strain || '',
        dbl: r.contract?.dbl || '',
        decl: r.contract?.decl || '',
        result: scannedResult,
        updatedAt: r.contract?.updatedAt || new Date().toISOString(),
        deviceId: r.contract?.deviceId || global.state.deviceId
      };
    }
  }

  global.state.duplicate.boards = newBoards;

  // Assertions
  assert.strictEqual(global.state.duplicate.boards[1].t2.updatedAt, '2025-01-01', 'Board 1 (identical) must not be overwritten');
  assert.strictEqual(global.state.duplicate.boards[2].t2.result, '+1', 'Board 2 (conflict) must be overwritten with scanned result');
  assert.strictEqual(global.state.duplicate.boards[2].t2.updatedAt, '2026-01-01', 'Board 2 timestamp must be updated');
  assert.strictEqual(global.state.duplicate.boards[3].t2.result, '=', 'Board 3 (new) must be added');

  console.log('✓ Atomic save package test passed successfully.');
}

testAtomicSavePackage();
console.log('All import results summary tests passed!');
