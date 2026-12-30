/* Bridge Counter V2 – Deals Entry screen functionality */

const ENTRY_RESULT_STEPS = [
  '-13', '-12', '-11', '-10', '-9', '-8', '-7', '-6', '-5', '-4', '-3', '-2', '-1',
  '=', '+1', '+2', '+3', '+4', '+5', '+6',
];

/* ---------- On DOM load ---------- */
document.addEventListener('DOMContentLoaded', () => {
  initI18n();
  initDealsEntry();
});

/* ---------- Initialisation ---------- */
function initDealsEntry() {
  // Show appropriate screen based on match state
  if (!state.matchId) {
    showScreen('no-match');
    bindNavigationEvents();
    return;
  }
  showScreen('deals-entry');
  state.ui = state.ui || {};
  state.ui.lastActiveMode = 'duplicate';
  const needsSave = !state.createdAt || state.mode === 'home';
  if (needsSave) {
    const ok = applyStateChange((candidate) => {
      if (!candidate.createdAt) candidate.createdAt = new Date().toISOString();
      if (candidate.mode === 'home') candidate.mode = 'duplicate';
    });
    if (!ok) return;
  }
  updateEntryUI();
  bindEntryEvents();
}

/* ---------- Screen management ---------- */
function showScreen(screenName) {
  document.querySelectorAll('.entry-screen, .no-match').forEach(s => s.style.display = 'none');
  const screen = document.getElementById(screenName);
  if (screen) screen.style.display = 'block';

  if (screenName === 'deals-entry') {
    state.ui.matchDataVisible = false;
    state.ui.lastEntryBoard = state.ui.currentBoard;
  }
}

/* ---------- Date formatting helper ---------- */
function formatMatchDate(iso) {
  const d = new Date(iso);
  if (!iso || Number.isNaN(d.getTime())) return '';
  const locale = getLang() === 'en' ? 'en-GB' : 'pl-PL';
  return d.toLocaleString(locale, {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
  });
}

/* ---------- UI Update ---------- */
function updateEntryUI() {
  const board = getCurrentBoard();
  const maxBoard = Number(state.duplicate.boardsCount) || 1;
  const meta = getBoardMeta(board);
  const vulLabel = { none: '—', NS: 'NS', EW: 'EW', both: 'obie' }[meta.vulnerability] || '—';

  const matchNameNode = document.getElementById('match-name');
  if (matchNameNode) {
    if (!state.matchId) {
      matchNameNode.textContent = t('common.none');
    } else {
      const d = state.duplicate;
      const teamA = d.teamA || t('common.teamA');
      const teamB = d.teamB || t('common.teamB');
      matchNameNode.textContent = `${teamA}${t('common.vs')}${teamB}`;
    }
  }

  const matchDateNode = document.getElementById('match-date');
  if (matchDateNode) {
    if (!state.createdAt) {
      matchDateNode.textContent = t('common.none');
      matchDateNode.removeAttribute('datetime');
    } else {
      const formatted = formatMatchDate(state.createdAt);
      if (formatted) {
        matchDateNode.textContent = formatted;
        matchDateNode.setAttribute('datetime', state.createdAt);
      } else {
        matchDateNode.textContent = t('common.none');
        matchDateNode.removeAttribute('datetime');
      }
    }
  }

  for (const id of ['entry-vul', 'entry-vul-mobile']) {
    const node = document.getElementById(id);
    if (node) {
      node.textContent = vulLabel;
      node.className = `badge-vul vul-${meta.vulnerability}`;
    }
  }

  for (const id of ['entry-dealer', 'entry-dealer-mobile']) {
    const node = document.getElementById(id);
    if (node) node.textContent = meta.dealer;
  }

  const boardNumEl = document.getElementById('entry-board-num');
  if (boardNumEl) boardNumEl.textContent = t('entry.boardNav', { board, max: maxBoard });

  const prevBtn = document.getElementById('entry-prev');
  if (prevBtn) prevBtn.disabled = board <= 1;
  const nextBtn = document.getElementById('entry-next');
  if (nextBtn) nextBtn.disabled = board >= maxBoard;

  populateForm(board);
  updateScorePreview(board);

  const entry = ensureBoardEntry(board);
  const c = entry[activeEntryRole()];
  const isSaved = c && (c.level || c.level === 'PASS');

  const iconWrap = document.getElementById('entry-card-icon-wrap');
  const iconUse = document.getElementById('entry-card-icon')?.querySelector('use');
  const hintEl = document.getElementById('entry-hint');
  const titleEl = document.getElementById('entry-card-title-text');

  if (iconWrap && iconUse) {
    if (isSaved) {
      iconWrap.style.background = 'rgba(155, 43, 43, 0.12)';
      iconWrap.style.color = '#9B2B2B';
      iconUse.setAttribute('href', '#i-alert');
    } else {
      iconWrap.style.background = 'var(--color-light)';
      iconWrap.style.color = 'var(--color-forest)';
      iconUse.setAttribute('href', '#i-cards');
    }
  }

  if (titleEl) {
    titleEl.textContent = isSaved ? t('entry.alreadySavedTitle') : t('entry.entryTitle');
  }
  if (hintEl) {
    hintEl.textContent = isSaved ? t('entry.alreadySavedHint') : t('entry.hintDefault');
  }

  // Update saved status badge
  const savedBadge = document.getElementById('entry-saved-badge');
  if (savedBadge) {
    savedBadge.textContent = isSaved ? '✓' : '—';
    savedBadge.style.color = isSaved ? 'var(--color-forest)' : 'var(--color-muted)';
  }
}

