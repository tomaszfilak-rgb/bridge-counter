/* Bridge Counter V2 – Milton session screen functionality */

document.addEventListener('DOMContentLoaded', () => {
  initI18n();
  initMilton();
});

const MILTON_RESULT_VALUES = [
  '=', '+1', '+2', '+3', '+4', '+5', '+6',
  '-1', '-2', '-3', '-4', '-5', '-6', '-7', '-8', '-9', '-10', '-11', '-12', '-13',
];
const MILTON_RESULT_STEPS = [
  '-13', '-12', '-11', '-10', '-9', '-8', '-7', '-6', '-5', '-4', '-3', '-2', '-1',
  '=', '+1', '+2', '+3', '+4', '+5', '+6',
];

/* ---------- Initialisation ---------- */
function initMilton() {
  state.mode = 'milton';
  state.ui = state.ui || {};
  state.ui.lastActiveMode = 'milton';
  if (!state.matchId) state.matchId = uid('m');
  if (!state.createdAt) state.createdAt = new Date().toISOString();
  if (!saveState()) return;

  bindMiltonEvents();
  renderMilton();
  renderMiltonRef();
}

/* ---------- Rendering helpers ---------- */
function miltonResultOptions(selected) {
  const opts = [['', '—'], ...MILTON_RESULT_VALUES.map((value) => [value, value])];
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
      <option value="">${getLang() === 'en' ? 'declarer' : 'rozgr.'}</option>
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

function miltonBoardNumbers() {
  const boards = state.milton.boards || {};
  return Object.keys(boards)
    .map(Number)
    .filter((board) => Number.isInteger(board) && board > 0 && hasMiltonBoardData(boards[board]))
    .sort((a, b) => a - b);
}

function hasMiltonBoardData(entry) {
  if (!entry || typeof entry !== 'object') return false;
  return ['hcp', 'level', 'strain', 'dbl', 'decl', 'result', 'updatedAt', 'deviceId']
    .some((field) => entry[field] !== '' && entry[field] !== null && entry[field] !== undefined);
}

function nextMiltonBoardNumber() {
  const boards = miltonBoardNumbers();
  return boards.length ? boards[boards.length - 1] + 1 : 1;
}

/* ---------- Board table ---------- */
function renderMilton() {
  const m = state.milton;
  el('milton-ns-name').value = m.nsName;
  el('milton-ew-name').value = m.ewName;
  updateMiltonNames();

  const tbody = el('milton-tbody');
  tbody.innerHTML = '';
  for (const b of miltonBoardNumbers()) {
    const { entry, meta, expected, actual, diff, nsImp, ewImp } = miltonBoardCalc(b);
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td class="num">${b}</td>
      <td><span class="badge-vul ${VUL_CLASSES[meta.vulnerability]}">${VUL_LABELS[meta.vulnerability]}</span><span class="dealer-chip">${meta.dealer}</span></td>
      <td class="muted">${meta.dealer}</td>
      <td><input class="c-input c-hcp" id="milton-hcp-${b}" data-board="${b}" data-field="hcp" type="number" min="0" max="40" value="${esc(entry.hcp)}" placeholder="PC"></td>
      <td id="milton-expected-${b}" class="num mono">${expected === null ? t('common.none') : expected}</td>
      <td class="contract-cell">${miltonContractInputs(b, entry)}</td>
      <td id="milton-actual-${b}" class="num mono ${scoreClass(actual)}">${actual === null ? t('common.none') : actual}</td>
      <td id="milton-diff-${b}" class="num mono ${scoreClass(diff)}">${diff === null ? t('common.none') : fmtSigned(diff)}</td>
      <td id="milton-nsimp-${b}">${miltonImpPill(nsImp)}</td>
      <td id="milton-ewimp-${b}">${miltonImpPill(ewImp)}</td>
    `;
    tbody.appendChild(tr);
  }
  updateMiltonTotals();
}

function updateMiltonNames() {
  const m = state.milton;
  el('milton-name-ns').textContent = m.nsName || t('common.ns');
  el('milton-name-ew').textContent = m.ewName || t('common.ew');
}

function updateMiltonTotals() {
  const m = state.milton;
  let impNS = 0, impEW = 0, played = 0;
  const boards = miltonBoardNumbers();
  for (const b of boards) {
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
  el('milton-total-count').textContent = boards.length;
  const leader = impNS === 0 ? null : (impNS > 0 ? (m.nsName || t('common.ns')) : (m.ewName || t('common.ew')));
  el('milton-diff-line').textContent = !leader ? t('milton.balanceZero') : t('milton.balance', { leader, diff: Math.abs(impNS) });
}

function recalcMilton() {
  for (const b of miltonBoardNumbers()) {
    const { expected, actual, diff, nsImp, ewImp } = miltonBoardCalc(b);
    setMiltonCell(`milton-expected-${b}`, expected === null ? t('common.none') : String(expected), '');
    setMiltonCell(`milton-actual-${b}`, actual === null ? t('common.none') : String(actual), scoreClass(actual));
    setMiltonCell(`milton-diff-${b}`, diff === null ? t('common.none') : fmtSigned(diff), scoreClass(diff));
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
function setMiltonRegistrationChoice(groupId, value) {
  const group = el(groupId);
  if (!group) return;

  group.querySelectorAll('.choice').forEach((button) => {
    button.classList.toggle('selected', value !== null && value !== undefined && button.dataset.value === value);
  });
  const valueInput = el(group.dataset.input);
  if (valueInput) valueInput.value = value || '';
}

function updateMiltonRegistrationResult(value) {
  const resultInput = el('milton-register-result');
  const resultDisplay = el('milton-register-result-display');
  if (!resultInput || !resultDisplay) return;

  const selectedResult = MILTON_RESULT_STEPS.includes(value) ? value : '=';
  const resultIndex = MILTON_RESULT_STEPS.indexOf(selectedResult);
  resultInput.value = selectedResult;
  resultDisplay.textContent = selectedResult;
  const downButton = el('milton-register-result-down');
  const upButton = el('milton-register-result-up');
  if (downButton) downButton.disabled = resultIndex === 0;
  if (upButton) upButton.disabled = resultIndex === MILTON_RESULT_STEPS.length - 1;
}

function changeMiltonRegistrationResult(step) {
  const resultInput = el('milton-register-result');
  const currentIndex = MILTON_RESULT_STEPS.indexOf(resultInput?.value);
  const index = Math.max(0, Math.min(
    MILTON_RESULT_STEPS.length - 1,
    (currentIndex < 0 ? MILTON_RESULT_STEPS.indexOf('=') : currentIndex) + step,
  ));
  updateMiltonRegistrationResult(MILTON_RESULT_STEPS[index]);
}

function resetMiltonRegistrationChoices() {
  for (const groupId of [
    'milton-register-level-group',
    'milton-register-strain-group',
    'milton-register-dbl-group',
    'milton-register-decl-group',
  ]) {
    setMiltonRegistrationChoice(groupId, null);
  }
  const details = el('milton-register-contract-details');
  if (details) details.hidden = true;
  updateMiltonRegistrationResult('=');
}

function bindMiltonEvents() {
  const homeLink = el('home-link');
  if (homeLink) {
    homeLink.addEventListener('click', (e) => {
      e.preventDefault();
      state.mode = 'home';
      state.ui = state.ui || {};
      state.ui.lastActiveMode = 'milton';
      if (saveState()) {
        window.location.href = 'index.html';
      }
    });
  }

  const registrationForm = el('milton-register-form');
  if (registrationForm) {
    registrationForm.addEventListener('submit', (e) => {
      e.preventDefault();
      registerMiltonDeal(registrationForm);
    });
  }
  updateMiltonRegistrationResult(el('milton-register-result')?.value || '=');
  const resultDownButton = el('milton-register-result-down');
  if (resultDownButton) resultDownButton.addEventListener('click', () => changeMiltonRegistrationResult(-1));
  const resultUpButton = el('milton-register-result-up');
  if (resultUpButton) resultUpButton.addEventListener('click', () => changeMiltonRegistrationResult(1));

  for (const groupId of [
    'milton-register-level-group',
    'milton-register-strain-group',
    'milton-register-dbl-group',
    'milton-register-decl-group',
  ]) {
    const group = el(groupId);
    if (!group) continue;
    group.querySelectorAll('.choice').forEach((button) => {
      button.addEventListener('click', () => {
        const value = button.dataset.value;
        setMiltonRegistrationChoice(groupId, value);

        if (groupId !== 'milton-register-level-group') return;
        const details = el('milton-register-contract-details');
        if (details) details.hidden = value === 'PASS' || value === '';
        if (value === 'PASS') {
          setMiltonRegistrationChoice('milton-register-strain-group', null);
          setMiltonRegistrationChoice('milton-register-dbl-group', null);
          setMiltonRegistrationChoice('milton-register-decl-group', null);
          updateMiltonRegistrationResult('=');
        }
      });
    });
  }

  for (const [id, field] of [['milton-ns-name', 'nsName'], ['milton-ew-name', 'ewName']]) {
    const inp = el(id);
    if (inp) {
      inp.addEventListener('input', (e) => {
        state.milton[field] = e.target.value;
        if (saveState()) {
          updateMiltonNames();
          updateMiltonTotals();
        }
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
    if (saveState()) recalcMilton();
  });

  tbody.addEventListener('change', (e) => {
    const t = e.target;
    if (!t.matches('select[data-field]')) return;
    const entry = ensureMiltonBoardEntry(Number(t.dataset.board));
    entry[t.dataset.field] = t.value;
    entry.updatedAt = new Date().toISOString();
    entry.deviceId = state.deviceId;
    if (saveState()) recalcMilton();
  });
}

function registerMiltonDeal(form) {
  const hcpInput = el('milton-register-hcp');
  const levelInput = el('milton-register-level');
  const strainInput = el('milton-register-strain');
  const dblInput = el('milton-register-dbl');
  const declarerInput = el('milton-register-decl');
  const resultInput = el('milton-register-result');
  const status = el('milton-register-status');
  const hcp = Number(hcpInput.value);
  const level = levelInput.value;
  const validLevels = ['PASS', '1', '2', '3', '4', '5', '6', '7'];
  const validStrains = ['C', 'D', 'H', 'S', 'NT'];
  const validDeclarers = ['N', 'E', 'S', 'W'];
  const validResults = MILTON_RESULT_VALUES;

  const fail = (message) => {
    status.textContent = message;
    status.classList.add('is-error');
    hcpInput.focus();
    return false;
  };
  if (hcpInput.value.trim() === '' || !Number.isInteger(hcp) || hcp < 0 || hcp > 40) {
    return fail('Enter a whole number of NS points from 0 to 40.');
  }
  if (!validLevels.includes(level)) return fail('Select a contract level.');
  if (level !== 'PASS') {
    if (!validStrains.includes(strainInput.value)) return fail('Select a strain.');
    if (!['', 'X', 'XX'].includes(dblInput.value)) return fail('Select a valid double option.');
    if (!validDeclarers.includes(declarerInput.value)) return fail('Select a declarer.');
    if (!validResults.includes(resultInput.value)) return fail('Select a result.');
  }

  const board = nextMiltonBoardNumber();
  const entry = ensureMiltonBoardEntry(board);
  entry.hcp = String(hcp);
  entry.level = level;
  entry.strain = level === 'PASS' ? '' : strainInput.value;
  entry.dbl = level === 'PASS' ? '' : dblInput.value;
  entry.decl = level === 'PASS' ? '' : declarerInput.value;
  entry.result = level === 'PASS' ? '' : resultInput.value;
  entry.updatedAt = new Date().toISOString();
  entry.deviceId = state.deviceId;
  if (!saveState()) return false;
  form.reset();
  resetMiltonRegistrationChoices();
  status.textContent = t('milton.registered', { board });
  status.classList.remove('is-error');
  renderMilton();
  hcpInput.focus();
  return true;
}
