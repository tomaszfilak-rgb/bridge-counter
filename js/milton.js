/* Bridge Counter V2 – Milton session screen functionality */

document.addEventListener('DOMContentLoaded', () => {
  initMilton();
});

/* ---------- Initialisation ---------- */
function initMilton() {
  state.mode = 'milton';
  state.ui = state.ui || {};
  state.ui.lastActiveMode = 'milton';
  if (!state.matchId) state.matchId = uid('m');
  if (!state.createdAt) state.createdAt = new Date().toISOString();
  saveState();

  bindMiltonEvents();
  renderMilton();
  renderMiltonRef();
}

/* ---------- Rendering helpers ---------- */
function miltonResultOptions(selected) {
  const opts = [
    ['', '—'], ['=', '='], ['+1', '+1'], ['+2', '+2'], ['+3', '+3'], ['+4', '+4'], ['+5', '+5'], ['+6', '+6'],
    ['-1', '-1'], ['-2', '-2'], ['-3', '-3'], ['-4', '-4'], ['-5', '-5'], ['-6', '-6'], ['-7', '-7'],
    ['-8', '-8'], ['-9', '-9'], ['-10', '-10'], ['-11', '-11'], ['-12', '-12'], ['-13', '-13']
  ];
  return opts.map(([v, label]) => `<option value="${v}" ${selected === v ? 'selected' : ''}>${label}</option>`).join('');
}

function miltonContractInputs(board, c) {
  return `<div class="contract-wrap">
    <select class="c-input c-level" id="milton-level-${board}" data-board="${board}" data-field="level">
      <option value="">-</option>
      <option value="PASS" ${c.level === 'PASS' ? 'selected' : ''}>PASS</option>
      ${[1, 2, 3, 4, 5, 6, 7].map(n => `<option value="${n}" ${String(c.level) === String(n) ? 'selected' : ''}>${n}</option>`).join('')}
    </select>
    <select class="c-input c-strain" id="milton-strain-${board}" data-board="${board}" data-field="strain">
      <option value="">—</option>
      <option value="C" ${c.strain === 'C' ? 'selected' : ''}>♣</option>
      <option value="D" ${c.strain === 'D' ? 'selected' : ''}>♦</option>
      <option value="H" ${c.strain === 'H' ? 'selected' : ''}>♥</option>
      <option value="S" ${c.strain === 'S' ? 'selected' : ''}>♠</option>
      <option value="NT" ${c.strain === 'NT' ? 'selected' : ''}>NT</option>
    </select>
    <select class="c-input c-dbl" id="milton-dbl-${board}" data-board="${board}" data-field="dbl">
      <option value="" ${c.dbl === '' ? 'selected' : ''}> </option>
      <option value="X" ${c.dbl === 'X' ? 'selected' : ''}>X</option>
      <option value="XX" ${c.dbl === 'XX' ? 'selected' : ''}>XX</option>
    </select>
    <select class="c-input c-decl" id="milton-decl-${board}" data-board="${board}" data-field="decl">
      <option value="">rozgr.</option>
      <option value="N" ${c.decl === 'N' ? 'selected' : ''}>N</option>
      <option value="E" ${c.decl === 'E' ? 'selected' : ''}>E</option>
      <option value="S" ${c.decl === 'S' ? 'selected' : ''}>S</option>
      <option value="W" ${c.decl === 'W' ? 'selected' : ''}>W</option>
    </select>
    <select class="c-input c-result" id="milton-result-${board}" data-board="${board}" data-field="result">
      ${miltonResultOptions(c.result)}
    </select>
  </div>`;
}

function miltonImpPill(v) {
  if (v === null || v === undefined) return '<span class="imp-pill zero">—</span>';
  if (v === 0) return '<span class="imp-pill tie">0</span>';
  if (v > 0) return `<span class="imp-pill win">+${v}</span>`;
  return `<span class="imp-pill lose">${v}</span>`;
}

function miltonBoardCalc(board) {
  const entry = ensureMiltonBoardEntry(board);
  const meta = getBoardMeta(board);
  const nsVul = meta.vulnerability === 'NS' || meta.vulnerability === 'both';
  const hcp = (entry.hcp === '' || entry.hcp === null || entry.hcp === undefined) ? null : Number(entry.hcp);
  const expected = (hcp !== null && Number.isFinite(hcp)) ? miltonExpected(hcp, nsVul) : null;
  const actual = contractToScore(entry, board);
  let diff = null, nsImp = null, ewImp = null;
  if (expected !== null && actual !== null) {
    diff = actual - expected;
    nsImp = impFromDiff(diff);
    ewImp = -nsImp;
  }
  return { entry, meta, expected, actual, diff, nsImp, ewImp };
}

