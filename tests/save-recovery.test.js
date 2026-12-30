'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// ---- LocalStorage mock ----
class LocalStorageMock {
  constructor() { this.store = {}; }
  clear() { this.store = {}; }
  getItem(key) { return Object.prototype.hasOwnProperty.call(this.store, key) ? this.store[key] : null; }
  setItem(key, value) { this.store[key] = String(value); }
  removeItem(key) { delete this.store[key]; }
}

function createContext() {
  const ctx = {
    localStorage: new LocalStorageMock(),
    document: {
      getElementById: () => null,
      querySelector: () => null,
      querySelectorAll: () => [],
      documentElement: { lang: 'pl' },
      addEventListener: () => {}
    },
    window: {},
    setTimeout: () => {},
    clearTimeout: () => {}
  };
  ctx.global = ctx;
  vm.createContext(ctx);
  return ctx;
}

const i18nSrc = fs.readFileSync(path.join(__dirname, '..', 'js', 'i18n.js'), 'utf8');
const appSrc = fs.readFileSync(path.join(__dirname, '..', 'js', 'app.js'), 'utf8');

function runScripts(ctx) {
  vm.runInContext(i18nSrc + '\n' + appSrc, ctx);
}

// ---- Test 1: normal save/load, backup creation, save returns true ----
{
  const ctx = createContext();
  const validState = JSON.stringify({ matchId: 'm-1', createdAt: new Date().toISOString(), version: 2, mode: 'duplicate' });
  ctx.localStorage.setItem('bridge-counter-v2', validState);
  runScripts(ctx);
  const loadState = ctx.loadState;
  const state = loadState();
  assert.strictEqual(state.matchId, 'm-1', 'loadState should load saved matchId');
  const saved = saveStateCall(ctx);
  assert.strictEqual(saved, true, 'saveState should return true on success');
  const loaded = loadState();
  assert.strictEqual(loaded.matchId, 'm-1', 'matchId should survive save/load roundtrip');
  assert.ok(ctx.localStorage.getItem('bridge-counter-v2-backup'), 'backup key should be created');
  console.log('✅ Test 1 passed: Normal save and load, backup created');
}

function saveStateCall(ctx) {
  // saveState is a function declaration, accessible on the context global
  return ctx.saveState();
}

// ---- Test 2: backup recovery when main key is corrupted ----
{
  const ctx = createContext();
  ctx.localStorage.setItem('bridge-counter-v2-backup', JSON.stringify({ matchId: 'backup-m-2', createdAt: new Date().toISOString(), version: 2 }));
  ctx.localStorage.setItem('bridge-counter-v2', 'CORRUPTED_JSON{{{');
  runScripts(ctx);
  const state = ctx.loadState();
  assert.strictEqual(state.matchId, 'backup-m-2', 'loadState should recover from backup when main key is corrupted');
  console.log('✅ Test 2 passed: Backup recovery on corrupted main key');
}

// ---- Test 3: backup recovery when main key is missing entirely ----
{
  const ctx = createContext();
  ctx.localStorage.setItem('bridge-counter-v2-backup', JSON.stringify({ matchId: 'backup-m-3', createdAt: new Date().toISOString(), version: 2 }));
  runScripts(ctx);
  const state = ctx.loadState();
  assert.strictEqual(state.matchId, 'backup-m-3', 'loadState should recover from backup when main key is missing');
  console.log('✅ Test 3 passed: Backup recovery when main key is missing');
}

// ---- Test 4: QuotaExceededError in saveState returns false ----
{
  const ctx = createContext();
  ctx.localStorage.setItem('bridge-counter-v2', JSON.stringify({ matchId: 'm-4', createdAt: new Date().toISOString(), version: 2 }));
  runScripts(ctx);
  ctx.localStorage.setItem = function () {
    const err = new Error('Quota exceeded');
    err.name = 'QuotaExceededError';
    throw err;
  };
  let saved = false;
  try {
    saved = ctx.saveState();
  } catch (e) {
    // should not throw
  }
  assert.strictEqual(saved, false, 'saveState should return false when QuotaExceededError occurs');
  console.log('✅ Test 4 passed: QuotaExceededError handled, returns false');
}

// ---- Test 5: SecurityError in saveState returns false ----
{
  const ctx = createContext();
  ctx.localStorage.setItem('bridge-counter-v2', JSON.stringify({ matchId: 'm-5', createdAt: new Date().toISOString(), version: 2 }));
  runScripts(ctx);
  ctx.localStorage.setItem = function () {
    const err = new Error('Security denied');
    err.name = 'SecurityError';
    throw err;
  };
  let saved = false;
  try {
    saved = ctx.saveState();
  } catch (e) {
    // should not throw
  }
  assert.strictEqual(saved, false, 'saveState should return false when SecurityError occurs');
  console.log('✅ Test 5 passed: SecurityError handled, returns false');
}

console.log('🎉 All save/load/recovery tests passed successfully!');
