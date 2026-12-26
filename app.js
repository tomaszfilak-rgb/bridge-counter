/* Bridge Counter - duplicate (2 tables, IMP/VP) + zapis miltonowy
 * Assumptions:
 * - Board numbers 1-16 determine vulnerability and dealer (standard).
 * - Duplicate: same board played at two tables.
 *   Table 1: Team A sits NS, Team B sits EW.
 *   Table 2: Team B sits NS, Team A sits EW.
 *   Team A board IMP = IMP(score_NS_table1 - score_NS_table2).
 * - Milton: NS HCP entered; expected score from NS perspective (common Polish table).
 *   IMP = IMP(actual NS score - expected NS score), awarded to NS when positive.
 * - Only results are entered (no cards).
 */

function parseResultValue(val) {
  // '' => null, '=' => 0 (meaning made exactly), '+1', '-2' etc. absolute tricks also supported via tricks mode
  if (val === '' || val === null || val === undefined) return null;
  return val;
}

/* ---------- State ---------- */
const STORAGE_KEY = 'bridge-counter-v2';
function uid(prefix='m') { return prefix + '-' + Math.random().toString(36).slice(2,8) + '-' + Date.now().toString(36).slice(-4); }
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
      t1: { N:'', S:'', E:'', W:'' },
      t2: { N:'', S:'', E:'', W:'' }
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
  const base = { N:'', S:'', E:'', W:'' };
  if (!p || typeof p !== 'object') return base;
  for (const k of ['N','S','E','W']) base[k] = typeof p[k] === 'string' ? p[k] : '';
  return base;
}
function loadState() {
  try {
    // migration from v1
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
    if (!merged.duplicate.players) merged.duplicate.players = { t1:{N:'',S:'',E:'',W:''}, t2:{N:'',S:'',E:'',W:''} };
    merged.duplicate.players.t1 = normalizePlayers(merged.duplicate.players.t1);
    merged.duplicate.players.t2 = normalizePlayers(merged.duplicate.players.t2);
    if (!merged.ui) merged.ui = { dupSubtab: 'entry', currentBoard: 1 };
    merged.ui.currentBoard = clampInt(merged.ui.currentBoard || 1, 1, 16, 1);
    if (!['entry','score','setup'].includes(merged.ui.dupSubtab)) merged.ui.dupSubtab = 'entry';
    return merged;
  } catch { return defaultState(); }
}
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
let state = loadState();
function saveState() { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }

/* ---------- Helpers ---------- */
function el(id) { return document.getElementById(id); }
function esc(s) { return String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
function fmtSigned(n) { if (n === null || n === undefined || Number.isNaN(n)) return '—'; return (n > 0 ? '+' : '') + n; }
function fmtScore(n) { if (n === null || n === undefined) return '—'; return n; }

function ensureBoardEntry(mode, board) {
  if (mode === 'duplicate') {
    if (!state.duplicate.boards[board]) state.duplicate.boards[board] = { t1: emptyContract(), t2: emptyContract() };
    if (!state.duplicate.boards[board].t1) state.duplicate.boards[board].t1 = emptyContract();
    if (!state.duplicate.boards[board].t2) state.duplicate.boards[board].t2 = emptyContract();
    return state.duplicate.boards[board];
  } else {
    if (!state.milton.boards[board]) state.milton.boards[board] = { hcp: '', ...emptyContract() };
    return state.milton.boards[board];
  }
}
function emptyContract() { return { level: '', strain: '', dbl: '', decl: '', result: '', updatedAt: null, deviceId: null }; }

function readContract(prefix, board) {
  return {
    level: el(`${prefix}-level-${board}`)?.value || '',
    strain: el(`${prefix}-strain-${board}`)?.value || '',
    dbl: el(`${prefix}-dbl-${board}`)?.value || '',
    decl: el(`${prefix}-decl-${board}`)?.value || '',
    result: el(`${prefix}-result-${board}`)?.value || '',
  };
}

function resultOptions(selected) {
  const opts = [['', '—'], ['=', '='], ['+1','+1'],['+2','+2'],['+3','+3'],['+4','+4'],['+5','+5'],['+6','+6'],
    ['-1','-1'],['-2','-2'],['-3','-3'],['-4','-4'],['-5','-5'],['-6','-6'],['-7','-7'],['-8','-8'],['-9','-9'],['-10','-10'],['-11','-11'],['-12','-12'],['-13','-13']];
  return opts.map(([v,l]) => `<option value="${v}" ${selected===v?'selected':''}>${l}</option>`).join('');
}
function contractInputs(prefix, board, c, disabled=false) {
  const dis = disabled ? 'disabled' : '';
  return `<div class="contract-wrap">
    <select class="c-input c-level" id="${prefix}-level-${board}" data-prefix="${prefix}" data-board="${board}" data-field="level" ${dis}>
      <option value="">-</option>
      <option value="PASS" ${c.level==='PASS'?'selected':''}>PASS</option>
      ${[1,2,3,4,5,6,7].map(n=>`<option value="${n}" ${String(c.level)===String(n)?'selected':''}>${n}</option>`).join('')}
    </select>
    <select class="c-input c-strain" id="${prefix}-strain-${board}" data-prefix="${prefix}" data-board="${board}" data-field="strain" ${dis}>
      <option value="">—</option>
      <option value="C" ${c.strain==='C'?'selected':''}>♣</option>
      <option value="D" ${c.strain==='D'?'selected':''}>♦</option>
      <option value="H" ${c.strain==='H'?'selected':''}>♥</option>
      <option value="S" ${c.strain==='S'?'selected':''}>♠</option>
      <option value="NT" ${c.strain==='NT'?'selected':''}>NT</option>
    </select>
    <select class="c-input c-dbl" id="${prefix}-dbl-${board}" data-prefix="${prefix}" data-board="${board}" data-field="dbl" ${dis}>
      <option value="" ${c.dbl===''?'selected':''}> </option>
      <option value="X" ${c.dbl==='X'?'selected':''}>X</option>
      <option value="XX" ${c.dbl==='XX'?'selected':''}>XX</option>
    </select>
    <select class="c-input c-decl" id="${prefix}-decl-${board}" data-prefix="${prefix}" data-board="${board}" data-field="decl" ${dis}>
      <option value="">rozgr.</option>
      <option value="N" ${c.decl==='N'?'selected':''}>N</option>
      <option value="E" ${c.decl==='E'?'selected':''}>E</option>
      <option value="S" ${c.decl==='S'?'selected':''}>S</option>
      <option value="W" ${c.decl==='W'?'selected':''}>W</option>
    </select>
    <select class="c-input c-result" id="${prefix}-result-${board}" data-prefix="${prefix}" data-board="${board}" data-field="result" ${dis}>
      ${resultOptions(c.result)}
    </select>
  </div>`;
}

/* ---------- Duplicate rendering ---------- */
function statusPill(hasEntry, mine) {
  if (hasEntry) return `<span class="status-pill status-ok">wpisane</span>`;
  return `<span class="status-pill status-wait">${mine ? 'czeka na wpis' : 'czeka'}</span>`;
}
function canSeeComparison(board) { return isCaptainView(); }

function renderDuplicate() {
  const d = state.duplicate;
  el('dup-team-a').value = d.teamA;
  el('dup-team-b').value = d.teamB;
  el('dup-boards').value = d.boardsCount;
  el('dup-vp-scale').value = String(d.vpScale);
  el('dup-score-name-a').textContent = d.teamA || 'Drużyna A';
  el('dup-score-name-b').textContent = d.teamB || 'Drużyna B';
  el('dup-total-count').textContent = d.boardsCount;
  renderPlayers();
  renderBoardStrip();
  renderEntryForm();
  renderScoreSheet();
  renderDuplicateTotals();
}

function getCurrentBoard() {
  const max = Number(state.duplicate.boardsCount) || 1;
  state.ui.currentBoard = clampInt(state.ui.currentBoard || 1, 1, max, 1);
  return state.ui.currentBoard;
}

function renderBoardStrip() {
  const strip = el('board-strip');
  if (!strip) return; // strip removed from DOM; board selection via clickable number
  const d = state.duplicate;
  strip.innerHTML = '';
  const cur = getCurrentBoard();
  const active = getActiveTable();
  for (let b = 1; b <= Number(d.boardsCount); b++) {
    const entry = ensureBoardEntry('duplicate', b);
    const mineDone = hasContractData(entry[active]) || (isCaptainView() && hasContractData(entry.t1) && hasContractData(entry.t2));
    const btn = document.createElement('button');
    btn.className = `board-pill ${b===cur?'active':''} ${mineDone?'done':''}`;
    btn.textContent = b;
    btn.onclick = () => { state.ui.currentBoard = b; saveState(); renderBoardStrip(); renderEntryForm(); renderScoreSheet(); };
    strip.appendChild(btn);
  }
}

function renderEntryForm() {
  const b = getCurrentBoard();
  const d = state.duplicate;
  const maxB = Number(d.boardsCount) || 1;
  const meta = getBoardMeta(b);
  const active = getActiveTable();
  const entry = ensureBoardEntry('duplicate', b);
  const c = entry[active] || emptyContract();

  // Update board number display (clickable for direct selection)
  const boardNumEl = el('entry-board-num');
  if (boardNumEl) {
    boardNumEl.textContent = `Board ${b}/${maxB}`;
    // Make board number clickable for direct selection
    boardNumEl.onclick = (e) => {
      e.stopPropagation();
      // Show small board selector
      showBoardSelector(b, maxB);
    };
    boardNumEl.onkeydown = (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        showBoardSelector(b, maxB);
      }
    };
  }

  const vul = el('entry-vul');
  vul.textContent = VUL_LABELS[meta.vulnerability];
  vul.className = `badge-vul ${VUL_CLASSES[meta.vulnerability]}`;
  el('entry-dealer').textContent = meta.dealer;
  // Table label removed from here; visible in application header already

  // fill form
  setEntryChoice('level', c.level || '');
  setEntryChoice('strain', c.strain || '');
  setEntryChoice('dbl', c.dbl || '');
  setEntryChoice('decl', c.decl || '');
  setSelect('entry-result', c.result || '');
  syncEntryContractDetails();

  const score = contractToScore(c, b);
  const scoreEl = el('entry-score');
  scoreEl.textContent = fmtScore(score);
  scoreEl.className = `entry-outcome-value ${scoreClass(score)}`;

  const disabled = isCaptainView();
  ['level','strain','dbl','decl'].forEach(f => entryChoiceButtons(f).forEach(btn => { if (btn.disabled !== undefined) btn.disabled = disabled; }));
  const resSel = el('entry-result');
  if (resSel) resSel.disabled = disabled;
  el('entry-hint').textContent = isCaptainView()
    ? 'W widoku kapitana edycja jest wyłączona. Przełącz na Stół 1/2, aby wpisać wynik.'
    : 'Wybierz kontrakt i rezultat.';
  const fb = el('entry-save-feedback');
  if (fb) {
    clearTimeout(saveFeedbackTimer);
    if (disabled) { fb.textContent = ''; fb.classList.remove('visible', 'muted-state'); }
    else {
      fb.textContent = hasContractData(c) ? 'Wpis zapisany.' : 'Wybierz kontrakt, aby zapisać wynik.';
      fb.classList.add('visible', 'muted-state');
    }
  }
  el('entry-save-next').disabled = disabled;
}