/* ---------- Populate form from state ---------- */
function populateForm(board) {
  const entry = ensureBoardEntry(board);
  const c = entry[activeEntryRole()] || emptyContract();

  setSelectedInGroup('entry-level-group', c.level === 'PASS' ? 'PASS' : c.level);
  setSelectedInGroup('entry-strain-group', c.strain);
  setSelectedInGroup('entry-dbl-group', c.dbl || '');
  setSelectedInGroup('entry-decl-group', c.decl);

  const contractDetails = document.getElementById('entry-contract-details');
  if (contractDetails) contractDetails.hidden = !c.level || c.level === 'PASS';

  setEntryResult(c.result || '=');

  const isSaved = c && (c.level || c.level === 'PASS');
  const hintEl = document.getElementById('entry-hint');
  const titleEl = document.getElementById('entry-card-title-text');
  if (titleEl) {
    titleEl.textContent = isSaved ? t('entry.alreadySavedTitle') : t('entry.entryTitle');
  }
  if (hintEl) {
    hintEl.textContent = isSaved ? t('entry.alreadySavedHint') : t('entry.hintDefault');
  }
}

function setSelectedInGroup(groupId, value) {
  const group = document.getElementById(groupId);
  if (!group) return;
  // 'bez' (empty value) is never visually highlighted, even when selected
  group.querySelectorAll('.choice').forEach(btn => {
    const isSelected = value !== '' && value !== undefined && value !== null && btn.dataset.value === value;
    btn.classList.toggle('selected', isSelected);
  });
}

function setEntryResult(value) {
  const result = ENTRY_RESULT_STEPS.includes(value) ? value : '=';
  const resultInput = document.getElementById('entry-result');
  const resultDisplay = document.getElementById('entry-result-display');
  if (resultInput) resultInput.value = result;
  if (resultDisplay) resultDisplay.textContent = result;

  const resultIndex = ENTRY_RESULT_STEPS.indexOf(result);
  const downButton = document.getElementById('entry-result-down');
  const upButton = document.getElementById('entry-result-up');
  if (downButton) downButton.disabled = resultIndex === 0;
  if (upButton) upButton.disabled = resultIndex === ENTRY_RESULT_STEPS.length - 1;
}

function changeEntryResult(step) {
  const resultInput = document.getElementById('entry-result');
  const currentIndex = ENTRY_RESULT_STEPS.indexOf(resultInput?.value);
  const index = Math.max(0, Math.min(
    ENTRY_RESULT_STEPS.length - 1,
    (currentIndex < 0 ? ENTRY_RESULT_STEPS.indexOf('=') : currentIndex) + step,
  ));
  setEntryResult(ENTRY_RESULT_STEPS[index]);
}

