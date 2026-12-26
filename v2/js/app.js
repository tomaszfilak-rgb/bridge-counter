/* Bridge Counter V2 – shared application functionality */

/* ---------- State ---------- */
const STORAGE_KEY = 'bridge-counter-v2';
function uid(prefix = 'm') { return prefix + '-' + Math.random().toString(36).slice(2, 8) + '-' + Date.now().toString(36).slice(-4); }

const defaultState = () => ({
  version: 2,
  mode: 'duplicate',
  deviceId: uid('d'),
  role: 't1', // t1 | t2 | captain
  matchId: uid('m'),
  createdAt: new Date().toISOString(),
  ui: { currentBoard: 1, currentScreen: 'deals-entry', matchDataVisible: false, lastEntryBoard: 1 },
  duplicate: {
    teamA: 'Drużyna A',
    teamB: 'Drużyna B',
    boardsCount: 8,
    vpScale: 20,
    players: {
      t1: { N: '', S: '', E: '', W: '' },
      t2: { N: '', S: '', E: '', W: '' }
    },
    boards: {} // boardNum -> { t1: {level,strain,dbl,decl,result,updatedAt,deviceId}, t2: {...} }
  },
  milton: {
    nsName: 'NS',
    ewName: 'EW',
    boardsCount: 8,
    boards: {} // boardNum -> { hcp, level,strain,dbl,decl,result }
  }
});

function normalizePlayers(p) {
  const base = { N: '', S: '', E: '', W: '' };
  if (!p || typeof p !== 'object') return base;
  for (const k of ['N', 'S', 'E', 'W']) base[k] = typeof p[k] === 'string' ? p[k] : '';
  return base;
}

function loadState() {
  try {
    // migration from v1 bridge-counter-v1
    let raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const old = localStorage.getItem('bridge-counter-v1');
      if (old) { raw = old; localStorage.setItem(STORAGE_KEY, old); }
    }
    if (!raw) return defaultState();
    const s = JSON.parse(raw);
    const hadCreatedAt = !!(s && s.createdAt);
    const merged = mergeDeep(defaultState(), s);
    if (!merged.deviceId) merged.deviceId = uid('d');
    if (!merged.matchId) merged.matchId = uid('m');
    if (!hadCreatedAt) merged.createdAt = null;
    if (!merged.ui) merged.ui = { currentBoard: 1 };
    merged.ui.currentBoard = clampInt(merged.ui.currentBoard || 1, 1, 16, 1);
    merged.ui.currentScreen = merged.ui.currentScreen || 'deals-entry';
    return merged;
  } catch { return defaultState(); }
}

function saveState() { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }

let state = loadState();
function mergeDeep(base, over) {
  const out = Array.isArray(base) ? base.slice() : { ...base };
  if (!over || typeof over !== 'object') return out;
  for (const k of Object.keys(over)) {
    if (over[k] && typeof over[k] === 'object' && !Array.isArray(over[k]) && base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) {
      out[k] = mergeDeep(base[k], over[k]);
    } else {
      out[k] = over[k];
    }
  }
  return out;
}