function setSelect(id, val) { const e = el(id); if (e) e.value = val; }

function entryChoiceGroupId(field) { return `entry-${field}-group`; }

function entryChoiceButtons(field) {
  const group = el(entryChoiceGroupId(field));
  if (!group || typeof group.querySelectorAll !== 'function') return [];
  return Array.from(group.querySelectorAll('button'));
}

function setEntryChoice(field, value) {
  entryChoiceButtons(field).forEach(btn => {
    const v = btn.dataset ? btn.dataset.value : null;
    if (btn.classList && typeof btn.classList.toggle === 'function') {
      btn.classList.toggle('selected', v === value);
    }
  });
}

function getEntryChoice(field) {
  let val = '';
  entryChoiceButtons(field).forEach(btn => {
    if (btn.classList && typeof btn.classList.contains === 'function' && btn.classList.contains('selected') && btn.dataset) {
      val = btn.dataset.value;
    }
  });
  return val;
}

function syncEntryContractDetails() {
  const cont = el('entry-contract-details');
  if (!cont) return;
  const level = getEntryChoice('level');
  cont.hidden = !(level && level !== 'PASS');
}

let saveFeedbackTimer = null;
function showSaveFeedback(msg) {
  const node = el('entry-save-feedback');
  if (!node) return;
  if (isCaptainView()) { node.textContent = ''; node.classList.remove('visible', 'muted-state'); return; }
  node.textContent = msg;
  node.classList.add('visible');
  node.classList.remove('muted-state');
  clearTimeout(saveFeedbackTimer);
  saveFeedbackTimer = setTimeout(() => { node.classList.add('muted-state'); node.textContent = 'Zapisano.'; }, 1800);
}

function readEntryFormToState() {
  if (isCaptainView()) return;
  const b = getCurrentBoard();
  const active = getActiveTable();
  const entry = ensureBoardEntry('duplicate', b);
  entry[active] = {
    ...entry[active],
    level: getEntryChoice('level'),
    strain: getEntryChoice('strain'),
    dbl: getEntryChoice('dbl'),
    decl: getEntryChoice('decl'),
    result: (el('entry-result') ? el('entry-result').value : ''),
    updatedAt: new Date().toISOString(),
    deviceId: state.deviceId
  };
  saveState();
}

function renderDuplicateTotals() {
  const d = state.duplicate;
  let impA = 0, impB = 0, played = 0;
  for (let b = 1; b <= Number(d.boardsCount); b++) {
    const entry = ensureBoardEntry('duplicate', b);
    const s1 = contractToScore(entry.t1, b);
    const s2 = contractToScore(entry.t2, b);
    if (s1 !== null && s2 !== null) {
      const diff = s1 - s2;
      const aImp = impFromDiff(diff);
      if (aImp > 0) impA += aImp;
      else if (aImp < 0) impB += -aImp;
      played++;
    }
  }
  const impDiff = impA - impB;
  const vpA = vpFromImpDiff(impDiff, played || Number(d.boardsCount), Number(d.vpScale));
  const vpB = Number(d.vpScale) - vpA;
  if (isCaptainView()) {
    el('dup-imp-a').textContent = impA;
    el('dup-imp-b').textContent = impB;
    el('dup-vp-a').textContent = vpA.toFixed(1);
    el('dup-vp-b').textContent = vpB.toFixed(1);
    el('dup-diff-line').textContent = impDiff === 0 ? `Kompletne: ${played}/${d.boardsCount}. Różnica: 0 IMP` : `Kompletne: ${played}/${d.boardsCount}. Różnica: ${impDiff > 0 ? d.teamA : d.teamB} +${Math.abs(impDiff)} IMP`;
  } else {
    el('dup-imp-a').textContent = '—';
    el('dup-imp-b').textContent = '—';
    el('dup-vp-a').textContent = '—';
    el('dup-vp-b').textContent = '—';
    const mine = getActiveTable();
    const myCount = Array.from({length:Number(d.boardsCount)}, (_,i)=>i+1).filter(b=>hasContractData(ensureBoardEntry('duplicate',b)[mine])).length;
    el('dup-diff-line').textContent = `Twoje wpisy: ${myCount}/${d.boardsCount}. Wynik końcowy w widoku kapitana.`;
  }
  el('dup-played-count').textContent = played;
}

function renderScoreSheet() {
  const d = state.duplicate;
  const active = getActiveTable();
  const showBoth = isCaptainView();
  const cur = getCurrentBoard();
  const rows = [];
  for (let b = 1; b <= Number(d.boardsCount); b++) {
    const entry = ensureBoardEntry('duplicate', b);
    const meta = getBoardMeta(b);
    const s1 = contractToScore(entry.t1, b);
    const s2 = contractToScore(entry.t2, b);
    let aImp = null;
    if (s1 !== null && s2 !== null) aImp = impFromDiff(s1 - s2);
    const t1Text = (showBoth || active === 't1') ? (boardContractText(entry.t1) || '—') : (hasContractData(entry.t1) ? '✓ wpisane' : '—');
    const t2Text = (showBoth || active === 't2') ? (boardContractText(entry.t2) || '—') : (hasContractData(entry.t2) ? '✓ wpisane' : '—');
    rows.push(`<tr class="${b===cur?'active-row':''}" data-goto="${b}">
      <td class="num">${b}</td>
      <td><span class="badge-vul ${VUL_CLASSES[meta.vulnerability]}">${VUL_LABELS[meta.vulnerability]}</span></td>
      <td class="muted">${meta.dealer}</td>
      <td class="sheet-contract">${esc(t1Text)}</td>
      <td class="num mono ${showBoth||active==='t1'?scoreClass(s1):''}">${(showBoth||active==='t1')?fmtScore(s1):'<span class="sheet-muted">—</span>'}</td>
      <td class="sheet-contract">${esc(t2Text)}</td>
      <td class="num mono ${showBoth||active==='t2'?scoreClass(s2):''}">${(showBoth||active==='t2')?fmtScore(s2):'<span class="sheet-muted">—</span>'}</td>
      <td>${showBoth ? impPill(aImp) : '<span class="sheet-muted">—</span>'}</td>
    </tr>`);
  }
  const sheet = el('score-sheet');
  sheet.innerHTML = `
    <table class="sheet-table">
      <thead><tr><th>#</th><th>Zał.</th><th>Rozd.</th><th>Stół 1</th><th>NS</th><th>Stół 2</th><th>NS</th><th>IMP A</th></tr></thead>
      <tbody>${rows.join('')}</tbody>
    </table>`;
  sheet.querySelectorAll('tr[data-goto]').forEach(tr => {
    tr.addEventListener('click', () => {
      state.ui.currentBoard = Number(tr.dataset.goto);
      state.ui.dupSubtab = 'entry';
      saveState();
      applyDupSubtab();
      renderDuplicate();
    });
  });
}

function setText(id, text, cls) { const e = el(id); if (!e) return; e.textContent = text; e.className = `num mono ${cls||''}`.trim(); }
function setHtmlCell(id, html) { const e = el(id); if (!e) return; e.innerHTML = html; }
function setHtml(id, html) { setHtmlCell(id, html); }

function scoreClass(n) {
  if (n === null || n === undefined) return '';
  if (n > 0) return 'score-positive';
  if (n < 0) return 'score-negative';
  return 'score-zero';
}
function impPill(v) {
  if (v === null || v === undefined) return '<span class="imp-pill zero">—</span>';
  if (v === 0) return '<span class="imp-pill tie">0</span>';
  if (v > 0) return `<span class="imp-pill win">+${v}</span>`;
  return `<span class="imp-pill lose">${v}</span>`;
}

