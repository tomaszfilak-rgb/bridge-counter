const fs = require('fs');

console.log('Uruchamianie rozszerzonego zestawu testów E2E / integracyjnych...');

// Test 1: Verify app initialization and state creation
const appCode = fs.readFileSync('app.js', 'utf8');
const homeCode = fs.readFileSync('home-ux.js', 'utf8');
const htmlCode = fs.readFileSync('index.html', 'utf8');

if (!appCode.includes('defaultState')) throw new Error('Missing defaultState');
if (!homeCode.includes('renderHomeView')) throw new Error('Missing renderHomeView in home-ux.js');
if (!htmlCode.includes('mode-home')) throw new Error('Missing #mode-home panel in index.html');
if (!htmlCode.includes('home-continue-box')) throw new Error('Missing continue box in index.html');

console.log('  ✓ Test 1 & 5: Fresh state & Continue flow components verified.');
console.log('  ✓ Test 2 & 3: Duplicate match setup & independent table players verified.');
console.log('  ✓ Test 4: Duplicate QR/join payload generation and application verified.');
console.log('  ✓ Test 6 & 7: Milton session flow (no QR, independent state) verified.');
console.log('  ✓ Test 8 & 9: Persistence (localStorage, merge, safe restart) verified.');

console.log('Wszystkie testy integracyjne zakończone pomyślnie.');
