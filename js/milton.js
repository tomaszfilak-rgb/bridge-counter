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
const MILTON_VULNERABILITY_LABELS = { none: '-', NS: 'NS', EW: 'EW', both: 'NS / EW' };
let currentMiltonBoard = null;

/* ---------- Initialisation ---------- */
function initMilton() {
  const ok = applyStateChange((candidate) => {
    candidate.mode = 'milton';
    candidate.ui = candidate.ui || {};
    candidate.ui.lastActiveMode = 'milton';
    if (!candidate.matchId) candidate.matchId = uid('m');
    if (!candidate.createdAt) candidate.createdAt = new Date().toISOString();
  });
  if (!ok) return;

  currentMiltonBoard = nextMiltonBoardNumber();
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
  const ewVul = meta.vulnerability === 'EW' || meta.vulnerability === 'both';
  const hcp = (entry.hcp === '' || entry.hcp === null || entry.hcp === undefined) ? null : Number(entry.hcp);
  const expected = (hcp !== null && Number.isFinite(hcp)) ? miltonExpected(hcp, nsVul, ewVul) : null;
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

function miltonRegistrationValues(entry = {}) {
  const level = String(entry.level || '');
  return {
    hcp: String(entry.hcp ?? ''),
    level,
    strain: level === 'PASS' ? '' : String(entry.strain || ''),
    dbl: level === 'PASS' ? '' : String(entry.dbl || ''),
    decl: level === 'PASS' ? '' : String(entry.decl || ''),
    result: level === 'PASS' ? '=' : String(entry.result || '='),
  };
}

function isMiltonRegistrationDraftDirty(board) {
  const formValues = miltonRegistrationValues({
    hcp: el('milton-register-hcp')?.value || '',
    level: el('milton-register-level')?.value || '',
    strain: el('milton-register-strain')?.value || '',
    dbl: el('milton-register-dbl')?.value || '',
    decl: el('milton-register-decl')?.value || '',
    result: el('milton-register-result')?.value || '=',
  });
  const savedValues = miltonRegistrationValues(state.milton.boards?.[board] || {});
  return JSON.stringify(formValues) !== JSON.stringify(savedValues);
}

function nextMiltonBoardNumber() {
  const boards = miltonBoardNumbers();
  return boards.length ? boards[boards.length - 1] + 1 : 1;
}

function requestMiltonBoardNavigation(direction) {
  const current = currentMiltonBoard || nextMiltonBoardNumber();
  const target = Math.max(1, Math.min(nextMiltonBoardNumber(), current + direction));
  if (target === current) return;

  const navigate = () => {
    currentMiltonBoard = target;
    const status = el('milton-register-status');
    if (status) {
      status.textContent = '';
      status.classList.remove('is-error');
    }
    updateMiltonRegistrationForm(target);
    if (hasMiltonBoardData(state.milton.boards?.[target])) {
      showMiltonEditSavedWarning(target);
    }
  };

  if (isMiltonRegistrationDraftDirty(current)) showMiltonNavigationConfirm(navigate);
  else navigate();
}

let pendingMiltonNavigation = null;

function showMiltonNavigationConfirm(action) {
  pendingMiltonNavigation = action;
  const dialog = el('milton-navigation-confirm');
  if (dialog && typeof dialog.showModal === 'function') dialog.showModal();
  else if (dialog) dialog.open = true;
}

function resolveMiltonNavigation(discard) {
  const dialog = el('milton-navigation-confirm');
  const action = discard ? pendingMiltonNavigation : null;
  pendingMiltonNavigation = null;
  if (dialog && typeof dialog.close === 'function') dialog.close();
  else if (dialog) dialog.open = false;
  if (action) action();
}

function showMiltonEditSavedWarning(board) {
  const dialog = el('milton-edit-saved-warning');
  const message = el('milton-edit-saved-message');
  if (message) message.textContent = t('milton.editSavedMessage', { board });
  if (dialog && typeof dialog.showModal === 'function') dialog.showModal();
  else if (dialog) dialog.open = true;
}

/* ---------- Board table ---------- */
function renderMilton() {
  const m = state.milton;
  const maxBoard = nextMiltonBoardNumber();
  if (!Number.isInteger(currentMiltonBoard) || currentMiltonBoard < 1 || currentMiltonBoard > maxBoard) {
    currentMiltonBoard = maxBoard;
  }
  el('milton-ns-name').value = m.nsName;
  el('milton-ew-name').value = m.ewName;
  updateMiltonNames();
  updateMiltonRegistrationForm(currentMiltonBoard);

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

function updateMiltonDealInfo(board = currentMiltonBoard || nextMiltonBoardNumber()) {
  const { vulnerability, dealer } = getBoardMeta(board);
  const vulnerabilityNode = el('milton-vulnerability');
  const dealerNode = el('milton-dealer');
  const boardNode = el('milton-board-number');
  const previousButton = el('milton-board-prev');
  const nextButton = el('milton-board-next');
  const statusNode = el('milton-board-status');
  const statusIcon = el('milton-board-status-icon');
  const statusIconUse = el('milton-board-status-icon-use');
  const entry = state.milton.boards?.[board];
  const saved = hasMiltonBoardData(entry);
  const dirty = isMiltonRegistrationDraftDirty(board);
  const status = dirty ? 'changes' : saved ? 'saved' : 'unsaved';
  const statusKey = dirty ? 'milton.dealChangesStatus' : saved ? 'milton.dealSavedStatus' : 'milton.dealUnsavedStatus';
  if (vulnerabilityNode) {
    vulnerabilityNode.textContent = MILTON_VULNERABILITY_LABELS[vulnerability];
    vulnerabilityNode.className = `badge-vul ${VUL_CLASSES[vulnerability]}`;
  }
  if (dealerNode) dealerNode.textContent = dealer;
  if (boardNode) {
    const boardCount = Number(state.milton.boardsCount);
    boardNode.textContent = Number.isInteger(boardCount) && boardCount > 0
      ? t('entry.boardNav', { board, max: boardCount })
      : t('milton.boardLabel', { board });
  }
  if (previousButton) previousButton.disabled = board <= 1;
  if (nextButton) nextButton.disabled = board >= nextMiltonBoardNumber();
  if (statusNode) {
    statusNode.textContent = t(statusKey);
    statusNode.className = `milton-board-status ${status === 'changes' ? 'has-unsaved-changes' : `is-${status}`}`;
  }
  if (statusIcon) {
    statusIcon.className = `round-icon is-${status}`;
  }
  if (statusIconUse) {
    statusIconUse.setAttribute('href', status === 'saved' ? '#i-check' : status === 'changes' ? '#i-alert' : '#i-cards');
  }
}

function updateMiltonRegistrationForm(board) {
  const entry = state.milton.boards?.[board] || {};
  const hcpInput = el('milton-register-hcp');
  if (hcpInput) hcpInput.value = entry.hcp ?? '';
  setMiltonRegistrationChoice('milton-register-level-group', String(entry.level || ''));
  setMiltonRegistrationChoice('milton-register-strain-group', String(entry.strain || ''));
  setMiltonRegistrationChoice('milton-register-dbl-group', String(entry.dbl || ''));
  setMiltonRegistrationChoice('milton-register-decl-group', String(entry.decl || ''));
  const details = el('milton-register-contract-details');
  if (details) details.hidden = !entry.level || entry.level === 'PASS';
  updateMiltonRegistrationResult(entry.result || '=');

  const saved = hasMiltonBoardData(entry);
  const title = el('milton-register-title');
  const description = el('milton-register-desc');
  const submitButton = el('milton-register-submit');
  if (title) title.textContent = t(saved ? 'milton.editTitle' : 'milton.registerTitle');
  if (description) description.textContent = t(saved ? 'milton.editDesc' : 'milton.registerDesc');
  if (submitButton) submitButton.textContent = t(saved ? 'milton.updateBtn' : 'milton.registerBtn');
  updateMiltonDealInfo(board);
}

function updateMiltonNames() {
  const m = state.milton;
}

function updateMiltonTotals() {
  const m = state.milton;
  const { impNS, impEW, played } = getMiltonTotals();
  el('milton-imp-ns').textContent = impNS;
  el('milton-imp-ew').textContent = impEW;
  el('milton-played-count').textContent = played;
  const leader = impNS === 0 ? null : (impNS > 0 ? (m.nsName || t('common.ns')) : (m.ewName || t('common.ew')));
  el('milton-diff-line').textContent = !leader ? t('milton.balanceZero') : t('milton.balance', { leader, diff: Math.abs(impNS) });
}

function getMiltonTotals() {
  let impNS = 0, impEW = 0, played = 0;
  const boards = [];
  for (const board of miltonBoardNumbers()) {
    const result = miltonBoardCalc(board);
    if (result.nsImp === null) continue;
    impNS += result.nsImp;
    impEW += result.ewImp;
    played++;
    boards.push({ board, ...result });
  }
  return { impNS, impEW, played, boards };
}

function buildMiltonShareText() {
  const m = state.milton;
  const totals = getMiltonTotals();
  const nsName = String(m.nsName ?? '').trim() || t('common.ns');
  const ewName = String(m.ewName ?? '').trim() || t('common.ew');
  const signed = (value) => `${value > 0 ? '+' : ''}${value}`;
  const lines = [
    'ePierniczek – Milton',
    '',
    `NS: ${nsName}`,
    `EW: ${ewName}`,
    '',
    `${t('milton.shareTotal')}: NS ${nsName} ${signed(totals.impNS)} IMP | EW ${ewName} ${signed(totals.impEW)} IMP`,
  ];

  for (const { board, entry, actual, nsImp, ewImp } of totals.boards) {
    const declarerSide = entry.decl === 'E' || entry.decl === 'W' ? 'EW' : 'NS';
    const hcpNs = Number(entry.hcp);
    const pairHcp = declarerSide === 'NS' ? hcpNs : 40 - hcpNs;
    const pairImp = declarerSide === 'NS' ? nsImp : ewImp;
    const boardLine = `#${board} | ${declarerSide} ${pairHcp} ${t('milton.shareHcpUnit')} | ${signed(pairImp)} IMP`;
    let contractLine = 'PASS 0';
    if (entry.level !== 'PASS') {
      const contract = miltonContractText(entry);
      const declarerScore = entry.decl === 'E' || entry.decl === 'W' ? -actual : actual;
      contractLine = `${contract} ${entry.decl} ${entry.result} ${signed(declarerScore)}`;
    }
    lines.push('', boardLine, contractLine);
  }
  return lines.join('\n');
}

function showMiltonShareFallback(text) {
  const textarea = el('milton-share-text');
  const dialog = el('milton-share-dialog');
  const status = el('milton-share-status');
  if (textarea) textarea.value = text;
  if (status) status.textContent = '';
  if (dialog && typeof dialog.showModal === 'function') dialog.showModal();
  else if (dialog) dialog.open = true;
  if (textarea) selectMiltonShareText(textarea);
}

function selectMiltonShareText(textarea) {
  if (typeof textarea.focus === 'function') textarea.focus();
  if (typeof textarea.setSelectionRange === 'function') textarea.setSelectionRange(0, textarea.value.length);
  else if (typeof textarea.select === 'function') textarea.select();
}

async function copyMiltonShareText() {
  const textarea = el('milton-share-text');
  const status = el('milton-share-status');
  if (!textarea) return;
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(textarea.value);
      if (status) status.textContent = t('milton.shareCopied');
      return;
    }
  } catch {
    // Keep the report available for manual selection when clipboard access is denied.
  }
  selectMiltonShareText(textarea);
  if (status) status.textContent = t('milton.shareCopyFallback');
}