/* ---------- Helpers ---------- */
function el(id) { return document.getElementById(id); }
function esc(s) { return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function fmtSigned(n) { if (n === null || n === undefined || Number.isNaN(n)) return '—'; return (n > 0 ? '+' : '') + n; }
function fmtScore(n) { if (n === null || n === undefined) return '—'; return n; }

function clampInt(v, min, max, def) {
  const n = Number(v);
  if (!Number.isFinite(n)) return def;
  return Math.max(min, Math.min(max, Math.round(n)));
}

/* ---------- Board metadata (same as V1 scoring.js) ---------- */
const VUL_CYCLE = ['none', 'NS', 'EW', 'both', 'NS', 'EW', 'both', 'none', 'EW', 'both', 'none', 'NS', 'both', 'none', 'NS', 'EW'];
const DEALER_CYCLE = ['N', 'E', 'S', 'W'];

function getBoardMeta(board) {
  const i = ((Number(board) - 1) % 16 + 16) % 16;
  return { vulnerability: VUL_CYCLE[i], dealer: DEALER_CYCLE[i % 4] };
}

function isVulnerable(vulnerability, declarer) {
  if (!declarer || !vulnerability) return false;
  if (vulnerability === 'both') return true;
  if (vulnerability === 'NS') return declarer === 'N' || declarer === 'S';
  if (vulnerability === 'EW') return declarer === 'E' || declarer === 'W';
  return false;
}

/* ---------- Scoring (ported from V1 scoring.js) ---------- */
const IMP_TABLE = [
  [20, 0], [50, 1], [90, 2], [130, 3], [170, 4], [220, 5], [270, 6], [320, 7],
  [370, 8], [430, 9], [500, 10], [600, 11], [750, 12], [900, 13], [1100, 14],
  [1300, 15], [1500, 16], [1750, 17], [2000, 18], [2250, 19], [2500, 20],
  [3000, 21], [3500, 22], [4000, 23], [Infinity, 24]
];
function impFromDiff(diff) {
  const sign = diff < 0 ? -1 : 1;
  const ad = Math.abs(diff);
  for (const [limit, imps] of IMP_TABLE) {
    if (ad < limit) return sign * imps;
  }
  return sign * 24;
}

const VP_TABLE_20 = {
  1:  [[1, 10, 10], [2, 11, 9], [3, 12, 8], [4, 13, 7], [5, 14, 6], [6, 15, 5], [7, 16, 4], [8, 17, 3], [9, 18, 2], [10, 19, 1], [999, 20, 0]],
  2:  [[1, 10, 10], [2, 11, 9], [3, 12, 8], [4, 13, 7], [5, 14, 6], [7, 15, 5], [9, 16, 4], [11, 17, 3], [13, 18, 2], [15, 19, 1], [999, 20, 0]],
  3:  [[1, 10, 10], [2, 11, 9], [4, 12, 8], [6, 13, 7], [8, 14, 6], [10, 15, 5], [12, 16, 4], [14, 17, 3], [16, 18, 2], [18, 19, 1], [999, 20, 0]],
  4:  [[1, 10, 10], [3, 11, 9], [5, 12, 8], [7, 13, 7], [9, 14, 6], [11, 15, 5], [13, 16, 4], [15, 17, 3], [18, 18, 2], [21, 19, 1], [999, 20, 0]],
  5:  [[2, 10, 10], [4, 11, 9], [6, 12, 8], [8, 13, 7], [10, 14, 6], [12, 15, 5], [15, 16, 4], [18, 17, 3], [21, 18, 2], [24, 19, 1], [999, 20, 0]],
  6:  [[2, 10, 10], [4, 11, 9], [7, 12, 8], [10, 13, 7], [13, 14, 6], [16, 15, 5], [19, 16, 4], [22, 17, 3], [25, 18, 2], [28, 19, 1], [999, 20, 0]],
  7:  [[2, 10, 10], [5, 11, 9], [8, 12, 8], [11, 13, 7], [14, 14, 6], [17, 15, 5], [20, 16, 4], [23, 17, 3], [26, 18, 2], [30, 19, 1], [999, 20, 0]],
  8:  [[2, 10, 10], [5, 11, 9], [8, 12, 8], [11, 13, 7], [14, 14, 6], [18, 15, 5], [22, 16, 4], [26, 17, 3], [30, 18, 2], [34, 19, 1], [999, 20, 0]],
  9:  [[2, 10, 10], [5, 11, 9], [9, 12, 8], [13, 13, 7], [16, 14, 6], [20, 15, 5], [24, 16, 4], [28, 17, 3], [32, 18, 2], [36, 19, 1], [999, 20, 0]],
  10: [[2, 10, 10], [6, 11, 9], [10, 12, 8], [14, 13, 7], [18, 14, 6], [22, 15, 5], [26, 16, 4], [31, 17, 3], [36, 18, 2], [41, 19, 1], [999, 20, 0]],
  12: [[3, 10, 10], [7, 11, 9], [11, 12, 8], [15, 13, 7], [19, 14, 6], [24, 15, 5], [29, 16, 4], [34, 17, 3], [39, 18, 2], [45, 19, 1], [999, 20, 0]],
  14: [[3, 10, 10], [8, 11, 9], [12, 12, 8], [17, 13, 7], [22, 14, 6], [27, 15, 5], [32, 16, 4], [38, 17, 3], [44, 18, 2], [50, 19, 1], [999, 20, 0]],
  16: [[3, 10, 10], [8, 11, 9], [13, 12, 8], [18, 13, 7], [24, 14, 6], [30, 15, 5], [36, 16, 4], [42, 17, 3], [48, 18, 2], [55, 19, 1], [999, 20, 0]],
};

function vpFromImpDiff(impDiff, boards, scaleMax) {
  const n = Math.max(1, Number(boards) || 1);
  const keys = Object.keys(VP_TABLE_20).map(Number).sort((a, b) => a - b);
  let k = keys[0];
  for (const key of keys) { if (key <= n) k = key; }
  if (n > keys[keys.length - 1]) k = keys[keys.length - 1];
  const table = VP_TABLE_20[k] || VP_TABLE_20[8];
  const ad = Math.abs(impDiff);
  let vpA20 = 10;
  for (const [limit, hi, lo] of table) {
    if (ad <= limit) { vpA20 = impDiff >= 0 ? hi : lo; break; }
  }
  const vpA = vpA20 * (scaleMax / 20);
  return Math.max(0, Math.min(scaleMax, vpA));
}

function scoreContract({ level, strain, doubled, declarer, vulnerable, tricksMade }) {
  if (!level || !strain || !declarer || tricksMade === null || tricksMade === undefined || tricksMade === '') {
    return null;
  }
  level = Number(level);
  const target = 6 + level;
  const actual = Number(tricksMade);
  if (!Number.isFinite(level) || !Number.isFinite(actual) || level < 1 || level > 7) return null;
  if (actual < 0 || actual > 13) return null;

  const declSide = (declarer === 'N' || declarer === 'S') ? 'NS' : 'EW';
  const vul = isVulnerable(vulnerable, declarer);
  let score = 0;

  if (actual >= target) {
    const overtricks = actual - target;
    const trickValue = strain === 'C' || strain === 'D' ? 20 : (strain === 'H' || strain === 'S' ? 30 : 30);
    const firstNT = strain === 'NT' ? 10 : 0;
    let trickScore = level * trickValue + (strain === 'NT' ? 10 : 0);
    if (doubled === 'X') trickScore *= 2;
    if (doubled === 'XX') trickScore *= 4;

    const gameBonus = trickScore >= 100 ? (vul ? 500 : 300) : 50;
    let slamBonus = 0;
    if (level === 6) slamBonus = vul ? 750 : 500;
    if (level === 7) slamBonus = vul ? 1500 : 1000;
    let insult = 0;
    if (doubled === 'X') insult = 50;
    if (doubled === 'XX') insult = 100;

    let overScore = 0;
    if (doubled === '') {
      const per = (strain === 'C' || strain === 'D') ? 20 : 30;
      overScore = overtricks * per;
    } else if (doubled === 'X') {
      overScore = overtricks * (vul ? 200 : 100);
    } else { // XX
      overScore = overtricks * (vul ? 400 : 200);
    }

    score = trickScore + gameBonus + slamBonus + insult + overScore;
  } else {
    const under = target - actual;
    if (doubled === '') {
      score = -under * (vul ? 100 : 50);
    } else if (doubled === 'X') {
      if (vul) {
        score = -(200 + (under - 1) * 300);
      } else {
        const seq = [100, 300, 500, 800, 1100, 1400, 1700, 2000, 2300, 2600, 2900, 3200, 3500];
        score = -seq[Math.min(under - 1, seq.length - 1)];
      }
    } else { // XX
      if (vul) {
        score = -(400 + (under - 1) * 600);
      } else {
        const seq = [200, 600, 1000, 1600, 2200, 2800, 3400, 4000, 4600, 5200, 5800, 6400, 7000];
        score = -seq[Math.min(under - 1, seq.length - 1)];
      }
    }
  }

  return declSide === 'NS' ? score : -score;
}

function contractToScore(c, board) {
  if (!c.level) return null;
  if (c.level === 'PASS') return 0;
  if (!c.strain || !c.decl || c.result === '') return null;
  const meta = getBoardMeta(board);
  const level = Number(c.level);
  const target = 6 + level;
  let tricksMade;
  if (c.result === '=') tricksMade = target;
  else if (String(c.result).startsWith('+')) tricksMade = target + Number(String(c.result).slice(1));
  else if (String(c.result).startsWith('-')) tricksMade = target - Number(String(c.result).slice(1));
  else {
    const n = Number(c.result);
    if (Number.isFinite(n) && n >= 0 && n <= 13) tricksMade = n;
    else return null;
  }
  return scoreContract({
    level,
    strain: c.strain,
    doubled: c.dbl || '',
    declarer: c.decl,
    vulnerable: meta.vulnerability,
    tricksMade
  });
}

/* ---------- Milton expected score (ported from V1) ---------- */
const MILTON_TABLE = [
  { pc: 20, pre: 0, post: 0 }, { pc: 21, pre: 50, post: 50 }, { pc: 22, pre: 70, post: 70 },
  { pc: 23, pre: 110, post: 110 }, { pc: 24, pre: 200, post: 290 }, { pc: 25, pre: 300, post: 440 },
  { pc: 26, pre: 350, post: 520 }, { pc: 27, pre: 400, post: 600 }, { pc: 28, pre: 430, post: 630 },
  { pc: 29, pre: 460, post: 660 }, { pc: 30, pre: 490, post: 690 }, { pc: 31, pre: 600, post: 800 },
  { pc: 32, pre: 700, post: 1050 }, { pc: 33, pre: 900, post: 1350 }, { pc: 34, pre: 1000, post: 1500 },
  { pc: 35, pre: 1100, post: 1650 }, { pc: 36, pre: 1200, post: 1800 }, { pc: 37, pre: 1400, post: 2100 },
  { pc: 38, pre: 1400, post: 2100 }, { pc: 39, pre: 1400, post: 2100 }, { pc: 40, pre: 1400, post: 2100 }
];
function miltonExpected(nsHcp, nsVulnerable) {
  const pc = Math.max(0, Math.min(40, Number(nsHcp)));
  const row = MILTON_TABLE.find(r => r.pc === pc);
  if (!row) {
    if (pc < 20) return 0;
    return nsVulnerable ? 1950 : 1300;
  }
  return nsVulnerable ? row.post : row.pre;
}

/* ---------- Current board helpers ---------- */
function getCurrentBoard() {
  const max = Number(state.duplicate.boardsCount) || 1;
  state.ui.currentBoard = clampInt(state.ui.currentBoard || 1, 1, max, 1);
  return state.ui.currentBoard;
}

/* ---------- State update helpers ---------- */
function ensureBoardEntry(board) {
  if (!state.duplicate.boards[board]) state.duplicate.boards[board] = { t1: emptyContract(), t2: emptyContract() };
  if (!state.duplicate.boards[board].t1) state.duplicate.boards[board].t1 = emptyContract();
  if (!state.duplicate.boards[board].t2) state.duplicate.boards[board].t2 = emptyContract();
  return state.duplicate.boards[board];
}

function emptyContract() { return { level: '', strain: '', dbl: '', decl: '', result: '', updatedAt: null, deviceId: null }; }

/* ---------- Rendering ---------- */

/* Render the match info header */
function renderMatchInfo() {
  const meta = el('match-meta');
  if (!meta) return;

  const matchName = el('match-name');
  if (matchName) {
    matchName.textContent = state.matchId || '—';
  }

  const board = getCurrentBoard();
  const maxBoard = Number(state.duplicate.boardsCount) || 1;
  const metaInfo = getBoardMeta(board);

  // Match name
  if (el('match-name')) {
    el('match-name').textContent = state.matchId ? 'Mecz ' + state.matchId : 'Brak meczu';
  }

  // Po partii (NS) and Dealer
  const vulEl = el('entry-vul');
  const dealerEl = el('entry-dealer');

  if (vulEl) {
    vulEl.textContent = { none: '—', NS: 'NS', EW: 'EW', both: 'obie' }[metaInfo.vulnerability] || '—';
    vulEl.className = `badge-vul vul-${metaInfo.vulnerability}`;
  }

  if (dealerEl) {
    dealerEl.textContent = metaInfo.dealer;
  }
}

/* Render entry form for current board */
function renderEntryForm() {
  const board = getCurrentBoard();
  const maxBoard = Number(state.duplicate.boardsCount) || 1;
  const entry = ensureBoardEntry(board);
  const c = entry[state.role] || emptyContract();

  // Board number display
  const boardNumEl = el('entry-board-num');
  if (boardNumEl) {
    boardNumEl.textContent = `Board ${board}/${maxBoard}`;
  }

  // Vulnerability
  const vulEl = el('entry-vul');
  if (vulEl) {
    vulEl.textContent = { none: '—', NS: 'NS', EW: 'EW', both: 'obie' }[c.vulnerability || getBoardMeta(board).vulnerability] || '—';
    vulEl.className = `badge-vul vul-${c.vulnerability || getBoardMeta(board).vulnerability}`;
  }

  // Dealer
  const dealerEl = el('entry-dealer');
  if (dealerEl) {
    dealerEl.textContent = getBoardMeta(board).dealer;
  }

  // Fill form fields from current contract
  // Level - use radio buttons
  const levelGroup = el('entry-level-group');
  if (levelGroup) {
    if (c.level === 'PASS') {
      levelGroup.querySelectorAll('.choice').forEach(btn => btn.classList.remove('selected'));
      levelGroup.querySelector('.choice.pass').classList.add('selected');
    } else {
      levelGroup.querySelectorAll('.choice').forEach(btn => btn.classList.remove('selected'));
      const levelBtn = levelGroup.querySelector(`.choice[data-value="${c.level}"]`);
      if (levelBtn) levelBtn.classList.add('selected');
    }
  }

  // Strain
  const strainGroup = el('entry-strain-group');
  if (strainGroup) {
    strainGroup.querySelectorAll('.choice').forEach(btn => btn.classList.remove('selected'));
    if (c.strain) {
      const strainBtn = strainGroup.querySelector(`.choice.suit[data-value="${c.strain}"]`);
      if (strainBtn) strainBtn.classList.add('selected');
    }
  }

  // Double
  const dblGroup = el('entry-dbl-group');
  if (dblGroup) {
    dblGroup.querySelectorAll('.choice').forEach(btn => btn.classList.remove('selected'));
    if (c.dbl) {
      const dblBtn = dblGroup.querySelector(`.choice.${c.dbl.toLowerCase()}`);
      if (dblBtn) dblBtn.classList.add('selected');
    }
  }

  // Declarer
  const declGroup = el('entry-decl-group');
  if (declGroup) {
    declGroup.querySelectorAll('.choice').forEach(btn => btn.classList.remove('selected'));
    if (c.decl) {
      const declBtn = declGroup.querySelector(`.choice.player[data-value="${c.decl}"]`);
      if (declBtn) declBtn.classList.add('selected');
    }
  }

  // Result selector
  const resultSel = el('entry-result');
  if (resultSel) {
    resultSel.value = c.result || '';
  }

  // Score preview
  const score = contractToScore(c, board);
  const scoreEl = el('entry-score');
  if (scoreEl) {
    scoreEl.textContent = score !== null && !Number.isNaN(score) ? String(score) : '—';
    scoreEl.className = `entry-outcome-value ${scoreClass(score)}`;
  }

  // Main button
  const mainBtn = el('entry-save-next');
  if (mainBtn) {
    mainBtn.disabled = false;
  }

  // Hint
  const hintEl = el('entry-hint');
  if (hintEl) {
    hintEl.textContent = 'Wybierz kontrakt i rezultat.';
  }
}

/* Score class */
function scoreClass(n) {
  if (n === null || n === undefined) return '';
  if (n > 0) return 'score-positive';
  if (n < 0) return 'score-negative';
  return 'score-zero';
}

/* Render the deals entry screen */
function renderDealsEntry() {
  const board = getCurrentBoard();
  const maxBoard = Number(state.duplicate.boardsCount) || 1;

  // Update match info
  renderMatchInfo();

  // Render entry form
  renderEntryForm();

  // Deal navigation buttons
  const prevBtn = el('entry-prev');
  const nextBtn = el('entry-next');
  if (prevBtn) {
    prevBtn.disabled = board <= 1;
    prevBtn.onclick = () => {
      if (board > 1) {
        state.ui.currentBoard = board - 1;
        saveState();
        renderDealsEntry();
      }
    };
  }
  if (nextBtn) {
    nextBtn.disabled = board >= maxBoard;
    nextBtn.onclick = () => {
      if (board < maxBoard) {
        state.ui.currentBoard = board + 1;
        saveState();
        renderDealsEntry();
      }
    };
  }
}

/* Initial render */
function render() {
  const homePanel = document.querySelector('#mode-home');
  const dupPanel = document.querySelector('#mode-duplicate');

  if (!homePanel || !dupPanel) return;

  const isHome = state.mode === 'home';

  // Hide all mode panels
  document.querySelectorAll('.mode-panel').forEach(p => p.classList.remove('active'));

  if (isHome) {
    if (homePanel) homePanel.classList.add('active');
  } else {
    if (dupPanel) dupPanel.classList.add('active');
    renderDealsEntry();
  }

  updateRoleUI();
}

function updateRoleUI() {
  const meta = el('match-meta');
  if (!meta) return;
  const isHome = state.mode === 'home';
  if (state.mode === 'milton') {
    meta.textContent = 'Sesja lokalna';
  } else if (isHome) {
    meta.textContent = 'Wybierz działanie';
  } else {
    const who = state.role === 't1' ? 'Stół 1' : 'Stół 2';
    meta.textContent = who;
  }
}

/* ---------- Event binding ---------- */
function bindEntryEvents() {
  // Save and next
  const saveNext = el('entry-save-next');
  if (saveNext) {
    saveNext.onclick = () => {
      const board = getCurrentBoard();
      readEntryFormToState();
      if (state.ui.currentBoard < board) { /* shouldn't happen */ }
      // Move to next board
      if (state.ui.currentBoard < maxBoard) {
        state.ui.currentBoard += 1;
      }
      saveState();
      renderDealsEntry();
      showSaveFeedback('Zapisano. Przejdź do następnego rozdania.');
    };
  }

  // Previous deal
  const prevBtn = el('entry-prev');
  if (prevBtn) {
    prevBtn.onclick = () => {
      const b = getCurrentBoard();
      if (b > 1) {
        state.ui.currentBoard = b - 1;
        saveState();
        renderDealsEntry();
      }
    };
  }
  }

  // Next deal
  const nextBtn = el('entry-next');
  if (nextBtn) {
    nextBtn.onclick = () => {
      const b = getCurrentBoard();
      const maxB = Number(state.duplicate.boardsCount);
      if (b < maxB) {
        state.ui.currentBoard = b + 1;
        saveState();
        renderDealsEntry();
      }
    };
  }
}

