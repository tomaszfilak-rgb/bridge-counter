/* Bridge Counter V2 – shared application functionality */

/* ---------- State ---------- */
const STORAGE_KEY = 'bridge-counter-v2';
function uid(prefix = 'm') { return prefix + '-' + Math.random().toString(36).slice(2, 8) + '-' + Date.now().toString(36).slice(-4); }

const defaultState = () => ({
  version: 2,
  mode: 'duplicate',
  deviceId: uid('d'),
  role: 't1', // t1 | t2 | captain
  captainUnlocked: false,
  matchId: uid('m'),
  createdAt: new Date().toISOString(),
  ui: { dupSubtab: 'entry', currentBoard: 1, onboarded: false, matchDataVisible: false, lastEntryBoard: 1 },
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
    let raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const fresh = defaultState();
      fresh.createdAt = null; // no match exists until one is created
      fresh.matchId = null; // no active match until one is created
      return fresh;
    }
    const s = JSON.parse(raw);
    const hadCreatedAt = !!(s && s.createdAt);
    const merged = mergeDeep(defaultState(), s);
    if (!merged.deviceId) merged.deviceId = uid('d');
    if (!merged.matchId) merged.matchId = uid('m');
    if (!hadCreatedAt) merged.createdAt = null;
    if (!['t1', 't2', 'captain'].includes(merged.role)) merged.role = 't1';
    if (!merged.duplicate.players) merged.duplicate.players = { t1: { N: '', S: '', E: '', W: '' }, t2: { N: '', S: '', E: '', W: '' } };
    merged.duplicate.players.t1 = normalizePlayers(merged.duplicate.players.t1);
    merged.duplicate.players.t2 = normalizePlayers(merged.duplicate.players.t2);
    if (!merged.ui) merged.ui = { dupSubtab: 'entry', currentBoard: 1 };
    merged.ui.currentBoard = clampInt(merged.ui.currentBoard || 1, 1, 16, 1);
    if (!['entry', 'score', 'setup'].includes(merged.ui.dupSubtab)) merged.ui.dupSubtab = 'entry';
    return merged;
  } catch {
    const fresh = defaultState();
    fresh.createdAt = null;
    fresh.matchId = null;
    return fresh;
  }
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

/* ---------- Pure scoring lives in scoring.js (UMD, loaded before app.js) ---------- */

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

function ensureMiltonBoardEntry(board) {
  if (!state.milton.boards[board]) state.milton.boards[board] = { hcp: '', ...emptyContract() };
  return state.milton.boards[board];
}

function emptyContract() { return { level: '', strain: '', dbl: '', decl: '', result: '', updatedAt: null, deviceId: null }; }

/* ---------- Shared UI helpers ---------- */
function scoreClass(n) {
  if (n === null || n === undefined) return '';
  if (n > 0) return 'score-positive';
  if (n < 0) return 'score-negative';
  return 'score-zero';
}

/* Results are always entered for a playing table (captain view falls back to t1) */
function activeEntryRole() {
  return state.role === 't2' ? 't2' : 't1';
}

function startNewMatch(options = {}) {
  const deviceId = state.deviceId || uid('d');
  const role = options.role || state.role || 't1';
  state = defaultState();
  state.deviceId = deviceId;
  state.role = role;
  state.matchId = options.matchId || uid('m');
  if (options.boardsCount) {
    state.duplicate.boardsCount = clampInt(options.boardsCount, 1, 16, 8);
  }
  if (options.teamA) state.duplicate.teamA = options.teamA;
  if (options.teamB) state.duplicate.teamB = options.teamB;
  saveState();
  return state;
}

function startNewMiltonSession() {
  // Keep the existing Duplicate match intact; only reset the Milton session.
  state.mode = 'milton';
  state.ui = state.ui || {};
  state.ui.lastActiveMode = 'milton';
  state.ui.currentBoard = 1;
  if (!state.matchId) state.matchId = uid('m');
  if (!state.createdAt) state.createdAt = new Date().toISOString();
  state.milton.boards = {};
  saveState();
  return state;
}

function getSelectedValue(groupId) {
  const group = el(groupId);
  if (!group) return '';
  const selected = group.querySelector('.choice.selected');
  return selected ? selected.dataset.value : '';
}

function showSaveFeedback(msg) {
  const node = el('entry-save-feedback') || el('home-feedback');
  if (!node) return;
  node.textContent = msg;
  node.classList.add('visible');
  node.classList.remove('muted-state');
  clearTimeout(node._feedbackTimer);
  node._feedbackTimer = setTimeout(() => {
    node.classList.add('muted-state');
    node.textContent = '';
  }, 1800);
}