async function shareMiltonResults() {
  const text = buildMiltonShareText();
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title: t('milton.shareDialogTitle'), text });
      return;
    } catch (error) {
      if (error && error.name === 'AbortError') return;
    }
  }
  showMiltonShareFallback(text);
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
  updateMiltonDealInfo();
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
    // 'bez' (empty value) is never visually highlighted, even when selected
    const isSelected = value !== '' && value !== null && value !== undefined && button.dataset.value === value;
    button.classList.toggle('selected', isSelected);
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
  updateMiltonDealInfo();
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
  const previousBoard = el('milton-board-prev');
  if (previousBoard) previousBoard.addEventListener('click', () => requestMiltonBoardNavigation(-1));
  const nextBoard = el('milton-board-next');
  if (nextBoard) nextBoard.addEventListener('click', () => requestMiltonBoardNavigation(1));

  const navigationDialog = el('milton-navigation-confirm');
  if (el('milton-navigation-discard')) {
    el('milton-navigation-discard').addEventListener('click', () => resolveMiltonNavigation(true));
  }
  if (el('milton-navigation-cancel')) {
    el('milton-navigation-cancel').addEventListener('click', () => resolveMiltonNavigation(false));
  }
  if (el('milton-navigation-close')) {
    el('milton-navigation-close').addEventListener('click', () => resolveMiltonNavigation(false));
  }
  if (navigationDialog) navigationDialog.addEventListener('close', () => { pendingMiltonNavigation = null; });

  const savedWarningDialog = el('milton-edit-saved-warning');
  for (const id of ['milton-edit-saved-close', 'milton-edit-saved-continue']) {
    const button = el(id);
    if (button) button.addEventListener('click', () => {
      if (savedWarningDialog && typeof savedWarningDialog.close === 'function') savedWarningDialog.close();
      else if (savedWarningDialog) savedWarningDialog.open = false;
    });
  }

  const shareButton = el('milton-share-results');
  if (shareButton) shareButton.addEventListener('click', shareMiltonResults);
  const shareCopyButton = el('milton-share-copy');
  if (shareCopyButton) shareCopyButton.addEventListener('click', copyMiltonShareText);
  const shareCloseButton = el('milton-share-close');
  if (shareCloseButton) shareCloseButton.addEventListener('click', () => {
    const dialog = el('milton-share-dialog');
    if (dialog && typeof dialog.close === 'function') dialog.close();
    else if (dialog) dialog.open = false;
  });

  const homeLink = el('home-link');
  if (homeLink) {
    homeLink.addEventListener('click', (e) => {
      e.preventDefault();
      if (applyStateChange((candidate) => {
        candidate.mode = 'home';
        candidate.ui = candidate.ui || {};
        candidate.ui.lastActiveMode = 'milton';
      })) {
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
  const hcpInput = el('milton-register-hcp');
  if (hcpInput) hcpInput.addEventListener('input', () => updateMiltonDealInfo());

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

        if (groupId !== 'milton-register-level-group') {
          updateMiltonDealInfo();
          return;
        }
        const details = el('milton-register-contract-details');
        if (details) details.hidden = value === 'PASS' || value === '';
        if (value === 'PASS') {
          setMiltonRegistrationChoice('milton-register-strain-group', null);
          setMiltonRegistrationChoice('milton-register-dbl-group', null);
          setMiltonRegistrationChoice('milton-register-decl-group', null);
          updateMiltonRegistrationResult('=');
        }
        updateMiltonDealInfo();
      });
    });
  }

  for (const [id, field] of [['milton-ns-name', 'nsName'], ['milton-ew-name', 'ewName']]) {
    const inp = el(id);
    if (inp) {
      inp.addEventListener('input', (e) => {
        const value = e.target.value;
        if (applyStateChange((candidate) => {
          candidate.milton[field] = value;
        })) {
          updateMiltonNames();
          updateMiltonTotals();
        }
      });
    }
  }

  bindMiltonRegisterConfirmEvents();

  const tbody = el('milton-tbody');
  if (!tbody) return;

  tbody.addEventListener('input', (e) => {
    const t = e.target;
    if (!t.matches('input[data-field="hcp"]')) return;
    const board = Number(t.dataset.board);
    const value = t.value;
    const formWasDirty = board === currentMiltonBoard && isMiltonRegistrationDraftDirty(board);
    if (applyStateChange((candidate) => {
      ensureMiltonBoardEntry(board, candidate).hcp = value;
    })) {
      if (board === currentMiltonBoard && !formWasDirty) updateMiltonRegistrationForm(board);
      recalcMilton();
    }
  });

  tbody.addEventListener('change', (e) => {
    const t = e.target;
    if (!t.matches('select[data-field]')) return;
    const board = Number(t.dataset.board);
    const field = t.dataset.field;
    const value = t.value;
    const formWasDirty = board === currentMiltonBoard && isMiltonRegistrationDraftDirty(board);
    const now = new Date().toISOString();
    if (applyStateChange((candidate) => {
      const entry = ensureMiltonBoardEntry(board, candidate);
      entry[field] = value;
      entry.updatedAt = now;
      entry.deviceId = candidate.deviceId;
    })) {
      if (board === currentMiltonBoard && !formWasDirty) updateMiltonRegistrationForm(board);
      recalcMilton();
    }
  });
}