/* ---------- Milton rendering ---------- */
function renderMilton() {
  const m = state.milton;
  el('milton-boards').value = m.boardsCount;
  el('milton-ns-name').value = m.nsName;
  el('milton-ew-name').value = m.ewName;
  el('milton-name-ns').textContent = m.nsName || 'NS';
  el('milton-name-ew').textContent = m.ewName || 'EW';
  el('milton-total-count').textContent = m.boardsCount;

  const tbody = el('milton-tbody');
  tbody.innerHTML = '';
  let impNS = 0, impEW = 0, played = 0;

  for (let b = 1; b <= Number(m.boardsCount); b++) {
    const entry = ensureBoardEntry('milton', b);
    const meta = getBoardMeta(b);
    const nsVul = meta.vulnerability === 'NS' || meta.vulnerability === 'both';
    const hcp = entry.hcp === '' ? null : Number(entry.hcp);
    const expected = (hcp !== null && Number.isFinite(hcp)) ? miltonExpected(hcp, nsVul) : null;
    const actual = contractToScore(entry, b);
    let diff = null, nsImp = null, ewImp = null;
    if (expected !== null && actual !== null) {
      diff = actual - expected;
      nsImp = impFromDiff(diff);
      ewImp = -nsImp;
      impNS += nsImp;
      impEW += ewImp;
      played++;
    }

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td class="num">${b}</td>
      <td><span class="badge-vul ${VUL_CLASSES[meta.vulnerability]}">${VUL_LABELS[meta.vulnerability]}</span><span class="dealer-chip">${meta.dealer}</span></td>
      <td class="muted">${meta.dealer}</td>
      <td><input class="c-input c-hcp" id="milton-hcp-${b}" data-board="${b}" data-field="hcp" type="number" min="0" max="40" value="${esc(entry.hcp)}" placeholder="PC"></td>
      <td id="milton-expected-${b}" class="num mono">${expected === null ? '—' : expected}</td>
      <td class="contract-cell">${contractInputs('milton', b, entry)}</td>
      <td id="milton-actual-${b}" class="num mono ${scoreClass(actual)}">${fmtScore(actual)}</td>
      <td id="milton-diff-${b}" class="num mono ${scoreClass(diff)}">${diff === null ? '—' : fmtSigned(diff)}</td>
      <td id="milton-nsimp-${b}">${impPill(nsImp)}</td>
      <td id="milton-ewimp-${b}">${impPill(ewImp)}</td>
    `;
    tbody.appendChild(tr);
  }

  el('milton-imp-ns').textContent = impNS;
  el('milton-imp-ew').textContent = impEW;
  el('milton-played-count').textContent = played;
  const leader = impNS === 0 ? null : (impNS > 0 ? (m.nsName||'NS') : (m.ewName||'EW'));
  const margin = Math.abs(impNS);
  if (!leader) el('milton-diff-line').textContent = 'Saldo: 0 IMP';
  else el('milton-diff-line').textContent = `Saldo: ${leader} +${margin} IMP`;

  bindContractInputs('#milton-tbody', 'milton');
  bindMiltonHcpInputs();
}

function recalcMilton() {
  const m = state.milton;
  let impNS = 0, impEW = 0, played = 0;
  for (let b = 1; b <= Number(m.boardsCount); b++) {
    const entry = ensureBoardEntry('milton', b);
    const meta = getBoardMeta(b);
    const nsVul = meta.vulnerability === 'NS' || meta.vulnerability === 'both';
    const hcp = entry.hcp === '' ? null : Number(entry.hcp);
    const expected = (hcp !== null && Number.isFinite(hcp)) ? miltonExpected(hcp, nsVul) : null;
    const actual = contractToScore(entry, b);
    let diff = null, nsImp = null, ewImp = null;
    if (expected !== null && actual !== null) {
      diff = actual - expected;
      nsImp = impFromDiff(diff);
      ewImp = -nsImp;
      impNS += nsImp;
      impEW += ewImp;
      played++;
    }
    setText(`milton-expected-${b}`, expected === null ? '—' : String(expected), '');
    setText(`milton-actual-${b}`, fmtScore(actual), scoreClass(actual));
    setText(`milton-diff-${b}`, diff === null ? '—' : fmtSigned(diff), scoreClass(diff));
    setHtml(`milton-nsimp-${b}`, impPill(nsImp));
    setHtml(`milton-ewimp-${b}`, impPill(ewImp));
  }
  el('milton-imp-ns').textContent = impNS;
  el('milton-imp-ew').textContent = impEW;
  el('milton-played-count').textContent = played;
  const leader = impNS === 0 ? null : (impNS > 0 ? (m.nsName||'NS') : (m.ewName||'EW'));
  const margin = Math.abs(impNS);
  el('milton-diff-line').textContent = !leader ? 'Saldo: 0 IMP' : `Saldo: ${leader} +${margin} IMP`;
}

function renderMiltonRef() {
  const body = el('milton-ref-body');
  body.innerHTML = MILTON_TABLE.map(r => `<tr><td>${r.pc}</td><td>${r.pre}</td><td>${r.post}</td></tr>`).join('');
}
/* ---------- Event binding ---------- */
function bindContractInputs(containerSelector, mode) {
  const root = document.querySelector(containerSelector);
  if (!root) return;
  root.querySelectorAll('select[data-field], input[data-field]').forEach(inp => {
    inp.onchange = (e) => {
      const t = e.target;
      const board = Number(t.dataset.board);
      const field = t.dataset.field;
      if (mode === 'duplicate') {
        const prefix = t.dataset.prefix; // t1 or t2
        if (isCaptainView()) return;
        if (isTableView() && prefix !== getActiveTable()) return;
        const entry = ensureBoardEntry('duplicate', board);
        entry[prefix][field] = t.value;
        entry[prefix].updatedAt = new Date().toISOString();
        entry[prefix].deviceId = state.deviceId;
        saveState();
        renderDuplicate();
      } else {
        const entry = ensureBoardEntry('milton', board);
        entry[field] = t.value;
        entry.updatedAt = new Date().toISOString();
        saveState();
        recalcMilton();
      }
    };
  });
}

function bindMiltonHcpInputs() {
  document.querySelectorAll('#milton-tbody input[data-field="hcp"]').forEach(inp => {
    inp.oninput = (e) => {
      const board = Number(e.target.dataset.board);
      const entry = ensureBoardEntry('milton', board);
      entry.hcp = e.target.value;
      saveState();
      recalcMilton();
    };
  });
}

function bindSetup() {
  el('dup-team-a').addEventListener('input', e => { state.duplicate.teamA = e.target.value; saveState(); renderDuplicate(); });
  el('dup-team-b').addEventListener('input', e => { state.duplicate.teamB = e.target.value; saveState(); renderDuplicate(); });
  el('dup-boards').addEventListener('change', e => {
    state.duplicate.boardsCount = clampInt(e.target.value, 1, 16, 8);
    saveState(); renderDuplicate();
  });
  bindPlayerInputs();
  el('dup-vp-scale').addEventListener('change', e => {
    state.duplicate.vpScale = Number(e.target.value) || 20;
    saveState(); renderDuplicate();
  });

  el('milton-boards').addEventListener('change', e => {
    state.milton.boardsCount = clampInt(e.target.value, 1, 16, 8);
    saveState(); renderMilton();
  });
  el('milton-ns-name').addEventListener('input', e => { state.milton.nsName = e.target.value; saveState(); renderMilton(); });
  el('milton-ew-name').addEventListener('input', e => { state.milton.ewName = e.target.value; saveState(); renderMilton(); });

  document.querySelectorAll('.mode-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      state.mode = tab.dataset.mode;
      saveState();
      applyMode();
    });
  });

  document.querySelectorAll('.subtab[data-subtab]').forEach(tab => {
    tab.addEventListener('click', () => {
      state.ui.dupSubtab = tab.dataset.subtab;
      saveState();
      applyDupSubtab();
      if (state.ui.dupSubtab === 'entry') renderEntryForm();
      if (state.ui.dupSubtab === 'score') { renderScoreSheet(); renderDuplicateTotals(); }
    });
  });

  // Top bar navigation buttons: Wpis, Wyniki, Dane_meczu
  const topWpis = el('top-wpis');
  const topWyniki = el('top-wyniki');
  const topDane = el('top-dane');
  if (topWpis) {
    topWpis.addEventListener('click', () => {
      state.ui.dupSubtab = 'entry';
      saveState();
      applyDupSubtab();
      renderEntryForm();
    });
  }
  if (topWyniki) {
    topWyniki.addEventListener('click', () => {
      state.ui.dupSubtab = 'score';
      saveState();
      applyDupSubtab();
      renderScoreSheet();
      renderDuplicateTotals();
    });
  }
  if (topDane) {
    topDane.addEventListener('click', () => {
      state.ui.dupSubtab = 'setup';
      saveState();
      applyDupSubtab();
      // Setup card is already rendered as part of duplicate mode
    });
  }

  ['level','strain','dbl','decl'].forEach(f => {
    entryChoiceButtons(f).forEach(btn => {
      btn.addEventListener('click', () => {
        if (isCaptainView()) return;
        const v = btn.dataset ? btn.dataset.value : null;
        if (v === null) return;
        if (btn.classList && btn.classList.contains && btn.classList.contains('selected')) return;
        if (f !== 'level' && getEntryChoice('level') === 'PASS') return;
        setEntryChoice(f, v);
        if (f === 'level' && v === 'PASS') {
          setEntryChoice('strain', '');
          setEntryChoice('dbl', '');
          setEntryChoice('decl', '');
          const res = el('entry-result');
          if (res) res.value = '';
        }
        readEntryFormToState();
        renderEntryForm();
        renderBoardStrip();
        renderScoreSheet();
        renderDuplicateTotals();
        showSaveFeedback('Zapisano automatycznie.');
      });
    });
  });
  const resultSel = el('entry-result');
  if (resultSel) {
    resultSel.addEventListener('change', () => {
      readEntryFormToState();
      renderEntryForm();
      renderBoardStrip();
      renderScoreSheet();
      renderDuplicateTotals();
      showSaveFeedback('Zapisano automatycznie.');
    });
  }
  el('entry-prev').addEventListener('click', () => { const b=getCurrentBoard(); if (b>1) { state.ui.currentBoard=b-1; saveState(); renderBoardStrip(); renderEntryForm(); renderScoreSheet(); } });
  el('entry-next').addEventListener('click', () => { const b=getCurrentBoard(); const max=Number(state.duplicate.boardsCount); if (b<max) { state.ui.currentBoard=b+1; saveState(); renderBoardStrip(); renderEntryForm(); renderScoreSheet(); } });
  el('entry-btn-match-data').addEventListener('click', () => { toggleMatchData(true); });
  el('entry-save-next').addEventListener('click', () => {
    readEntryFormToState();
    const max=Number(state.duplicate.boardsCount);
    if (state.ui.currentBoard < max) state.ui.currentBoard += 1;
    saveState();
    renderBoardStrip(); renderEntryForm(); renderScoreSheet(); renderDuplicateTotals();
    showSaveFeedback('Zapisano. Przejdź do następnego rozdania.');
  });

  el('btn-show-join-qr').addEventListener('click', showJoinQr);
  el('btn-show-qr').addEventListener('click', showMyQr);
  el('btn-import-results').addEventListener('click', () => openScan('import'));
  bindQrDialogs();

  el('btn-reset').addEventListener('click', () => {
    if (!confirm('Wyczyścić bieżący zapis (oba tryby)?')) return;
    state = defaultState();
    saveState();
    renderAll();
    applyMode();
  });

}

function clampInt(v, min, max, def) {
  const n = Number(v);
  if (!Number.isFinite(n)) return def;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function applyMode() {
  const isHome = state.mode === 'home';

  // Hide all mode panels first
  document.querySelectorAll('.mode-panel').forEach(p => p.classList.remove('active'));

  if (isHome) {
    // Show home view
    if (typeof renderHomeView === 'function') renderHomeView();
    const homePanel = document.querySelector('#mode-home');
    if (homePanel) homePanel.classList.add('active');
  } else {
    // Show duplicate mode panel
    const dupPanel = document.querySelector('#mode-duplicate');
    if (dupPanel) dupPanel.classList.add('active');
    // Apply the current subtab (entry, score, setup)
    applyDupSubtab();
  }

  updateRoleUI();

  // Top bar nav buttons (Wpis/Wynik/Dane_meczu) only make sense in the
  // duplicate (match) mode; hide them on the home screen.
  const showTopNav = state.mode === 'duplicate';
  ['top-wpis', 'top-wyniki', 'top-dane'].forEach(id => {
    const b = el(id);
    if (b) b.style.display = showTopNav ? '' : 'none';
  });

  // Show/hide the entire top bar header (Aktywny mecz + role + match meta)
  // only in duplicate mode; hide it on the home screen.
  const header = document.querySelector('.app .header');
  if (header) {
    header.style.display = showTopNav ? '' : 'none';
  }

  // When leaving Match Data mode, reset subtab state
  if (!state.ui.matchDataVisible || isHome) {
    state.ui.mdSubtab = 'exchange';
  }
}

function applyDupSubtab() {
  const sub = state.ui?.dupSubtab || 'entry';
  document.querySelectorAll('.subtab[data-subtab]').forEach(t => t.classList.toggle('active', t.dataset.subtab === sub));
  document.querySelectorAll('.subpanel').forEach(p => p.classList.toggle('active', p.id === `dup-sub-${sub}`));
}

function applyMatchDataSubtab() {
  // First remove active from all subpanels
  document.querySelectorAll('.subpanel').forEach(p => p.classList.remove('active'));
  // Then show only the matching subpanel
  const targetPanel = document.querySelector(`.subpanel#md-sub-${state.ui.mdSubtab}`);
  if (targetPanel) {
    targetPanel.classList.add('active');
  }
  // Update subtab buttons: set active on the matching one
  document.querySelectorAll('.subtab[data-md-subtab]').forEach(t => {
    t.classList.toggle('active', t.dataset.mdsubtab === state.ui.mdSubtab);
  });
}

// Toggle Match Data screen visibility
function toggleMatchData(show) {
  state.ui.matchDataVisible = show;
  state.ui.lastEntryBoard = state.ui.currentBoard;
  saveState();
  applyMode();
  
  if (show) {
    // Save current board before navigating away
    renderBoardStrip();
    renderEntryForm();
  } else {
    // Restore board when returning
    state.ui.currentBoard = state.ui.lastEntryBoard || 1;
    saveState();
    renderBoardStrip();
    renderEntryForm();
  }
}

function getActiveTable() { return state.role === 't2' ? 't2' : 't1'; }
function isCaptainView() { return state.role === 'captain'; }
function isTableView() { return state.role === 't1' || state.role === 't2'; }

function bindPlayerInputs() {
  for (const table of ['t1','t2']) {
    for (const seat of ['N','S','E','W']) {
      const inp = el(`p-${table}-${seat}`);
      if (!inp) continue;
      inp.addEventListener('input', (e) => {
        if (isTableView() && getActiveTable() !== table) return; // only own table in table view
        state.duplicate.players[table][seat] = e.target.value;
        state.duplicate.playersUpdatedAt = state.duplicate.playersUpdatedAt || {};
        state.duplicate.playersUpdatedAt[table] = new Date().toISOString();
        saveState();
        renderPlayers();
      });
    }
  }

  // Inline reminder inputs on the entry screen (current table only)
  for (const seat of ['N','S','E','W']) {
    const inp = el(`entry-p-${seat}`);
    if (!inp) continue;
    inp.addEventListener('input', (e) => {
      if (!isTableView()) return;
      const table = getActiveTable();
      state.duplicate.players[table][seat] = e.target.value;
      state.duplicate.playersUpdatedAt = state.duplicate.playersUpdatedAt || {};
      state.duplicate.playersUpdatedAt[table] = new Date().toISOString();
      saveState();
      renderPlayers();
    });
  }

  const btn = el('btn-fill-names');
  if (btn) {
    btn.addEventListener('click', () => {
      const box = el('player-name-inline');
      if (box) box.style.display = box.style.display === 'none' ? 'block' : 'none';
      btn.textContent = (box && box.style.display !== 'none') ? 'Ukryj' : 'Uzupełnij';
      const first = el('entry-p-N');
      if (first && !first.disabled && box && box.style.display !== 'none') first.focus();
    });
  }
}

function renderPlayers() {
  const d = state.duplicate;
  const teamA = d.teamA || 'Drużyna A';
  const teamB = d.teamB || 'Drużyna B';
  const t1ns = el('players-t1-ns-team'); if (t1ns) t1ns.textContent = teamA;
  const t1ew = el('players-t1-ew-team'); if (t1ew) t1ew.textContent = teamB;
  const t2ns = el('players-t2-ns-team'); if (t2ns) t2ns.textContent = teamB;
  const t2ew = el('players-t2-ew-team'); if (t2ew) t2ew.textContent = teamA;

  for (const table of ['t1','t2']) {
    for (const seat of ['N','S','E','W']) {
      const inp = el(`p-${table}-${seat}`);
      if (!inp) continue;
      inp.value = d.players?.[table]?.[seat] || '';
      const own = isCaptainView() || (isTableView() && getActiveTable() === table);
      inp.disabled = !own;
    }
    const box = el(`players-${table}-box`);
    if (box) box.style.opacity = (isCaptainView() || (isTableView() && getActiveTable() === table)) ? '1' : '0.7';
  }

  // Inline entry-screen reminder for the current table only
  const reminder = el('player-name-reminder');
  const inlineBox = el('player-name-inline');
  const inlineTitle = el('player-name-inline-title');
  const inlineTeams = el('player-name-inline-teams');
  const btn = el('btn-fill-names');
  const showForCurrentTable = state.mode === 'duplicate' && isTableView();
  const active = getActiveTable();
  const missing = ['N','S','E','W'].some(seat => !((d.players?.[active]?.[seat] || '').trim()));
  const nsTeam = active === 't1' ? teamA : teamB;
  const ewTeam = active === 't1' ? teamB : teamA;

  if (reminder) reminder.style.display = showForCurrentTable && missing ? 'block' : 'none';
  if (inlineTitle) inlineTitle.textContent = `Nazwiska graczy (${active === 't1' ? 'Stół 1' : 'Stół 2'})`;
  if (inlineTeams) inlineTeams.textContent = `Para NS: ${nsTeam} • Para EW: ${ewTeam}`;
  if (btn) {
    btn.style.display = showForCurrentTable && missing ? 'inline-flex' : 'none';
    btn.textContent = (inlineBox && inlineBox.style.display !== 'none') ? 'Ukryj' : 'Uzupełnij';
  }
  if (inlineBox && (!showForCurrentTable || !missing)) inlineBox.style.display = 'none';

  for (const seat of ['N','S','E','W']) {
    const inp = el(`entry-p-${seat}`);
    if (!inp) continue;
    inp.value = d.players?.[active]?.[seat] || '';
    inp.disabled = !showForCurrentTable;
  }
}

function formatMatchStart(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('pl-PL', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function updateRoleUI() {
  const meta = el('match-meta');
  if (!meta) return;
  const isHome = state.mode === 'home';
  // Always show date/time in duplicate mode, role in home mode
  if (state.mode === 'milton') {
    meta.textContent = 'Sesja lokalna';
  } else if (isHome) {
    meta.textContent = 'Wybierz działanie';
  } else {
    const who = isCaptainView() ? 'Widok kapitana' : (state.role === 't1' ? 'Stół 1' : 'Stół 2');
    // Show date/time when createdAt is available, otherwise role only
    const when = state.createdAt ? formatMatchStart(state.createdAt) : '';
    // Always show at least the role
    meta.textContent = who;
    // Append date/time if available
    if (when) meta.textContent += ` • ${when}`;
  }
}

/**
 * Show a small board number selector for direct board selection.
 * Renders a temporary inline selector beneath the entry head.
 */
function showBoardSelector(currentBoard, maxBoard) {
  const existing = document.querySelector('.board-selector-overlay');
  if (existing) existing.remove();

  const overlay = document.createElement('div');
  overlay.className = 'board-selector-overlay';
  overlay.style.position = 'absolute';
  overlay.style.left = el('entry-board-num')?.offsetLeft + 'px' || '0';
  overlay.style.top = (el('entry-board-num')?.offsetTop || 0) + el('entry-board-num')?.offsetHeight + 4 + 'px';
  overlay.style.zIndex = '1000';
  overlay.style.background = '#fffdf9';
  overlay.style.border = '1px solid #d8ddd3';
  overlay.style.borderRadius = '14px';
  overlay.style.padding = '8px';
  overlay.style.minWidth = '120px';
  overlay.style.boxShadow = '0 8px 24px rgba(31, 42, 31, 0.06)';
  overlay.style.fontFamily = 'inherit';

  const html = [
    `<div style="font-size:12px; color:var(--muted); margin-bottom:6px; font-weight:700;">Wybierz rozdanie</div>`,
    `<div style="display:flex; flex-direction:column; gap:2px;">`
  ];
  for (let b = 1; b <= maxBoard; b++) {
    const sel = b === currentBoard
      ? `style="background:var(--green); color:#fff; border-radius:4px;"`
      : `style="border:1px solid var(--line); border-radius:4px; padding:2px 6px;"`
    html.push(`<div ${sel} class="board-selector-item" data-board="${b}" style="cursor:pointer;${sel}">${b}</div>`);
  }
  html.push('</div>');
  html.push(`<div style="margin-top:6px; font-size:11px; color:var(--muted);"><span style="float:left;">Anuluj: Esc</span><span style="float:right; margin-right:-4px;">Zapisz: Enter</span></div>`);
  overlay.innerHTML = html.join('');

  // Add click handlers for board selection
  overlay.querySelectorAll('.board-selector-item').forEach(item => {
    item.addEventListener('click', () => {
      const newBoard = Number(item.dataset.board);
      state.ui.currentBoard = newBoard;
      saveState();
      renderBoardStrip();
      renderEntryForm();
      renderScoreSheet();
      renderDuplicateTotals();
      // Remove overlay after selection
      overlay.remove();
    });
    // Also handle Enter key
    item.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        const newBoard = Number(item.dataset.board);
        state.ui.currentBoard = newBoard;
        saveState();
        renderBoardStrip();
        renderEntryForm();
        renderScoreSheet();
        renderDuplicateTotals();
        overlay.remove();
      }
    });
  });

  // Handle Escape to close
  overlay.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      overlay.remove();
    }
  });

  document.body.appendChild(overlay);
}

