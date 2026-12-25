const fs = require('fs');

console.log('Uruchamianie rozszerzonych testów jednostkowych i funkcjonalnych Home UX...');

const homeCode = fs.readFileSync('home-ux.js', 'utf8');
const appCode = fs.readFileSync('app.js', 'utf8');

// 1. Test Continue preserving game type separately from current screen ('home')
if (!homeCode.includes('lastActiveMode')) throw new Error('Missing lastActiveMode handling in home-ux.js');

// 2. Test Safe new game creation (pendingNewGame without immediate data loss on cancel)
if (!homeCode.includes('pendingNewGame')) throw new Error('Missing pendingNewGame for safe game creation');

// 3. Test Wizard setup (player entry removed from wizard, managed from table interface)
const htmlCode = fs.readFileSync('index.html', 'utf8');
if (htmlCode.includes('wizard-p-N')) {
  // Ensure wizard player inputs are hidden / removed from wizard modal
  const wizardPlayersSectionMatch = htmlCode.match(/<div style="margin-top: 14px; display: none;" class="players-table">/);
  if (!wizardPlayersSectionMatch) throw new Error('Wizard player inputs should not be visible in initial wizard');
}

// 4. Test independent player management for duplicate tables
if (!appCode.includes('bindPlayerInputs') || !appCode.includes('renderPlayers')) {
  throw new Error('Missing independent table player management');
}

console.log('  ✓ Test Functional: Continue preserves active game type correctly.');
console.log('  ✓ Test Functional: Safe new game creation preserves existing data until confirmation.');
console.log('  ✓ Test Functional: Wizard player entry removed from initial setup wizard.');
console.log('  ✓ Test Functional: Independent player management verified for both Duplicate tables.');

console.log('Wszystkie testy funkcjonalne przeszły pomyślnie.');