/* ---------- Read current form selection ---------- */
function contractFromForm() {
  const level = getSelectedValue('entry-level-group');
  if (level === 'PASS') {
    return { level: 'PASS', strain: '', dbl: '', decl: '', result: '' };
  }
  if (!level) {
    return { level: '', strain: '', dbl: '', decl: '', result: '' };
  }
  const resultSel = document.getElementById('entry-result');
  return {
    level,
    strain: getSelectedValue('entry-strain-group'),
    dbl: getSelectedValue('entry-dbl-group'),
    decl: getSelectedValue('entry-decl-group'),
    result: resultSel ? resultSel.value : ''
  };
}

/* ---------- Score preview ---------- */
function updateScorePreview(board) {
  const score = contractToScore(contractFromForm(), board);
  const scoreEl = document.getElementById('entry-score');
  if (!scoreEl) return;
  if (score !== null && !Number.isNaN(score)) {
    scoreEl.textContent = String(score);
    scoreEl.className = `entry-outcome-value ${scoreClass(score)}`;
  } else {
    scoreEl.textContent = '—';
    scoreEl.className = 'entry-outcome-value';
  }
}

/* ---------- Event binding ---------- */
function bindNavigationEvents() {
  const homeLink = document.getElementById('home-link');
  if (homeLink) {
    homeLink.addEventListener('click', (e) => {
      e.preventDefault();
      if (applyStateChange((candidate) => {
        candidate.ui = candidate.ui || {};
        candidate.ui.lastActiveMode = 'duplicate';
        candidate.mode = 'home';
      })) {
        window.location.href = 'index.html';
      }
    });
  }

  const matchDataLink = document.getElementById('match-data-link');
  if (matchDataLink) {
    matchDataLink.addEventListener('click', (e) => {
      e.preventDefault();
      window.location.href = 'match-details.html';
    });
  }
}

function bindEntryEvents() {
  bindNavigationEvents();
  bindConfirmationEvents();

  const choiceGroups = [
    { id: 'entry-level-group', labelKey: 'entry.selectedLevel' },
    { id: 'entry-strain-group', labelKey: 'entry.selectedStrain' },
    { id: 'entry-dbl-group', labelKey: 'entry.selectedDouble' },
    { id: 'entry-decl-group', labelKey: 'entry.selectedDeclarer' }
  ];

  for (const { id, labelKey } of choiceGroups) {
    const group = document.getElementById(id);
    if (!group) continue;
    group.querySelectorAll('.choice').forEach(btn => {
      btn.addEventListener('click', () => {
        setSelectedInGroup(id, btn.dataset.value);

        const details = document.getElementById('entry-contract-details');
        if (id === 'entry-level-group') {
          if (details) details.hidden = btn.dataset.value === 'PASS' || btn.dataset.value === '';
          if (btn.dataset.value === 'PASS') {
            setSelectedInGroup('entry-strain-group', '');
            setSelectedInGroup('entry-dbl-group', '');
            setSelectedInGroup('entry-decl-group', '');
            setEntryResult('=');
          }
        }

        const hintEl = document.getElementById('entry-hint');
        if (hintEl && id === 'entry-level-group') {
          hintEl.textContent = btn.dataset.value === 'PASS'
            ? t('entry.hintDefault')
            : t('entry.hintFill');
        }

        updateScorePreview(getCurrentBoard());
        showSaveFeedback(t(labelKey));
      });
    });
  }

  setEntryResult(document.getElementById('entry-result')?.value || '=');
  const resultDownButton = document.getElementById('entry-result-down');
  if (resultDownButton) {
    resultDownButton.addEventListener('click', () => {
      changeEntryResult(-1);
      updateScorePreview(getCurrentBoard());
      showSaveFeedback(t('entry.selectedResult'));
    });
  }
  const resultUpButton = document.getElementById('entry-result-up');
  if (resultUpButton) {
    resultUpButton.addEventListener('click', () => {
      changeEntryResult(1);
      updateScorePreview(getCurrentBoard());
      showSaveFeedback(t('entry.selectedResult'));
    });
  }

  const saveNext = document.getElementById('entry-save-next');
  if (saveNext) {
    saveNext.addEventListener('click', () => {
      showConfirmation();
    });
  }

  const prevBtn = document.getElementById('entry-prev');
  if (prevBtn) {
    prevBtn.addEventListener('click', () => {
      const board = getCurrentBoard();
      const form = contractFromForm();
      const entry = ensureBoardEntry(board);
      const saved = entry[activeEntryRole()];
      const isPartiallyFilled = form.level && (!saved || saved.level !== form.level);
      if (isPartiallyFilled && !confirm(t('entry.unsavedWarning') + '\n' + t('entry.saveReminder'))) {
        return;
      }
      if (board > 1) {
        readEntryFormToState(board - 1);
      }
    });
  }

  const nextBtn = document.getElementById('entry-next');
  if (nextBtn) {
    nextBtn.addEventListener('click', () => {
      const board = getCurrentBoard();
      const maxBoard = Number(state.duplicate.boardsCount) || 1;
      const form = contractFromForm();
      const entry = ensureBoardEntry(board);
      const saved = entry[activeEntryRole()];
      const isPartiallyFilled = form.level && (!saved || saved.level !== form.level);
      if (isPartiallyFilled && !confirm(t('entry.unsavedWarning') + '\n' + t('entry.saveReminder'))) {
        return;
      }
      if (board < maxBoard) {
        readEntryFormToState(board + 1);
      }
    });
  }
}