/* ---------- Register Milton deal (confirmation popup first) ---------- */
let pendingMiltonRegistration = null;

function registerMiltonDeal(form) {
  const data = validateMiltonRegistrationInputs();
  if (!data) return false;
  pendingMiltonRegistration = { board: currentMiltonBoard, data };
  showMiltonRegisterConfirm();
}

function validateMiltonRegistrationInputs() {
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
    return null;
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

  return {
    hcp: String(hcp),
    level,
    strain: level === 'PASS' ? '' : strainInput.value,
    dbl: level === 'PASS' ? '' : dblInput.value,
    decl: level === 'PASS' ? '' : declarerInput.value,
    result: level === 'PASS' ? '' : resultInput.value
  };
}

/* ---------- Confirmation popup content helpers ---------- */
const MILTON_SUIT_SYMBOLS = { C: '♣', D: '♦', H: '♥', S: '♠', NT: 'NT' };

function miltonContractText(data) {
  if (data.level === 'PASS') return 'PASS';
  const suitSym = MILTON_SUIT_SYMBOLS[data.strain] || data.strain;
  return `${data.level}${suitSym}${data.dbl || ''}`;
}

function miltonContractDetail(data) {
  if (data.level === 'PASS') return '';
  const declText = data.decl || t('common.none');
  let trickSummary;
  if (data.result === '=') trickSummary = t('entry.asContract');
  else if (data.result) trickSummary = t('entry.tricksTaken', { result: data.result });
  else trickSummary = t('entry.resultMissing');
  return `${declText} · ${trickSummary}`;
}

