'use strict';

const { expect } = require('@playwright/test');

const STORAGE_KEY = 'bridge-counter-v2';

function seedDealsEntryState(overrides = {}, defaults = {}) {
  return {
    mode: 'duplicate',
    role: 't1',
    matchId: defaults.matchId || 'm-e2e',
    createdAt: '2026-12-31T10:00:00.000Z',
    ui: { lang: 'pl', currentBoard: 1, lastActiveMode: 'duplicate' },
    duplicate: {
      teamA: defaults.teamA || 'A',
      teamB: defaults.teamB || 'B',
      boardsCount: 4,
      vpScale: 20,
      boards: {},
    },
    ...overrides,
  };
}

async function openDealsEntryWithSeed(page, state) {
  await page.goto('/index.html');
  await page.evaluate(([key, value]) => {
    localStorage.clear();
    localStorage.setItem(key, JSON.stringify(value));
  }, [STORAGE_KEY, state]);
  await page.goto('/deals-entry.html');
  await expect(page.locator('#deals-entry')).toBeVisible();
}

async function readSaved(page) {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
}

module.exports = {
  STORAGE_KEY,
  seedDealsEntryState,
  openDealsEntryWithSeed,
  readSaved,
};