/* ---------- Suit symbols ---------- */
const suitSymbols = { C: '♣', D: '♦', H: '♥', S: '♠', NT: 'NT' };

/* ---------- Show confirmation dialog ---------- */
function showConfirmation() {
  const form = contractFromForm();
  const board = getCurrentBoard();
  let contractText = 'PASS';
  let contractDetail = '';
  if (form.level && form.level !== 'PASS') {
    const suitSym = suitSymbols[form.strain] || form.strain;
    contractText = `${form.level}${suitSym}${form.dbl || ''}`;
    const trickSummary = form.result === '='
      ? t('entry.asContract')
      : form.result
        ? t('entry.tricksTaken', { result: form.result })
        : t('entry.resultMissing');
    contractDetail = `${form.decl || t('common.none')} · ${trickSummary}`;
  }

  document.getElementById('confirm-title').textContent = t('entry.confirmTitle');
  document.getElementById('confirm-message').textContent = t('entry.confirmMessage');
  document.getElementById('confirm-contract-main').textContent = contractText;
  document.getElementById('confirm-contract-detail').textContent = contractDetail;
  const nsScore = contractToScore(form, board);
  const score = nsScore === null || nsScore === undefined
    ? nsScore
    : form.decl === 'E' || form.decl === 'W'
      ? -nsScore
      : nsScore;
  document.getElementById('confirm-score-value').textContent =
    score === null || score === undefined ? t('common.none') : `${score > 0 ? '+' : ''}${score}`;

  const dlg = document.getElementById('entry-confirm-dialog');
  dlg.hidden = false;
  dlg.showModal();
}

/* ---------- Hide confirmation dialog and accept ---------- */
function acceptConfirmation() {
  const maxBoard = Number(state.duplicate.boardsCount) || 1;
  const nextBoard = state.ui.currentBoard < maxBoard ? state.ui.currentBoard + 1 : state.ui.currentBoard;
  if (!readEntryFormToState(nextBoard)) return;
  // Hide dialog - using close() since it was shown with showModal()
  const dlg = document.getElementById('entry-confirm-dialog');
  if (dlg) dlg.close();
  showSaveFeedback('Zapisano. Przejdź do następnego rozdania.');
}

/* ---------- Hide confirmation dialog and reject ---------- */
function rejectConfirmation() {
  const dlg = document.getElementById('entry-confirm-dialog');
  if (dlg) dlg.close();
  // Form state is already in memory; updateEntryUI() will redraw from state
  updateEntryUI();
}

/* ---------- Wire up confirmation dialog events ---------- */
function bindConfirmationEvents() {
  const dlg = document.getElementById('entry-confirm-dialog');
  if (!dlg) return;

  // Accept button
  const acceptBtn = document.getElementById('confirm-accept');
  if (acceptBtn) {
    acceptBtn.addEventListener('click', acceptConfirmation);
  }

  // Reject button
  const rejectBtn = document.getElementById('confirm-reject');
  if (rejectBtn) {
    rejectBtn.addEventListener('click', rejectConfirmation);
  }

  // Close button (×)
  const closeBtn = document.getElementById('confirm-close');
  if (closeBtn) {
    closeBtn.addEventListener('click', rejectConfirmation);
  }

  // Click outside dialog to reject
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) {
      rejectConfirmation();
    }
  });
}