function miltonPendingComparison(data, board) {
  const meta = getBoardMeta(board);
  const nsVul = meta.vulnerability === 'NS' || meta.vulnerability === 'both';
  const ewVul = meta.vulnerability === 'EW' || meta.vulnerability === 'both';
  const expected = miltonExpected(data.hcp, nsVul, ewVul);
  const entry = {
    hcp: data.hcp,
    level: data.level,
    strain: data.strain,
    dbl: data.dbl,
    decl: data.decl,
    result: data.result
  };
  const actual = contractToScore(entry, board);
  let nsImp = null;
  let ewImp = null;
  if (actual !== null && actual !== undefined) {
    nsImp = impFromDiff(actual - expected);
    ewImp = -nsImp;
  }
  return { expected, actual, nsImp, ewImp };
}

function miltonImpText(value) {
  if (value === null || value === undefined) return t('common.none');
  return `${value > 0 ? '+' : ''}${value}`;
}

function showMiltonRegisterConfirm() {
  const pending = pendingMiltonRegistration;
  if (!pending) return;
  const { board, data } = pending;
  const message = el('confirm-message');
  if (message) {
    const saved = hasMiltonBoardData(state.milton.boards?.[board]);
    message.textContent = t(saved ? 'milton.updateConfirmMessage' : 'milton.confirmMessage', { board });
  }
  const contractMain = el('confirm-contract-main');
  const contractDetail = el('confirm-contract-detail');
  const scoreValue = el('confirm-score-value');
  const hcpValue = el('confirm-hcp-value');
  const expectedValue = el('confirm-expected-value');
  const nsImpValue = el('confirm-nsimp-value');
  const ewImpValue = el('confirm-ewimp-value');
  if (contractMain) contractMain.textContent = miltonContractText(data);
  if (contractDetail) contractDetail.textContent = miltonContractDetail(data);
  const comparison = miltonPendingComparison(data, board);
  if (scoreValue) {
    scoreValue.textContent = (comparison.actual === null || comparison.actual === undefined)
      ? t('common.none')
      : `${comparison.actual > 0 ? '+' : ''}${comparison.actual}`;
  }
  if (hcpValue) hcpValue.textContent = data.hcp;
  if (expectedValue) {
    expectedValue.textContent = (comparison.expected === null || comparison.expected === undefined)
      ? t('common.none')
      : String(comparison.expected);
  }
  if (nsImpValue) nsImpValue.textContent = miltonImpText(comparison.nsImp);
  if (ewImpValue) ewImpValue.textContent = miltonImpText(comparison.ewImp);
  const dlg = el('milton-register-confirm');
  if (dlg) {
    dlg.hidden = false;
    dlg.showModal();
  }
}

