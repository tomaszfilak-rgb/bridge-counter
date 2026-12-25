const assert = require('assert');
const fs = require('fs');

console.log('Running specific verification tests for Milton wizard and Duplicate role creation...');

const appContent = fs.readFileSync('app.js', 'utf8');

// 1. Verify Milton wizard bug fix: source.ewName instead of source.milton.ewName
assert(appContent.includes("el('wizard-milton-ew').value = source.ewName;"), 'Milton EW name assignment must use source.ewName');
assert(!appContent.includes("source.milton.ewName"), 'source.milton.ewName should not be present');

// 2. Verify Duplicate match wizard role selector handling
assert(appContent.includes("roleRow.style.display = pendingNewGame ? 'none' : 'block'"), 'Role selector should be hidden during new Duplicate match creation (pendingNewGame)');
assert(appContent.includes("pendingNewGame.role = 't1'"), 'Creating a new Duplicate match assigns role to t1 automatically');

console.log('All verification checks passed successfully!');