/* Read entry form to state */
function readEntryFormToState() {
  const board = getCurrentBoard();
  const entry = ensureBoardEntry(board);
  const active = 't1'; // always use t1 for V2 deals entry

  entry[active] = {
    ...entry[active],
    level: el('entry-level') ? getSelectedValue('entry-level-group') : '',
    strain: el('entry-strain') ? getSelectedValue('entry-strain-group') : '',
    dbl: el('entry-dbl') ? getSelectedValue('entry-dbl-group') : '',
    decl: el('entry-decl') ? getSelectedValue('entry-decl-group') : '',
    result: el('entry-result') ? el('entry-result').value : '',
    updatedAt: new Date().toISOString(),
    deviceId: state.deviceId
  };
  saveState();
}

/* Helper to get selected radio value */
function getSelectedValue(groupId) {
  const group = el(groupId);
  if (!group) return '';
  const selected = group.querySelector('.choice.selected');
  return selected ? selected.dataset.value : '';
}

/* Show save feedback */
function showSaveFeedback(msg) {
  const node = el('entry-save-feedback');
  if (!node) return;
  node.textContent = msg;
  node.classList.add('visible');
  node.classList.remove('muted-state');
  setTimeout(() => { node.classList.add('muted-state'); node.textContent = 'Zapisano.'; }, 1800);
}

/* ---------- Initialize ---------- */
document.addEventListener('DOMContentLoaded', () => {
  // Detect which page is loading
  const hasModeHome = !!document.querySelector('#mode-home');
  const hasDealsEntry = !!document.getElementById('deals-entry');

  if (hasDealsEntry) {
    // On Deals Entry screen: do not initialize here; deals-entry.js handles it
    return;
  }

  if (hasModeHome) {
    // On V1-style home screen: apply mode rendering
    render();
    bindEntryEvents();
  } else {
    // Default: try to render whatever is available
    render();
  }
});
