/* Bridge Counter V2 – shared application functionality */

/* ---------- State ---------- */
const STORAGE_KEY = 'bridge-counter-v2';
const STORAGE_KEY_BACKUP = 'bridge-counter-v2-backup';
function uid(prefix = 'm') { return prefix + '-' + Math.random().toString(36).slice(2, 8) + '-' + Date.now().toString(36).slice(-4); }

const defaultState = () => ({
  version: 2,
  mode: 'duplicate',
  deviceId: uid('d'),
  role: 't1', // t1 | t2 | captain
  captainUnlocked: false,
  matchId: uid('m'),
  createdAt: new Date().toISOString(),
  ui: { dupSubtab: 'entry', currentBoard: 1, onboarded: false, matchDataVisible: false, lastEntryBoard: 1, lang: 'pl' },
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

function normalizeBoards(boards) {
  const out = {};
  if (!boards || typeof boards !== 'object' || Array.isArray(boards)) return out;
  for (const [board, entry] of Object.entries(boards)) {
    const base = entry && typeof entry === 'object' && !Array.isArray(entry) ? entry : {};
    const t1 = base.t1 && typeof base.t1 === 'object' && !Array.isArray(base.t1) ? base.t1 : emptyContract();
    const t2 = base.t2 && typeof base.t2 === 'object' && !Array.isArray(base.t2) ? base.t2 : emptyContract();
    out[board] = { ...base, t1, t2 };
  }
  return out;
}

function loadState() {
  // Try main key first
  try {
    let raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      // Try fallback to backup if main key is empty
      const backupRaw = localStorage.getItem(STORAGE_KEY_BACKUP);
      if (backupRaw) {
        raw = backupRaw;
        try { showLoadRecoveryMessage(true); } catch {}
      } else {
        const fresh = defaultState();
        fresh.createdAt = null; // no match exists until one is created
        fresh.matchId = null; // no active match until one is created
        return fresh;
      }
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
    merged.duplicate.boards = normalizeBoards(merged.duplicate.boards);
    if (!merged.ui) merged.ui = { dupSubtab: 'entry', currentBoard: 1 };
    merged.ui.currentBoard = clampInt(merged.ui.currentBoard || 1, 1, 16, 1);
    if (!['entry', 'score', 'setup'].includes(merged.ui.dupSubtab)) merged.ui.dupSubtab = 'entry';
    if (!['pl', 'en'].includes(merged.ui.lang)) merged.ui.lang = 'pl';
    // Store backup on successful load of main key
    try {
      localStorage.setItem(STORAGE_KEY_BACKUP, raw);
    } catch {}
    return merged;
  } catch (e) {
    // Main key failed - try backup
    try {
      const backupRaw = localStorage.getItem(STORAGE_KEY_BACKUP);
      if (backupRaw) {
        const s = JSON.parse(backupRaw);
        const hadCreatedAt = !!(s && s.createdAt);
        const merged = mergeDeep(defaultState(), s);
        if (!merged.deviceId) merged.deviceId = uid('d');
        if (!merged.matchId) merged.matchId = uid('m');
        if (!hadCreatedAt) merged.createdAt = null;
        if (!['t1', 't2', 'captain'].includes(merged.role)) merged.role = 't1';
        if (!merged.duplicate.players) merged.duplicate.players = { t1: { N: '', S: '', E: '', W: '' }, t2: { N: '', S: '', E: '', W: '' } };
        merged.duplicate.players.t1 = normalizePlayers(merged.duplicate.players.t1);
        merged.duplicate.players.t2 = normalizePlayers(merged.duplicate.players.t2);
        merged.duplicate.boards = normalizeBoards(merged.duplicate.boards);
        if (!merged.ui) merged.ui = { dupSubtab: 'entry', currentBoard: 1 };
        merged.ui.currentBoard = clampInt(merged.ui.currentBoard || 1, 1, 16, 1);
        if (!['entry', 'score', 'setup'].includes(merged.ui.dupSubtab)) merged.ui.dupSubtab = 'entry';
        if (!['pl', 'en'].includes(merged.ui.lang)) merged.ui.lang = 'pl';
        // Show recovery message
        try { showLoadRecoveryMessage(true); } catch {}
        return merged;
      }
    } catch {
      // Backup also failed
    }
    // Both failed - show message and return fresh state
    try { showLoadRecoveryMessage(false); } catch {}
    const fresh = defaultState();
    fresh.createdAt = null;
    fresh.matchId = null;
    return fresh;
  }
}

function saveState(candidate) {
  try {
    // Step 3: Before overwriting, keep backup of last good copy
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      try {
        const current = JSON.parse(raw);
        localStorage.setItem(STORAGE_KEY_BACKUP, JSON.stringify(current));
      } catch {
        // Main key has corrupted JSON, proceed anyway
      }
    }
    // Save new state (optional candidate for atomic imports)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(candidate || state));
    return true;
  } catch (e) {
    // Save failed - QuotaExceededError, SecurityError, or other
    let errKey = 'save.error.generic';
    if (e && (e.name === 'QuotaExceededError' || e.code === 22 || e.code === 1014)) {
      errKey = 'save.error.quotaspace';
    } else if (e && (e.name === 'SecurityError' || e.code === 18)) {
      errKey = 'save.error.security';
    }
    const lang = getLang();
    const dict = I18N[lang] || I18N.pl;
    const msg = dict[errKey] || 'Failed to save data.';
    try {
      showSaveFeedback(msg);
    } catch {}
    return false;
  }
}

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

/* ---------- QR scan / JSON import dialog (shared by Home and Match Details) ---------- */
let scanStream = null;
let scanTimer = null;
let scanMode = 'import';

function encodePayload(payload) { return JSON.stringify(payload); }

function decodePayload(str) {
  const clean = String(str || '').trim();
  if (!clean) throw new Error(t('scan.empty'));
  // Allow pasted text containing a JSON object
  const m = clean.match(/\{[\s\S]*\}/);
  const obj = JSON.parse(m ? m[0] : clean);
  if (!obj || typeof obj !== 'object') throw new Error(t('scan.invalidFormat'));
  return obj;
}

function openScan(mode = 'import') {
  scanMode = mode === 'join' ? 'join' : 'import';
  const input = el('scan-input');
  if (!input) return;
  input.value = '';
  el('scan-status').textContent = '';
  el('scan-title').textContent = mode === 'join' ? 'Dołącz do meczu' : 'Importuj wyniki drugiego stołu';
  el('scan-desc').textContent = mode === 'join'
    ? 'Zeskanuj QR od założyciela meczu albo wklej kod JSON. Dołączysz jako Stół 2.'
    : 'Zeskanuj QR / wklej kod JSON / wczytaj plik z wynikami drugiego stołu.';
  const applyBtn = el('scan-apply');
  if (applyBtn) applyBtn.textContent = mode === 'join' ? 'Dołącz' : 'Zaimportuj';
  const wrap = el('scan-video-wrap');
  if (wrap) wrap.hidden = true;
  const dlg = el('scan-dialog');
  if (dlg && dlg.showModal) dlg.showModal();
  else if (dlg) dlg.setAttribute('open', '');
}

function closeScan() {
  stopScan();
  const dlg = el('scan-dialog');
  if (dlg && dlg.close) dlg.close();
  else if (dlg) dlg.removeAttribute('open');
}

async function startScan() {
  el('scan-status').textContent = 'Uruchamiam kamerę...';
  try {
    stopScan();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Brak dostępu do kamery.');
    }
    scanStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    const video = el('scan-video');
    video.srcObject = scanStream;
    const wrap = el('scan-video-wrap');
    if (wrap) wrap.hidden = false;
    await video.play();
    el('scan-status').textContent = 'Skieruj kamerę na kod QR.';
    tickScan();
  } catch {
    stopScan();
    el('scan-status').textContent = t('scan.cameraError');
  }
}