/* ---------- QR / sync ---------- */
function compactContract(c) {
  // compact for payload
  const o = {};
  if (c.level) o.l = c.level;
  if (c.strain) o.s = c.strain;
  if (c.dbl) o.x = c.dbl;
  if (c.decl) o.d = c.decl;
  if (c.result) o.r = c.result;
  if (c.hcp !== undefined && c.hcp !== '') o.h = c.hcp;
  if (c.updatedAt) o.t = c.updatedAt;
  return o;
}
function expandContract(o) {
  return { level: o.l || '', strain: o.s || '', dbl: o.x || '', decl: o.d || '', result: o.r || '', hcp: o.h ?? '', updatedAt: o.t || null, deviceId: null };
}
function hasContractData(c) {
  return !!(c && (c.level || c.strain || c.decl || c.result));
}

function buildJoinPayload() {
  const d = state.duplicate;
  return {
    v: 1, kind: 'join',
    match: { id: state.matchId, type: 'duplicate', boardsCount: Number(d.boardsCount), teamA: d.teamA, teamB: d.teamB, vpScale: Number(d.vpScale) }
  };
}
function buildResultsPayload(tableId) {
  const d = state.duplicate;
  const results = [];
  for (let b = 1; b <= Number(d.boardsCount); b++) {
    const entry = ensureBoardEntry('duplicate', b);
    const c = entry[tableId] || emptyContract();
    if (hasContractData(c)) {
      results.push({ b, ...compactContract(c) });
    }
  }
  return {
    v: 1, kind: 'results', matchId: state.matchId, tableId, deviceId: state.deviceId,
    exportedAt: new Date().toISOString(),
    players: normalizePlayers(d.players?.[tableId]),
    results
  };
}