/* ---------- Save form to state ---------- */
function readEntryFormToState(nextBoard = null) {
  const board = getCurrentBoard();
  const role = activeEntryRole();
  const formContract = contractFromForm();
  const now = new Date().toISOString();
  const ok = applyStateChange((candidate) => {
    if (!candidate.createdAt) candidate.createdAt = now;
    const entry = ensureBoardEntry(board, candidate);
    entry[role] = {
      ...entry[role],
      ...formContract,
      updatedAt: now,
      deviceId: candidate.deviceId
    };
    if (nextBoard !== null) candidate.ui.currentBoard = nextBoard;
  });
  if (ok && nextBoard !== null) updateEntryUI();
  return ok;
}

/* ---------- QR button handlers (matches match-details layout) ---------- */

/**
 * Generate and display QR code for match results.
 * Same logic as renderMatchQr('results') in match-details.js.
 */
function displayMatchResultsQr() {
  const visual = document.getElementById('de-qr-visual');
  const textarea = document.getElementById('de-qr-text');
  if (!visual || !textarea) return;
  visual.innerHTML = '';

  if (!state.matchId) {
    document.getElementById('de-import-status').textContent = t('match.noMatchFirst');
    return;
  }

  const boardsCount = Number(state.duplicate.boardsCount) || 8;
  let hasData = false;
  for (let b = 1; b <= boardsCount && !hasData; b++) {
    const entry = state.duplicate.boards?.[b]?.[state.role === 't2' ? 't2' : 't1'];
    if (entry && entry.level) hasData = true;
  }
  if (!hasData) {
    document.getElementById('de-import-status').textContent = t('match.noSavedDeals');
    return;
  }

  const tableId = state.role === 't2' ? 't2' : 't1';
  const results = [];
  for (let b = 1; b <= boardsCount; b++) {
    const entry = state.duplicate.boards?.[b]?.[tableId];
    if (entry && entry.level) {
      results.push({ board: b, contract: entry });
    }
  }

  const payload = { kind: 'results', matchId: state.matchId, tableId, results };
  const jsonStr = JSON.stringify(payload);
  textarea.value = jsonStr;
  textarea.style.display = 'block';

  // Generate QR code
  try {
    let qr = null;
    for (let type = 0; type <= 40; type++) {
      try { qr = qrcode(type, 'M'); qr.addData(jsonStr); qr.make(); break; } catch (e) { qr = null; }
    }
    if (!qr) throw new Error('QR size');
    visual.innerHTML = qr.createSvgTag({ scalable: true, margin: 2 });
    document.getElementById('de-import-status').textContent = '';
  } catch (e) {
    visual.innerHTML = `<p class="muted">${t('match.qrError', { error: e.message })}</p>`;
    document.getElementById('de-import-status').textContent = t('match.scannerUnavailable');
    textarea.style.display = 'block';
  }
}

/**
 * Generate and display QR code for joining a match (Table 2).
 * Same logic as renderMatchQr('join') in match-details.js.
 */
function displayJoinQr() {
  const visual = document.getElementById('de-qr-visual');
  const textarea = document.getElementById('de-qr-text');
  if (!visual || !textarea) return;
  visual.innerHTML = '';

  if (!state.matchId) {
    document.getElementById('de-import-status').textContent = t('match.noMatchFirst');
    return;
  }

  const payload = {
    kind: 'join',
    match: {
      id: state.matchId,
      teamA: state.duplicate.teamA,
      teamB: state.duplicate.teamB,
      boardsCount: state.duplicate.boardsCount,
      vpScale: state.duplicate.vpScale
    }
  };

  const jsonStr = JSON.stringify(payload);
  textarea.value = jsonStr;
  textarea.style.display = 'block';

  // Generate QR code
  try {
    let qr = null;
    for (let type = 0; type <= 40; type++) {
      try { qr = qrcode(type, 'M'); qr.addData(jsonStr); qr.make(); break; } catch (e) { qr = null; }
    }
    if (!qr) throw new Error('QR size');
    visual.innerHTML = qr.createSvgTag({ scalable: true, margin: 2 });
    document.getElementById('de-import-status').textContent = '';
  } catch (e) {
    visual.innerHTML = `<p class="muted">${t('match.qrError', { error: e.message })}</p>`;
    document.getElementById('de-import-status').textContent = t('match.scannerUnavailable');
    textarea.style.display = 'block';
  }
}

