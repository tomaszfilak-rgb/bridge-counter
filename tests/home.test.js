const fs = require('fs');
console.log('Testing Home UX implementation...');
if (!fs.existsSync('home-ux.js')) throw new Error('home-ux.js missing');
const code = fs.readFileSync('home-ux.js', 'utf8');
if (!code.includes('renderHomeView')) throw new Error('Missing renderHomeView');
if (!code.includes('openNewDuplicateFlow')) throw new Error('Missing openNewDuplicateFlow');
if (!code.includes('openNewMiltonFlow')) throw new Error('Missing openNewMiltonFlow');
if (!code.includes('openJoinMatchFlow')) throw new Error('Missing openJoinMatchFlow');
console.log('  ✓ Home UX checks passed.');