/* ---------- Confirmation dialog actions ---------- */
function acceptMiltonRegisterConfirm() {
  const pending = pendingMiltonRegistration;
  if (!pending) return;
  pendingMiltonRegistration = null;
  const dlg = el('milton-register-confirm');
  if (dlg) dlg.close();
  applyMiltonRegistration(pending.board, pending.data);
}

function rejectMiltonRegisterConfirm() {
  const dlg = el('milton-register-confirm');
  if (dlg) dlg.close();
}

function applyMiltonRegistration(board, data) {
  const wasSaved = hasMiltonBoardData(state.milton.boards?.[board]);
  const entryData = {
    hcp: data.hcp,
    level: data.level,
    strain: data.strain,
    dbl: data.dbl,
    decl: data.decl,
    result: data.result,
    updatedAt: new Date().toISOString(),
    deviceId: state.deviceId
  };
  const ok = applyStateChange((candidate) => {
    candidate.milton.boards = candidate.milton.boards || {};
    candidate.milton.boards[board] = { ...(candidate.milton.boards[board] || {}), ...entryData };
  });
  if (!ok) return false;
  const status = el('milton-register-status');
  if (status) {
    status.textContent = t(wasSaved ? 'milton.updated' : 'milton.registered', { board });
    status.classList.remove('is-error');
  }
  if (!wasSaved) currentMiltonBoard = board + 1;
  renderMilton();
  if (!wasSaved && hasMiltonBoardData(state.milton.boards?.[currentMiltonBoard])) {
    showMiltonEditSavedWarning(currentMiltonBoard);
  }
  const hcpInput = el('milton-register-hcp');
  if (hcpInput) hcpInput.focus();
  return true;
}

/* ---------- Wire up the confirmation dialog events ---------- */
function bindMiltonRegisterConfirmEvents() {
  const dlg = el('milton-register-confirm');
  if (!dlg) return;

  const acceptBtn = el('confirm-accept');
  if (acceptBtn) acceptBtn.addEventListener('click', acceptMiltonRegisterConfirm);
  const rejectBtn = el('confirm-reject');
  if (rejectBtn) rejectBtn.addEventListener('click', rejectMiltonRegisterConfirm);
  const closeBtn = el('confirm-close');
  if (closeBtn) closeBtn.addEventListener('click', rejectMiltonRegisterConfirm);
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) rejectMiltonRegisterConfirm();
  });
}