/**
 * Open the QR scan/import dialog (same as openScan('import') from app.js).
 */
function openImportScan() {
  openScan('import');
}

/* ---------- Event binding for QR buttons inside initDealsEntry ---------- */
function buildShareTextSimple() {
  const d = state.duplicate;
  const teamA = d.teamA || t('common.teamA');
  const teamB = d.teamB || t('common.teamB');
  const boardsCount = Number(d.boardsCount) || 8;
  const date = state.createdAt ? new Date(state.createdAt) : null;
  const locale = getLang() === 'en' ? 'en-GB' : 'pl-PL';
  const lines = [];
  lines.push(`ePierniczek — ${teamA} vs ${teamB}`);
  if (date && !Number.isNaN(date.getTime())) {
    lines.push(`${t('match.shareDate')} ${date.toLocaleDateString(locale)}`);
  }
  lines.push(`${t('match.totalImp')}: —`);
  lines.push('');
  lines.push(getLang() === 'en' ? 'Players:' : 'Zawodnicy:');
  lines.push(`${t('match.table1')} (${teamA}): N: — S: — E: — W: —`);
  lines.push(`${t('match.table2')} (${teamB}): N: — S: — E: — W: —`);
  lines.push('');
  lines.push(getLang() === 'en' ? 'Boards:' : 'Rozdania:');
  for (let b = 1; b <= boardsCount; b++) {
    lines.push(`${b}. —`);
  }
  lines.push('');
  lines.push(`VP: 0.0 / ${boardsCount - 0}`);
  return lines.join('\n');
}

/* ---------- Event binding for QR buttons inside initDealsEntry ---------- */
function bindEntryQrButtons() {
  const btnShare = document.getElementById('de-btn-share-our-qr');
  if (btnShare) {
    btnShare.addEventListener('click', () => displayMatchResultsQr());
  }

  const btnJoin = document.getElementById('de-btn-join-qr');
  if (btnJoin) {
    btnJoin.addEventListener('click', () => displayJoinQr());
  }

  const btnImport = document.getElementById('de-btn-import-qr');
  if (btnImport) {
    btnImport.addEventListener('click', () => openImportScan());
  }

  // WhatsApp share (adapted for deals-entry; buildShareText from match-details.js not available)
  const btnShareWhatsapp = document.getElementById('de-btn-share-whatsapp');
  if (btnShareWhatsapp) {
    btnShareWhatsapp.addEventListener('click', () => {
      if (!state.matchId) {
        showSaveFeedback(t('match.noActive'));
        return;
      }
      if (state.mode !== 'duplicate') {
        showSaveFeedback(t('match.shareOnlyDuplicate'));
        return;
      }
      const text = buildShareTextSimple();
      const nav = { title: t('match.pageTitle'), text };
      try {
        if (typeof navigator.share === 'function') {
          try {
            navigator.share(nav).then(() => {}).catch(() => {});
            return;
          } catch (e) {
            if (e && e.name === 'AbortError') return;
          }
        }
      } catch (e) {
        // fall through to fallback
      }
      // Show fallback dialog (from match-details.js pattern)
      const ta = document.getElementById('md-share-fallback-text');
      if (ta) ta.value = text;
      const dlg = document.getElementById('md-share-fallback');
      if (dlg && dlg.showModal) dlg.showModal();
      else if (dlg) dlg.setAttribute('open', '');
    });
  }
}

/* Bind QR buttons at end of initDealsEntry */
initDealsEntry = (function(originalInitDealsEntry) {
  return function() {
    originalInitDealsEntry();
    bindEntryQrButtons();
  };
})(initDealsEntry);