function encodePayload(obj) { return JSON.stringify(obj); }
function decodePayload(text) {
  const t = (text || '').trim();
  if (!t) throw new Error('Pusty kod.');
  // allow pasted with surrounding text
  const m = t.match(/\{[\s\S]*\}/);
  const json = m ? m[0] : t;
  const obj = JSON.parse(json);
  if (!obj || typeof obj !== 'object') throw new Error('Nieprawidłowy format.');
  return obj;
}

function renderQrTo(container, text) {
  container.innerHTML = '';
  try {
    if (typeof qrcode !== 'function') throw new Error('Brak biblioteki QR');
    // choose type number automatically; try a few sizes
    let qr = null;
    for (let type = 0; type <= 40; type++) {
      try { qr = qrcode(type, 'M'); qr.addData(text); qr.make(); break; } catch (e) { qr = null; }
    }
    if (!qr) throw new Error('Kod QR za duży');
    container.innerHTML = qr.createSvgTag({ scalable: true, margin: 2 });
  } catch (e) {
    container.innerHTML = `<p class="muted">Nie udało się wygenerować QR (${esc(e.message)}). Użyj kodu tekstowego poniżej.</p>`;
  }
}

let scanStream = null;
let scanTimer = null;
let scanMode = null; // 'join' | 'import'

function openQrDialog(title, desc, payloadObj) {
  const text = encodePayload(payloadObj);
  el('qr-title').textContent = title;
  el('qr-desc').textContent = desc;
  el('qr-text').value = text;
  renderQrTo(el('qr-visual'), text);
  const dlg = el('qr-dialog');
  if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open','');
}

function showMyQr() {
  const d = state.duplicate;
  // show both: join QR and results QR info; prefer results for current role, or join.
  const tableId = getActiveTable();
  // If table view, show results payload for this table; also useful to show join when t1.
  const payload = buildResultsPayload(tableId);
  const title = `Mój QR wyników (${tableId === 't1' ? 'Stół 1' : 'Stół 2'})`;
  const desc = `Pokaż ten kod kapitanowi/drugiemu stołowi do zeskanowania. Zawiera tylko wyniki ${tableId === 't1' ? 'Stołu 1' : 'Stołu 2'} dla meczu ${state.matchId}.`;
  // also include a small action: switch? We'll add join info in text.
  openQrDialog(title, desc, payload);
}

function showJoinQr() {
  openQrDialog('QR dołączenia do meczu', 'Drugi stół skanuje ten kod, aby dołączyć do tego samego meczu jako Stół 2.', buildJoinPayload());
}

function newMatch() {
  if (!confirm('Założyć nowy mecz? Wyczyści to bieżące rozdania na tym urządzeniu.')) return;
  const d = state.duplicate;
  state.matchId = uid('m');
  state.createdAt = new Date().toISOString();
  state.role = 't1';
  state.captainUnlocked = false;
  d.boards = {};
  d.players = { t1:{N:'',S:'',E:'',W:''}, t2:{N:'',S:'',E:'',W:''} };
  saveState();
  renderAll();
  updateRoleUI();
  openWizard(true);
}

function closeQrDialog() { const d = el('qr-dialog'); if (d.close) d.close(); else d.removeAttribute('open'); }