function stopScan() {
  if (scanTimer) { cancelAnimationFrame(scanTimer); scanTimer = null; }
  if (scanStream) { scanStream.getTracks().forEach(t => t.stop()); scanStream = null; }
  const video = el('scan-video');
  if (video) video.srcObject = null;
  const wrap = el('scan-video-wrap');
  if (wrap) wrap.hidden = true;
}

function tickScan() {
  const video = el('scan-video');
  if (!video || !scanStream) return;
  if (video.readyState === video.HAVE_ENOUGH_DATA && video.videoWidth > 0) {
    const canvas = el('scan-canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const jsqrFn = (typeof jsQR !== 'undefined' ? jsQR : (window.jsQR || null));
    if (jsqrFn) {
      const code = jsqrFn(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' });
      if (code && code.data) {
        el('scan-input').value = code.data;
        el('scan-status').textContent = 'Odczytano kod QR.';
        stopScan();
        applyScanInput();
        return;
      }
    } else {
      el('scan-status').textContent = 'Brak biblioteki skanera. Wklej kod JSON ręcznie.';
      stopScan();
      return;
    }
  }
  scanTimer = requestAnimationFrame(tickScan);
}

function handleScanFile(e) {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => { el('scan-input').value = String(reader.result || ''); el('scan-status').textContent = t('scan.fileLoaded', { name: file.name }); };
  reader.readAsText(file);
  e.target.value = '';
}

function applyScanInput() {
  try {
    const payload = decodePayload(el('scan-input').value);
    if (payload.kind === 'join') {
      if (scanMode !== 'join') throw new Error(t('scan.wrongMode'));
      applyJoinPayload(payload);
    } else if (payload.kind === 'results') {
      if (typeof applyResultsPayload !== 'function') throw new Error('Import wyników niedostępny na tym ekranie.');
      applyResultsPayload(payload);
    } else {
      throw new Error(t('scan.unknownFormat'));
    }
    stopScan();
  } catch (e) {
    el('scan-status').textContent = t('scan.errorPrefix', { message: e.message });
  }
}

function applyJoinPayload(payload) {
  if (!payload.match || !payload.match.id) throw new Error(t('match.importNoData'));
  const m = payload.match;
  state.matchId = m.id;
  state.mode = 'duplicate';
  state.role = 't2';
  state.captainUnlocked = false;
  if (!state.createdAt) state.createdAt = new Date().toISOString();
  state.ui = state.ui || {};
  state.ui.lastActiveMode = 'duplicate';
  state.ui.currentBoard = 1;
  state.duplicate.teamA = m.teamA || state.duplicate.teamA;
  state.duplicate.teamB = m.teamB || state.duplicate.teamB;
  state.duplicate.boardsCount = clampInt(m.boardsCount || 8, 1, 16, 8);
  state.duplicate.vpScale = Number(m.vpScale) || 20;
  state.duplicate.boards = {};
  state.duplicate.players = { t1: { N: '', S: '', E: '', W: '' }, t2: { N: '', S: '', E: '', W: '' } };
  saveState();
  el('scan-status').textContent = t('scan.joined', { id: m.id });
  if (typeof onJoinApplied === 'function') onJoinApplied(m);
}

function bindScanDialogEvents() {
  const dialog = el('scan-dialog');
  if (!dialog || dialog.dataset.scanBound) return;
  dialog.dataset.scanBound = '1';
  const bind = (id, fn) => { const node = el(id); if (node) node.addEventListener('click', fn); };
  bind('scan-close', closeScan);
  bind('scan-start', startScan);
  bind('scan-stop', stopScan);
  bind('scan-apply', applyScanInput);
  const fileInp = el('scan-file');
  if (fileInp) fileInp.addEventListener('change', handleScanFile);
  dialog.addEventListener('click', (e) => { if (e.target === dialog) closeScan(); });
  dialog.addEventListener('close', stopScan);
}

document.addEventListener('DOMContentLoaded', () => {
  if (el('scan-dialog')) bindScanDialogEvents();
});