/* ---------- Board table ---------- */
function renderMilton() {
  const m = state.milton;
  const boardsCount = Number(m.boardsCount) || 8;
  el('milton-boards').value = boardsCount;
  el('milton-ns-name').value = m.nsName;
  el('milton-ew-name').value = m.ewName;
  el('milton-total-count').textContent = boardsCount;
  updateMiltonNames();

  const tbody = el('milton-tbody');
  tbody.innerHTML = '';
  for (let b = 1; b <= boardsCount; b++) {
    const { entry, meta, expected, actual, diff, nsImp, ewImp } = miltonBoardCalc(b);
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td class="num">${b}</td>
      <td><span class="badge-vul ${VUL_CLASSES[meta.vulnerability]}">${VUL_LABELS[meta.vulnerability]}</span><span class="dealer-chip">${meta.dealer}</span></td>
      <td class="muted">${meta.dealer}</td>
      <td><input class="c-input c-hcp" id="milton-hcp-${b}" data-board="${b}" data-field="hcp" type="number" min="0" max="40" value="${esc(entry.hcp)}" placeholder="PC"></td>
      <td id="milton-expected-${b}" class="num mono">${expected === null ? '—' : expected}</td>
      <td class="contract-cell">${miltonContractInputs(b, entry)}</td>
      <td id="milton-actual-${b}" class="num mono ${scoreClass(actual)}">${fmtScore(actual)}</td>
      <td id="milton-diff-${b}" class="num mono ${scoreClass(diff)}">${diff === null ? '—' : fmtSigned(diff)}</td>
      <td id="milton-nsimp-${b}">${miltonImpPill(nsImp)}</td>
      <td id="milton-ewimp-${b}">${miltonImpPill(ewImp)}</td>
    `;
    tbody.appendChild(tr);
  }
  updateMiltonTotals();
}

function updateMiltonNames() {
  const m = state.milton;
  el('milton-name-ns').textContent = m.nsName || 'NS';
  el('milton-name-ew').textContent = m.ewName || 'EW';
}

function updateMiltonTotals() {
  const m = state.milton;
  let impNS = 0, impEW = 0, played = 0;
  for (let b = 1; b <= Number(m.boardsCount); b++) {
    const { nsImp, ewImp } = miltonBoardCalc(b);
    if (nsImp !== null) {
      impNS += nsImp;
      impEW += ewImp;
      played++;
    }
  }
  el('milton-imp-ns').textContent = impNS;
  el('milton-imp-ew').textContent = impEW;
  el('milton-played-count').textContent = played;
  const leader = impNS === 0 ? null : (impNS > 0 ? (m.nsName || 'NS') : (m.ewName || 'EW'));
  el('milton-diff-line').textContent = !leader ? 'Saldo: 0 IMP' : `Saldo: ${leader} +${Math.abs(impNS)} IMP`;
}

function recalcMilton() {
  const boardsCount = Number(state.milton.boardsCount) || 8;
  for (let b = 1; b <= boardsCount; b++) {
    const { expected, actual, diff, nsImp, ewImp } = miltonBoardCalc(b);
    setMiltonCell(`milton-expected-${b}`, expected === null ? '—' : String(expected), '');
    setMiltonCell(`milton-actual-${b}`, fmtScore(actual), scoreClass(actual));
    setMiltonCell(`milton-diff-${b}`, diff === null ? '—' : fmtSigned(diff), scoreClass(diff));
    const nsCell = el(`milton-nsimp-${b}`);
    if (nsCell) nsCell.innerHTML = miltonImpPill(nsImp);
    const ewCell = el(`milton-ewimp-${b}`);
    if (ewCell) ewCell.innerHTML = miltonImpPill(ewImp);
  }
  updateMiltonTotals();
}

function setMiltonCell(id, text, cls) {
  const node = el(id);
  if (!node) return;
  node.textContent = text;
  node.className = `num mono ${cls || ''}`.trim();
}

function renderMiltonRef() {
  const body = el('milton-ref-body');
  if (!body) return;
  body.innerHTML = MILTON_TABLE.map(r => `<tr><td>${r.pc}</td><td>${r.pre}</td><td>${r.post}</td></tr>`).join('');
}

/* ---------- Event binding ---------- */
function bindMiltonEvents() {
  const homeLink = el('home-link');
  if (homeLink) {
    homeLink.addEventListener('click', (e) => {
      e.preventDefault();
      state.mode = 'home';
      state.ui = state.ui || {};
      state.ui.lastActiveMode = 'milton';
      saveState();
      window.location.href = 'index.html';
    });
  }

  const boardsInp = el('milton-boards');
  if (boardsInp) {
    boardsInp.addEventListener('change', (e) => {
      state.milton.boardsCount = clampInt(e.target.value, 1, 16, 8);
      saveState();
      renderMilton();
    });
  }

  for (const [id, field] of [['milton-ns-name', 'nsName'], ['milton-ew-name', 'ewName']]) {
    const inp = el(id);
    if (inp) {
      inp.addEventListener('input', (e) => {
        state.milton[field] = e.target.value;
        saveState();
        updateMiltonNames();
        updateMiltonTotals();
      });
    }
  }

  const tbody = el('milton-tbody');
  if (!tbody) return;

  tbody.addEventListener('input', (e) => {
    const t = e.target;
    if (!t.matches('input[data-field="hcp"]')) return;
    const entry = ensureMiltonBoardEntry(Number(t.dataset.board));
    entry.hcp = t.value;
    saveState();
    recalcMilton();
  });

  tbody.addEventListener('change', (e) => {
    const t = e.target;
    if (!t.matches('select[data-field]')) return;
    const entry = ensureMiltonBoardEntry(Number(t.dataset.board));
    entry[t.dataset.field] = t.value;
    entry.updatedAt = new Date().toISOString();
    entry.deviceId = state.deviceId;
    saveState();
    recalcMilton();
  });
}