async function copyQrText() {
  const text = el('qr-text').value;
  try { await navigator.clipboard.writeText(text); el('qr-desc').textContent = 'Skopiowano kod.'; }
  catch { el('qr-text').select(); document.execCommand('copy'); el('qr-desc').textContent = 'Skopiowano kod.'; }
}
function downloadQrJson() {
  const text = el('qr-text').value;
  const blob = new Blob([text], { type: 'application/json;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `bridge-${state.matchId}-payload.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function bindQrDialogs() {
  el('qr-close').addEventListener('click', closeQrDialog);
  el('qr-copy').addEventListener('click', copyQrText);
  el('qr-download').addEventListener('click', downloadQrJson);
  el('qr-dialog').addEventListener('click', (e) => { if (e.target === el('qr-dialog')) closeQrDialog(); });

  el('scan-close').addEventListener('click', closeScan);
  el('scan-start').addEventListener('click', startScan);
  el('scan-stop').addEventListener('click', stopScan);
  el('scan-apply').addEventListener('click', applyScanInput);
  el('scan-file').addEventListener('change', handleScanFile);
  el('scan-dialog').addEventListener('click', (e) => { if (e.target === el('scan-dialog')) closeScan(); });
}

function closeScoreConfirmation() {
  const d = el('score-confirmation');
  if (d.close) d.close(); else d.removeAttribute('open');
}

function openScoreConfirmation(boardNumber, t1Contract, t1Decl, t1Result, score) {
  const dlg = el('score-confirmation');
  el('score-confirm-board').textContent = `Rozdanie: ${boardNumber}`;
  
  // Fill form with current entry data
  setSelect('score-confirm-level', t1Contract?.level || '');
  setSelect('score-confirm-strain', t1Contract?.strain || '');
  setSelect('score-confirm-dbl', t1Contract?.dbl || '');
  setSelect('score-confirm-decl', t1Contract?.decl || '');
  setSelect('score-confirm-result', t1Contract?.result || '');
  
  el('score-confirm-score').textContent = score !== null ? score : '—';
  
  // Show comparison if other table's result is available
  const otherTable = state.role === 't1' ? 't2' : 't1';
  const otherEntry = state.duplicate.boards[Number(boardNumber)]?.[otherTable];
  const otherHasData = otherEntry && hasContractData(otherEntry);
  
  const comparisonDiv = el('score-confirm-comparison');
  if (otherHasData) {
    comparisonDiv.style.display = 'block';
    el('score-confirm-other-score').textContent = '—';
    el('score-confirm-imp-diff').textContent = '—';
  } else {
    comparisonDiv.style.display = 'none';
  }
  
  if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open','');
}

function bindScoreConfirmationDialogs() {
  el('score-confirm-close').addEventListener('click', closeScoreConfirmation);
  el('score-confirm-edit').addEventListener('click', () => {
    el('score-confirm-status').textContent = 'Możesz edytować pola poniżej';
  });
  el('score-confirm-confirm').addEventListener('click', () => {
    const board = getCurrentBoard();
    readEntryFormToState();
    saveState();
    renderEntryForm();
    renderBoardStrip();
    renderScoreSheet();
    renderDuplicateTotals();
    
    el('score-confirm-title').textContent = 'Zapisano wynik';
    el('score-confirm-board').textContent = `Rozdanie: ${board}`;
    el('score-confirm-level').disabled = true;
    el('score-confirm-strain').disabled = true;
    el('score-confirm-dbl').disabled = true;
    el('score-confirm-decl').disabled = true;
    el('score-confirm-result').disabled = true;
    el('score-confirm-edit').style.display = 'none';
    el('score-confirm-confirm').textContent = 'Zatwierdź';
    el('score-confirm-next').style.display = 'inline-block';
    
    el('score-confirm-next').onclick = () => {
      closeScoreConfirmation();
      const max = Number(state.duplicate.boardsCount);
      if (state.ui.currentBoard < max) {
        state.ui.currentBoard += 1;
        saveState();
        renderBoardStrip();
        renderEntryForm();
        renderScoreSheet();
        renderDuplicateTotals();
        showSaveFeedback('Zapisano. Przejdź do następnego rozdania.');
      } else {
        closeScoreConfirmation();
        showSaveFeedback('To ostatnie rozdanie. Mecz zakończono.');
      }
    };
  });
  el('score-confirmation').addEventListener('click', (e) => {
    if (e.target === el('score-confirmation')) closeScoreConfirmation();
  });
}

function openScan(mode) {
  scanMode = mode;
  el('scan-input').value = '';
  el('scan-status').textContent = '';
  el('scan-title').textContent = mode === 'join' ? 'Dołącz do meczu' : 'Importuj wyniki drugiego stołu';
  el('scan-desc').textContent = mode === 'join'
    ? 'Zeskanuj QR od założyciela meczu albo wklej kod JSON. Dołączysz jako Stół 2.'
    : 'Zeskanuj QR / wklej kod JSON / wczytaj plik z wynikami drugiego stołu.';
  const dlg = el('scan-dialog');
  if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open','');
}

function closeScan() {
  stopScan();
  const d = el('scan-dialog');
  if (d.close) d.close(); else d.removeAttribute('open');
}

async function startScan() {
  el('scan-status').textContent = 'Uruchamiam kamerę...';
  try {
    stopScan();
    scanStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    const video = el('scan-video');
    video.srcObject = scanStream;
    await video.play();
    el('scan-status').textContent = 'Skieruj kamerę na kod QR.';
    tickScan();
  } catch (e) {
    el('scan-status').textContent = 'Nie udało się uruchomić kamery. Użyj wklejenia kodu lub pliku JSON.';
  }
}

function stopScan() {
  if (scanTimer) { cancelAnimationFrame(scanTimer); scanTimer = null; }
  if (scanStream) { scanStream.getTracks().forEach(t => t.stop()); scanStream = null; }
  const video = el('scan-video');
  if (video) { video.srcObject = null; }
}

function tickScan() {
  const video = el('scan-video');
  if (!video || !scanStream) return;
  if (video.readyState === video.HAVE_ENOUGH_DATA) {
    const canvas = el('scan-canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    // jsQR UMD: window.jsQR or global jsQR (from bundle)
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
  reader.onload = () => { el('scan-input').value = String(reader.result || ''); el('scan-status').textContent = `Wczytano plik: ${file.name}`; };
  reader.readAsText(file);
  e.target.value = '';
}

function applyScanInput() {
  try {
    const payload = decodePayload(el('scan-input').value);
    if (payload.kind === 'join') {
      applyJoinPayload(payload);
    } else if (payload.kind === 'results') {
      applyResultsPayload(payload);
    } else {
      throw new Error('Nieznany typ payloadu.');
    }
  } catch (e) {
    el('scan-status').textContent = `Błąd: ${e.message}`;
  }
}

function applyJoinPayload(payload) {
  if (!payload.match || !payload.match.id) throw new Error('Brak danych meczu.');
  const m = payload.match;
  state.matchId = m.id;
  state.mode = 'duplicate';
  state.role = 't2';
  state.captainUnlocked = false;
  state.duplicate.teamA = m.teamA || state.duplicate.teamA;
  state.duplicate.teamB = m.teamB || state.duplicate.teamB;
  state.duplicate.boardsCount = clampInt(m.boardsCount || 8, 1, 16, 8);
  state.duplicate.vpScale = Number(m.vpScale) || 20;
  state.duplicate.boards = {};
  state.duplicate.players = { t1:{N:'',S:'',E:'',W:''}, t2:{N:'',S:'',E:'',W:''} };
  state.ui = state.ui || {};
  state.ui.lastActiveMode = 'duplicate';
  state.ui.dupSubtab = 'entry';
  state.ui.currentBoard = 1;
  state.ui.onboarded = true;
  saveState();
  renderAll();
  applyMode();
  el('scan-status').textContent = `Dołączono do meczu ${m.id} jako Stół 2.`;
  setTimeout(closeScan, 600);
}

function applyResultsPayload(payload) {
  if (!payload.matchId || !payload.tableId || !Array.isArray(payload.results)) throw new Error('Brak danych wyników.');
  if (payload.matchId !== state.matchId) {
    const ok = confirm(`Payload pochodzi z innego meczu (${payload.matchId}). Zaimportować i przełączyć na ten mecz?`);
    if (!ok) return;
    state.matchId = payload.matchId;
    state.duplicate.boards = {};
  }
  const tableId = payload.tableId === 't2' ? 't2' : 't1';
  let imported = 0;
  for (const r of payload.results) {
    const b = Number(r.b);
    if (!Number.isFinite(b) || b < 1 || b > 16) continue;
    const entry = ensureBoardEntry('duplicate', b);
    const incoming = expandContract(r);
    incoming.deviceId = payload.deviceId || null;
    const current = entry[tableId] || emptyContract();
    const curT = current.updatedAt ? Date.parse(current.updatedAt) : 0;
    const incT = incoming.updatedAt ? Date.parse(incoming.updatedAt) : 0;
    const currentHas = hasContractData(current);
    const incomingHas = hasContractData(incoming);
    if (!incomingHas) continue;
    if (!currentHas || incT >= curT) {
      entry[tableId] = { ...emptyContract(), ...incoming };
      imported++;
    }
  }
  if (payload.players) {
    const incPlayers = normalizePlayers(payload.players);
    const local = normalizePlayers(state.duplicate.players?.[tableId]);
    const localHas = Object.values(local).some(Boolean);
    const incHas = Object.values(incPlayers).some(Boolean);
    if (incHas || !localHas) state.duplicate.players[tableId] = incPlayers;
  }
  saveState();
  renderAll();
  updateRoleUI();
  el('scan-status').textContent = `Zaimportowano ${imported} rozdań (${tableId === 't1' ? 'Stół 1' : 'Stół 2'}).`;
  setTimeout(closeScan, 700);
}

function pad(s, n) { s = String(s ?? ''); return s.length >= n ? s : s + ' '.repeat(n - s.length); }
function nowStamp() {
  const d = new Date();
  const p = (n) => String(n).padStart(2,'0');
  return `${d.getFullYear()}${p(d.getMonth()+1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
}
function boardContractText(entry) {
  if (!entry || !entry.level) return '';
  if (entry.level === 'PASS') return 'PASS';
  if (!entry.strain || !entry.decl || entry.result === '') return '';
  const strain = {C:'C',D:'D',H:'H',S:'S',NT:'NT'}[entry.strain] || entry.strain;
  return `${entry.level}${strain}${entry.dbl || ''} ${entry.decl} ${entry.result}`;
}

function playersLine(tableId) {
  const p = normalizePlayers(state.duplicate.players?.[tableId]);
  const parts = ['N','S','E','W'].map(k => p[k] ? `${k}:${p[k]}` : null).filter(Boolean);
  return parts.length ? parts.join(', ') : '';
}
function buildDuplicateExport() {
  const d = state.duplicate;
  let impA = 0, impB = 0, played = 0;
  const rows = [];
  for (let b = 1; b <= Number(d.boardsCount); b++) {
    const entry = ensureBoardEntry('duplicate', b);
    const meta = getBoardMeta(b);
    const s1 = contractToScore(entry.t1, b);
    const s2 = contractToScore(entry.t2, b);
    let aImp = null, bImp = null;
    if (s1 !== null && s2 !== null) {
      const diff = s1 - s2;
      aImp = impFromDiff(diff); bImp = -aImp;
      if (aImp > 0) impA += aImp; else if (aImp < 0) impB += -aImp;
      played++;
    }
    rows.push({ b, vul: VUL_LABELS[meta.vulnerability], dl: meta.dealer, t1: boardContractText(entry.t1), s1, t2: boardContractText(entry.t2), s2, aImp, bImp });
  }
  const impDiff = impA - impB;
  const vpA = vpFromImpDiff(impDiff, played || Number(d.boardsCount), Number(d.vpScale));
  const vpB = Number(d.vpScale) - vpA;
  const lines = [];
  lines.push(`Bridge Counter — mecz duplicate`);
  lines.push(`${d.teamA} vs ${d.teamB}`);
  const p1 = playersLine('t1'); const p2 = playersLine('t2');
  if (p1) lines.push(`Stół 1: ${p1}`);
  if (p2) lines.push(`Stół 2: ${p2}`);
  lines.push(`Wynik: ${d.teamA} ${vpA.toFixed(1)} VP (${impA} IMP) | ${d.teamB} ${vpB.toFixed(1)} VP (${impB} IMP)`);
  lines.push(`Rozegrano: ${played}/${d.boardsCount}`);
  lines.push('');
  lines.push([pad('#',3),pad('Zał',5),pad('Rozd',5),pad('Stół1',14),pad('NS1',7),pad('Stół2',14),pad('NS2',7),pad('A',5),pad('B',5)].join(' '));
  for (const r of rows) {
    lines.push([pad(r.b,3),pad(r.vul,5),pad(r.dl,5),pad(r.t1||'-',14),pad(r.s1??'',7),pad(r.t2||'-',14),pad(r.s2??'',7),pad(r.aImp??'',5),pad(r.bImp??'',5)].join(' '));
  }
  return { text: lines.join('\n'), filename: `bridge-counter-duplicate-${nowStamp()}.csv`, csv: duplicateCsv(rows, d, {impA,impB,vpA,vpB,played}) };
}

function duplicateCsv(rows, d, sum) {
  const escCsv = (v) => `"${String(v ?? '').replace(/"/g,'""')}"`;
  const out = [];
  out.push(['Mecz duplicate', d.teamA, d.teamB, `VP ${sum.vpA.toFixed(1)}-${sum.vpB.toFixed(1)}`, `IMP ${sum.impA}-${sum.impB}`].map(escCsv).join(';'));
  out.push(['Stol 1', playersLine('t1'), 'Stol 2', playersLine('t2')].map(escCsv).join(';'));
  out.push(['#','Zalozenia','Rozdajacy','Stol1 kontrakt','Stol1 NS','Stol2 kontrakt','Stol2 NS','IMP A','IMP B'].map(escCsv).join(';'));
  for (const r of rows) out.push([r.b,r.vul,r.dl,r.t1,r.s1??'',r.t2,r.s2??'',r.aImp??'',r.bImp??''].map(escCsv).join(';'));
  return out.join('\n');
}

function buildMiltonExport() {
  const m = state.milton;
  let impNS = 0, impEW = 0, played = 0;
  const rows = [];
  for (let b = 1; b <= Number(m.boardsCount); b++) {
    const entry = ensureBoardEntry('milton', b);
    const meta = getBoardMeta(b);
    const nsVul = meta.vulnerability === 'NS' || meta.vulnerability === 'both';
    const hcp = entry.hcp === '' ? null : Number(entry.hcp);
    const expected = (hcp !== null && Number.isFinite(hcp)) ? miltonExpected(hcp, nsVul) : null;
    const actual = contractToScore(entry, b);
    let diff = null, nsImp = null, ewImp = null;
    if (expected !== null && actual !== null) {
      diff = actual - expected; nsImp = impFromDiff(diff); ewImp = -nsImp; impNS += nsImp; impEW += ewImp; played++;
    }
    rows.push({ b, vul: VUL_LABELS[meta.vulnerability], dl: meta.dealer, hcp: hcp ?? '', expected: expected ?? '', contract: boardContractText(entry), actual: actual ?? '', diff: diff ?? '', nsImp: nsImp ?? '', ewImp: ewImp ?? '' });
  }
  const lines = [];
  lines.push(`Bridge Counter — zapis miltonowy`);
  lines.push(`${m.nsName} vs ${m.ewName}`);
  lines.push(`Wynik: ${m.nsName} ${impNS} IMP | ${m.ewName} ${impEW} IMP`);
  lines.push(`Rozegrano: ${played}/${m.boardsCount}`);
  lines.push('');
  lines.push([pad('#',3),pad('Zał',5),pad('PC',4),pad('Ocz',6),pad('Kontrakt',14),pad('Zapis',7),pad('Różn',7),pad('NS',5),pad('EW',5)].join(' '));
  for (const r of rows) lines.push([pad(r.b,3),pad(r.vul,5),pad(r.hcp,4),pad(r.expected,6),pad(r.contract||'-',14),pad(r.actual,7),pad(r.diff===''?'':(Number(r.diff)>0?'+':'')+r.diff,7),pad(r.nsImp,5),pad(r.ewImp,5)].join(' '));
  return { text: lines.join('\n'), filename: `bridge-counter-milton-${nowStamp()}.csv`, csv: miltonCsv(rows, m, {impNS,impEW,played}) };
}

function miltonCsv(rows, m, sum) {
  const escCsv = (v) => `"${String(v ?? '').replace(/"/g,'""')}"`;
  const out = [];
  out.push(['Zapis miltonowy', m.nsName, m.ewName, `IMP ${sum.impNS}-${sum.impEW}`].map(escCsv).join(';'));
  out.push(['#','Zalozenia','Rozdajacy','PC NS','Oczekiwany','Kontrakt','Zapis NS','Roznica','IMP NS','IMP EW'].map(escCsv).join(';'));
  for (const r of rows) out.push([r.b,r.vul,r.dl,r.hcp,r.expected,r.contract,r.actual,r.diff,r.nsImp,r.ewImp].map(escCsv).join(';'));
  return out.join('\n');
}

function buildMyTableExport(tableId) {
  const d = state.duplicate;
  const rows = [];
  for (let b = 1; b <= Number(d.boardsCount); b++) {
    const entry = ensureBoardEntry('duplicate', b);
    const meta = getBoardMeta(b);
    const c = entry[tableId] || emptyContract();
    const score = contractToScore(c, b);
    rows.push({ b, vul: VUL_LABELS[meta.vulnerability], dl: meta.dealer, contract: boardContractText(c), score });
  }
  const who = tableId === 't1' ? 'Stół 1' : 'Stół 2';
  const lines = [];
  lines.push(`Bridge Counter — moje wpisy (${who})`);
  lines.push(`Mecz: ${state.matchId}`);
  lines.push(`${d.teamA} vs ${d.teamB}`);
  const p = playersLine(tableId);
  if (p) lines.push(`Zawodnicy: ${p}`);
  lines.push('');
  lines.push([pad('#',3),pad('Zał',5),pad('Rozd',5),pad('Kontrakt',14),pad('Zapis NS',8)].join(' '));
  for (const r of rows) lines.push([pad(r.b,3),pad(r.vul,5),pad(r.dl,5),pad(r.contract||'-',14),pad(r.score??'',8)].join(' '));
  const escCsv = (v) => `"${String(v ?? '').replace(/"/g,'""')}"`;
  const csv = [
    ['Moje wpisy', who, state.matchId, d.teamA, d.teamB].map(escCsv).join(';'),
    ['#','Zalozenia','Rozdajacy','Kontrakt','Zapis NS'].map(escCsv).join(';'),
    ...rows.map(r => [r.b,r.vul,r.dl,r.contract,r.score??''].map(escCsv).join(';'))
  ].join('\n');
  return { text: lines.join('\n'), filename: `bridge-counter-${tableId}-${nowStamp()}.csv`, csv };
}

let lastExport = null;
function openExport() {
  if (state.mode === 'duplicate' && isTableView()) {
    lastExport = buildMyTableExport(getActiveTable());
    el('export-desc').textContent = 'Eksport widoku stołu: tylko Twoje wpisy (bez wyników drugiego stołu). Pełny wynik meczu: widok kapitana.';
  } else {
    lastExport = state.mode === 'milton' ? buildMiltonExport() : buildDuplicateExport();
    el('export-desc').textContent = 'Udostępnij przez WhatsApp/e-mail albo pobierz plik CSV. (Na telefonie: „Udostępnij”.)';
  }
  el('export-text').value = lastExport.text;
  const dlg = el('export-dialog');
  if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open','');
}

async function copyExport() {
  if (!lastExport) return;
  try { await navigator.clipboard.writeText(lastExport.text); el('export-desc').textContent = 'Skopiowano tekst do schowka.'; }
  catch { el('export-text').select(); document.execCommand('copy'); el('export-desc').textContent = 'Skopiowano tekst do schowka.'; }
}

function downloadCsv() {
  if (!lastExport) return;
  const blob = new Blob(['\uFEFF' + lastExport.csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = lastExport.filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

async function shareExport() {
  if (!lastExport) return;
  const title = state.mode === 'milton' ? 'Wynik brydża (milton)' : 'Wynik brydża (duplicate)';
  if (navigator.share) {
    try {
      await navigator.share({ title, text: lastExport.text });
      return;
    } catch (e) { /* user cancelled or not supported */ }
  }
  await copyExport();
  el('export-desc').textContent = 'Udostępnianie niedostępne — skopiowano tekst (wklej do WhatsApp).';
}

function renderAll() {
  renderDuplicate();
  renderMilton();
  renderMiltonRef();
}

bindSetup();
bindWizard();
if (typeof initHomeFlows === 'function') initHomeFlows();
let wizardStep = 1;
/* ---------- Onboarding Wizard ---------- */
applyMode();
if (!state.ui?.onboarded) {
  state.mode = 'home';
  saveState();
  applyMode();
  if (typeof renderHomeView === 'function') renderHomeView();
} else if (state.mode === 'home') {
  if (typeof renderHomeView === 'function') renderHomeView();
}
/* ---------- Onboarding Wizard ---------- */

function openWizard(isConfiguring = false, flowMode = null, showQrStep = false) {
  const dlg = el('wizard-dialog');
  if (!dlg) return;
  wizardStep = 1;
  const targetMode = flowMode || (pendingNewGame ? pendingNewGame.mode : state.mode);
  updateWizardStepView(targetMode, showQrStep);

  const dupGroup = el('wizard-dup-group');
  const miltonGroup = el('wizard-milton-group');
  const roleRow = el('wizard-role-row');
  const closeBtn = el('wizard-close');
  if (closeBtn) closeBtn.style.display = isConfiguring ? 'inline-block' : 'none';

  if (targetMode === 'duplicate') {
    if (dupGroup) dupGroup.style.display = 'block';
    if (miltonGroup) miltonGroup.style.display = 'none';
    if (roleRow) roleRow.style.display = pendingNewGame ? 'none' : 'block';

    const source = pendingNewGame ? pendingNewGame.duplicate : state.duplicate;
    el('wizard-team-a').value = source.teamA;
    el('wizard-team-b').value = source.teamB;
    el('wizard-boards').value = source.boardsCount;
    el('wizard-vp-scale').value = String(source.vpScale);
    if (pendingNewGame) {
      pendingNewGame.role = 't1';
    }
    el('wizard-role').value = pendingNewGame ? 't1' : (state.role || 't1');
    updateWizardPlayersTitle();
  } else {
    if (dupGroup) dupGroup.style.display = 'none';
    if (miltonGroup) miltonGroup.style.display = 'block';
    if (roleRow) roleRow.style.display = 'none';

    const source = pendingNewGame ? pendingNewGame.milton : state.milton;
    el('wizard-milton-ns').value = source.nsName;
    el('wizard-milton-ew').value = source.ewName;
    el('wizard-milton-boards').value = source.boardsCount;
  }

  if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open','');
}

function closeWizard() {
  pendingNewGame = null;
  const dlg = el('wizard-dialog');
  if (dlg.close) dlg.close(); else dlg.removeAttribute('open');
}

function updateWizardStepView(flowMode = 'duplicate', showQrStep = false) {
  const step1 = el('wizard-step-1');
  const step2 = el('wizard-step-2');
  const backBtn = el('wizard-back');
  const nextBtn = el('wizard-next');
  const submitBtn = el('wizard-submit');
  const title = el('wizard-title');

  if (wizardStep === 1) {
    if (step1) step1.style.display = 'block';
    if (step2) step2.style.display = 'none';
    if (backBtn) backBtn.style.display = 'none';
    if (nextBtn) nextBtn.style.display = flowMode === 'duplicate' && showQrStep ? 'inline-block' : 'none';
    if (submitBtn) submitBtn.style.display = flowMode === 'duplicate' && showQrStep ? 'none' : 'inline-block';
    if (title) title.textContent = flowMode === 'duplicate' ? 'Nowy mecz Duplicate — Konfiguracja' : 'Nowa sesja Milton — Ustawienia';
  } else {
    if (step1) step1.style.display = 'none';
    if (step2) step2.style.display = 'block';
    if (backBtn) backBtn.style.display = 'inline-block';
    if (nextBtn) nextBtn.style.display = 'none';
    if (submitBtn) submitBtn.style.display = 'inline-block';
    if (title) title.textContent = 'Dołączenie drugiego stołu (QR)';

    const payloadObj = buildJoinPayload();
    const payload = encodePayload(payloadObj);
    const qrTextInp = el('wizard-qr-text');
    const qrVisual = el('wizard-qr-visual');
    if (qrTextInp) qrTextInp.value = payload;
    if (qrVisual) renderQrTo(qrVisual, payload);
  }
}

function updateWizardPlayersTitle() {
  const role = el('wizard-role').value;
  const title = el('wizard-players-title');
  if (!title) return;
  if (role === 'captain') title.textContent = 'Zawodnicy Stół 1 (podgląd / edycja)';
  else if (role === 't2') title.textContent = 'Zawodnicy Stołu 2';
  else title.textContent = 'Zawodnicy Stołu 1';
}

function saveWizardSettings() {
  const flowTarget = pendingNewGame ? pendingNewGame : state;
  const mode = flowTarget.mode || state.mode;

  if (mode === 'duplicate') {
    state.mode = 'duplicate';
    state.ui = state.ui || {};
    state.ui.lastActiveMode = 'duplicate';
    state.ui.dupSubtab = 'entry';
    state.ui.currentBoard = 1;
    state.matchId = flowTarget.matchId || state.matchId;
    state.createdAt = flowTarget.createdAt || state.createdAt || new Date().toISOString();
    state.role = el('wizard-role').value;
    if (state.role === 'captain' && !state.captainUnlocked) {
      state.captainUnlocked = true;
    }
    state.duplicate.teamA = el('wizard-team-a').value.trim() || 'Drużyna A';
    state.duplicate.teamB = el('wizard-team-b').value.trim() || 'Drużyna B';
    state.duplicate.boardsCount = clampInt(el('wizard-boards').value, 1, 16, 8);
    state.duplicate.vpScale = Number(el('wizard-vp-scale').value) || 20;

    if (pendingNewGame) {
      state.duplicate.boards = {};
      state.duplicate.players = { t1: { N: '', S: '', E: '', W: '' }, t2: { N: '', S: '', E: '', W: '' } };
      pendingNewGame = null;
    }
  } else {
    state.mode = 'milton';
    state.ui = state.ui || {};
    state.ui.lastActiveMode = 'milton';
    state.matchId = flowTarget.matchId || state.matchId;
    state.createdAt = flowTarget.createdAt || state.createdAt || new Date().toISOString();
    state.milton.nsName = el('wizard-milton-ns').value.trim() || 'NS';
    state.milton.ewName = el('wizard-milton-ew').value.trim() || 'EW';
    state.milton.boardsCount = clampInt(el('wizard-milton-boards').value, 1, 16, 8);

    if (pendingNewGame) {
      state.milton.boards = {};
      pendingNewGame = null;
    }
  }

  state.ui.onboarded = true;
  saveState();
  renderAll();
  applyMode();
}

function bindWizard() {
  const roleSel = el('wizard-role');
  if (roleSel) {
    roleSel.addEventListener('change', () => {
      updateWizardPlayersTitle();
      const role = roleSel.value;
      if (role !== 'captain') {
        const table = role === 't2' ? 't2' : 't1';
        el('wizard-p-N').value = state.duplicate.players?.[table]?.N || '';
        el('wizard-p-S').value = state.duplicate.players?.[table]?.S || '';
        el('wizard-p-E').value = state.duplicate.players?.[table]?.E || '';
        el('wizard-p-W').value = state.duplicate.players?.[table]?.W || '';
      }
    });
  }
  const nextBtn = el('wizard-next');
  if (nextBtn) {
    nextBtn.addEventListener('click', () => {
      saveWizardSettings();
      if (state.mode === 'duplicate') {
        wizardStep = 2;
        updateWizardStepView('duplicate', true);
      } else {
        closeWizard();
      }
    });
  }
  const backBtn = el('wizard-back');
  if (backBtn) {
    backBtn.addEventListener('click', () => {
      wizardStep = 1;
      updateWizardStepView('duplicate', true);
    });
  }
  const submit = el('wizard-submit');
  if (submit) {
    submit.addEventListener('click', () => {
      saveWizardSettings();
      closeWizard();
    });
  }
  const closeBtn = el('wizard-close');
  if (closeBtn) {
    closeBtn.addEventListener('click', closeWizard);
  }
  const setupBtn = el('btn-setup-match');
  if (setupBtn) {
    setupBtn.addEventListener('click', () => openWizard(true, state.mode, false));
  }
}
