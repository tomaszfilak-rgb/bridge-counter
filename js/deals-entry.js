/* Bridge Counter V2 – Deals Entry screen functionality */

function formatMatchDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const locale = getLang() === 'en' ? 'en-GB' : 'pl-PL';
  return d.toLocaleString(locale, {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
  });
}

/* ---------- On DOM load ---------- */
document.addEventListener('DOMContentLoaded', () => {
  initI18n();
  initDealsEntry();
});

function goHomeFromEntry() {
  const ok = applyStateChange((candidate) => {
    candidate.ui = candidate.ui || {};
    candidate.ui.lastActiveMode = 'duplicate';
    candidate.mode = 'home';
  });
  if (ok || !state.matchId) {
    window.location.href = 'index.html';
  }
}

function goMatchDataFromEntry() {
  if (!state.matchId) return;
  window.location.href = 'match-details.html';
}

function bindHeaderNavigation() {
  const homeLink = document.getElementById('home-link');
  if (homeLink) {
    homeLink.addEventListener('click', (e) => {
      e.preventDefault();
      requestNavigationWithDiscardGuard(goHomeFromEntry);
    });
  }

  const matchDataLink = document.getElementById('match-data-link');
  if (matchDataLink) {
    matchDataLink.addEventListener('click', (e) => {
      e.preventDefault();
      if (!state.matchId) return;
      requestNavigationWithDiscardGuard(goMatchDataFromEntry);
    });
  }

  const openMatchDataBtn = document.getElementById('open-match-data-btn');
  if (openMatchDataBtn) {
    openMatchDataBtn.addEventListener('click', () => {
      if (!state.matchId) return;
      requestNavigationWithDiscardGuard(goMatchDataFromEntry);
    });
  }
}

/* ---------- Initialisation ---------- */
function initDealsEntry() {
  bindHeaderNavigation();

  // Show appropriate screen based on match state
  if (!state.matchId) {
    showScreen('no-match');
    return;
  }

  const needsCreatedAt = !state.createdAt;
  const needsModeChange = state.mode === 'home';
  const currentUi = state.ui || {};
  const needsUiSetup = !state.ui
    || currentUi.lastActiveMode !== 'duplicate'
    || currentUi.matchDataVisible !== false
    || currentUi.lastEntryBoard !== currentUi.currentBoard;

  if (state.createdAt) showScreen('deals-entry');

  if (needsCreatedAt || needsModeChange || needsUiSetup) {
    const ok = applyStateChange((candidate) => {
      if (needsCreatedAt) candidate.createdAt = new Date().toISOString();
      candidate.ui = candidate.ui || {};
      candidate.ui.lastActiveMode = 'duplicate';
      candidate.ui.matchDataVisible = false;
      candidate.ui.lastEntryBoard = candidate.ui.currentBoard;
      if (needsModeChange) candidate.mode = 'duplicate';
    });
    if (!ok && (needsCreatedAt || needsModeChange)) return;
  }

  if (needsCreatedAt) showScreen('deals-entry');
  updateEntryUI();
  bindEntryEvents();
  bindExchangeEvents();
}

/* ---------- Screen management ---------- */
function showScreen(screenName) {
  document.querySelectorAll('.entry-screen, .no-match').forEach(s => s.style.display = 'none');
  const screen = document.getElementById(screenName);
  if (screen) screen.style.display = 'block';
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
    matchDateNode.textContent = state.createdAt ? formatMatchDate(state.createdAt) : '—';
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

  const role = activeEntryRole();
  const savedC = (state.duplicate && state.duplicate.boards && state.duplicate.boards[board])
    ? state.duplicate.boards[board][role]
    : null;
  const isSaved = MatchResults.isCompleteContract(savedC);

  const iconWrap = document.getElementById('entry-card-icon-wrap');
  const iconUse = document.getElementById('entry-card-icon')?.querySelector('use');
  const hintEl = document.getElementById('entry-hint');
  const titleEl = document.getElementById('entry-card-title-text');
  const savedBadge = document.getElementById('entry-saved-badge');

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
  if (savedBadge) {
    savedBadge.textContent = isSaved ? '✓' : '—';
    savedBadge.style.color = isSaved ? 'var(--color-forest)' : 'var(--color-muted)';
  }
}

/* ---------- Populate form from saved state ---------- */
function populateForm(board) {
  const savedEntry = state.duplicate && state.duplicate.boards ? state.duplicate.boards[board] : null;
  const c = (savedEntry && savedEntry[activeEntryRole()]) || emptyContract();

  setSelectedInGroup('entry-level-group', c.level || '');
  setSelectedInGroup('entry-strain-group', c.strain || '');
  setSelectedInGroup('entry-dbl-group', c.dbl || '');
  setSelectedInGroup('entry-decl-group', c.decl || '');

  const contractDetails = document.getElementById('entry-contract-details');
  if (contractDetails) contractDetails.hidden = !c.level || c.level === 'PASS';

  setEntryResult(c.result || '=');
  triggerScorePreviewUpdate();
}

function setSelectedInGroup(groupId, value) {
  const group = document.getElementById(groupId);
  if (!group) return;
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
  triggerScorePreviewUpdate();
}

/* ---------- Score Preview (live form preview, never persisted here) ---------- */
function contractDeclarerScore(c, board) {
  if (!MatchResults.isCompleteContract(c)) return null;
  const nsScore = contractToScore(c, board);
  if (nsScore === null) return null;
  const isNS = c.decl === 'N' || c.decl === 'S';
  return isNS ? nsScore : -nsScore;
}

function updateScorePreview(board) {
  const scoreEl = document.getElementById('entry-score');
  const pointsEl = document.getElementById('preview-points');
  const oldScoreEl = document.getElementById('preview-score');
  const c = readFormToContract();

  let nsText = '—';
  if (MatchResults.isCompleteContract(c)) {
    const nsScore = contractToScore(c, board);
    if (nsScore !== null) {
      nsText = nsScore > 0 ? `+${nsScore}` : `${nsScore}`;
    }
  }

  if (scoreEl) scoreEl.textContent = nsText;
  if (pointsEl) pointsEl.textContent = nsText;
  if (oldScoreEl) oldScoreEl.textContent = nsText;
}

function triggerScorePreviewUpdate() {
  updateScorePreview(getCurrentBoard());
}

/* ---------- Form bindings & explicit saving ---------- */
function bindEntryEvents() {
  // Navigation buttons (never save form data without explicit confirmation)
  document.getElementById('entry-prev')?.addEventListener('click', () => {
    requestNavigationWithDiscardGuard(() => {
      const current = getCurrentBoard();
      if (current > 1) {
        const targetBoard = current - 1;
        applyStateChange(candidate => {
          candidate.ui = candidate.ui || {};
          candidate.ui.currentBoard = targetBoard;
        });
        updateEntryUI();
      }
    });
  });

  document.getElementById('entry-next')?.addEventListener('click', () => {
    requestNavigationWithDiscardGuard(() => {
      const current = getCurrentBoard();
      const maxBoard = Number(state.duplicate.boardsCount) || 1;
      if (current < maxBoard) {
        const targetBoard = current + 1;
        applyStateChange(candidate => {
          candidate.ui = candidate.ui || {};
          candidate.ui.currentBoard = targetBoard;
        });
        updateEntryUI();
      }
    });
  });

  // Result stepper (form only)
  document.getElementById('entry-result-down')?.addEventListener('click', () => {
    changeEntryResult(-1);
  });
  document.getElementById('entry-result-up')?.addEventListener('click', () => {
    changeEntryResult(1);
  });

  // Choice button groups (form selection only — no auto-save)
  document.querySelectorAll('.level-group, .strain-group, .dbl-group, .decl-group').forEach(group => {
    group.addEventListener('click', (e) => {
      const btn = e.target.closest('.choice');
      if (!btn) return;

      const groupId = group.id;
      const value = btn.dataset.value;
      const currentSelected = group.querySelector('.choice.selected')?.dataset.value;
      const newVal = currentSelected === value ? '' : value;

      setSelectedInGroup(groupId, newVal);

      if (groupId === 'entry-level-group') {
        const contractDetails = document.getElementById('entry-contract-details');
        if (contractDetails) {
          contractDetails.hidden = !newVal || newVal === 'PASS';
        }
      }

      triggerScorePreviewUpdate();
    });
  });

  // Main save button — validate first, then confirm via dialog
  document.getElementById('entry-save-next')?.addEventListener('click', () => {
    const dialog = document.getElementById('entry-confirm-dialog');
    if (dialog && dialog.open) return;
    const c = readFormToContract();
    if (!MatchResults.isCompleteContract(c)) {
      showSaveFeedback(t('entry.hintFill'));
      return;
    }
    showConfirmation();
  });

  // Confirmation dialog buttons (shared for save confirmation and discard confirmation)
  document.getElementById('confirm-accept')?.addEventListener('click', () => {
    if (entryDialogMode === 'discard') {
      const action = pendingDiscardAction;
      pendingDiscardAction = null;
      closeConfirmation();
      if (action) action();
      return;
    }
    commitFormContract();
  });

  const cancelConfirm = () => closeConfirmation();
  document.getElementById('confirm-reject')?.addEventListener('click', cancelConfirm);
  document.getElementById('confirm-close')?.addEventListener('click', cancelConfirm);
  document.getElementById('entry-confirm-dialog')?.addEventListener('close', () => {
    pendingDiscardAction = null;
    entryDialogMode = 'save';
  });

  // Role switcher (Table 1 / Table 2) — do not save form data
  document.querySelectorAll('input[name="entry-role"]').forEach(radio => {
    radio.addEventListener('change', (e) => {
      const roleVal = e.target.value === 't2' || e.target.value === 'table2' ? 't2' : 't1';
      requestNavigationWithDiscardGuard(() => {
        applyStateChange(candidate => {
          candidate.role = roleVal;
        });
        updateEntryUI();
      });
    });
  });
}

let exchangeEventsBound = false;

function bindExchangeEvents() {
  if (exchangeEventsBound) return;
  exchangeEventsBound = true;

  // Share Our QR
  const btn = document.getElementById('de-btn-share-our-qr');
  if (btn) btn.addEventListener('click', () => renderDealsEntryQr('results'));

  // Join QR
  const btn2 = document.getElementById('de-btn-join-qr');
  if (btn2) btn2.addEventListener('click', () => renderDealsEntryQr('join'));

  // Import QR
  const btn3 = document.getElementById('de-btn-import-qr');
  if (btn3) btn3.addEventListener('click', () => {
    requestNavigationWithDiscardGuard(() => {
      const st = document.getElementById('de-import-status');
      if (st) st.textContent = '';
      if (typeof openScan === 'function') openScan('import', handleDealsEntryScan);
    });
  });

  // Share via WhatsApp
  const btn4 = document.getElementById('de-btn-share-whatsapp');
  if (btn4) btn4.addEventListener('click', () => {
    void shareDealsEntryResults().catch(() => {});
  });

  // Share fallback close
  const fallbackCloseBtn = document.getElementById('de-share-fallback-close');
  if (fallbackCloseBtn) {
    fallbackCloseBtn.addEventListener('click', () => {
      const dlg = document.getElementById('de-share-fallback');
      if (!dlg) return;
      if (typeof dlg.close === 'function') dlg.close();
      else if (typeof dlg.removeAttribute === 'function') dlg.removeAttribute('open');
    });
  }
}

function renderDealsEntryQr(kind = 'results') {
  const visual = document.getElementById('de-qr-visual');
  const textarea = document.getElementById('de-qr-text');
  if (!visual || !textarea) return;
  // Reset
  visual.innerHTML = '';
  textarea.value = '';
  textarea.hidden = true;
  const statusEl = document.getElementById('de-import-status');
  if (statusEl) statusEl.textContent = '';

  if (!state.matchId) {
    if (statusEl) statusEl.textContent = t('match.noMatchFirst');
    return;
  }

  let payload;
  if (kind === 'join') {
    payload = MatchExchange.buildJoinPayload(state.matchId, state.duplicate);
  } else {
    payload = MatchExchange.buildResultsPayload(state.matchId, state.duplicate, state.role);
    if (!payload) {
      if (statusEl) statusEl.textContent = t('match.noSavedDeals');
      textarea.hidden = true;
      return;
    }
  }

  const jsonStr = encodePayload(payload);
  textarea.value = jsonStr;
  textarea.hidden = false;

  // Render QR SVG
  try {
    const result = QrRender.createQrSvg(jsonStr, typeof qrcode === 'function' ? qrcode : null);
    if (!result.ok) {
      if (result.reason === 'unavailable') throw new Error('QR');
      if (result.reason === 'too-large') throw new Error('QR size');
      throw new Error(result.message);
    }
    visual.innerHTML = result.svg;
    if (statusEl) statusEl.textContent = '';
  } catch (e) {
    visual.innerHTML = `<p class="muted">${esc(t('match.qrError', { error: e.message }))}</p>`;
    if (statusEl) statusEl.textContent = t('match.scannerUnavailable');
    textarea.hidden = false;
  }
}

function showDealsEntryShareFallback(text) {
  const ta = document.getElementById('de-share-fallback-text');
  if (ta) ta.value = text;
  const dlg = document.getElementById('de-share-fallback');
  if (!dlg) return;
  if (typeof dlg.showModal === 'function') {
    if (!dlg.open) dlg.showModal();
  } else if (typeof dlg.setAttribute === 'function') {
    dlg.setAttribute('open', '');
  }
}

async function shareDealsEntryResults() {
  if (!state.matchId) {
    showSaveFeedback(t('match.noMatchFirst'));
    return;
  }
  if (state.mode && state.mode !== 'duplicate') {
    showSaveFeedback(t('match.shareOnlyDuplicate'));
    return;
  }
  const d = state.duplicate;
  const text = MatchShare.buildMatchShareText({
    duplicate: d,
    summary: calculateMatchSummary(d),
    rows: MatchResults.computeBoardResults(d).rows,
    lang: getLang(),
    t,
  });
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title: t('match.pageTitle'), text });
      return;
    } catch (e) {
      if (e && e.name === 'AbortError') return;
    }
  }
  showDealsEntryShareFallback(text);
}

function contractFromForm() {
  return readFormToContract();
}

function readFormToContract() {
  const levelSel = document.querySelector('#entry-level-group .choice.selected');
  const level = levelSel ? levelSel.dataset.value : '';

  if (level === 'PASS') {
    return {
      level: 'PASS',
      strain: '',
      dbl: '',
      decl: '',
      result: '=',
    };
  }

  const strainSel = document.querySelector('#entry-strain-group .choice.selected');
  const dblSel = document.querySelector('#entry-dbl-group .choice.selected');
  const declSel = document.querySelector('#entry-decl-group .choice.selected');
  const resultInput = document.getElementById('entry-result');

  return {
    level,
    strain: strainSel ? strainSel.dataset.value : '',
    dbl: dblSel ? dblSel.dataset.value : '',
    decl: declSel ? declSel.dataset.value : '',
    result: resultInput ? resultInput.value : '=',
  };
}

function formatContractMain(c) {
  if (!c || !c.level) return '';
  if (c.level === 'PASS') return 'PASS';
  const suit = { C: '♣', D: '♦', H: '♥', S: '♠', NT: 'NT' }[c.strain] || c.strain || '';
  const dbl = c.dbl || '';
  return `${c.level}${suit}${dbl}`;
}

let entryDialogMode = 'save';
let pendingDiscardAction = null;

function isFormDirty() {
  const board = getCurrentBoard();
  const role = activeEntryRole();
  const boards = (typeof state !== 'undefined' && state.duplicate && state.duplicate.boards) ? state.duplicate.boards : {};
  const saved = (boards[board] && boards[board][role]) || null;
  const form = readFormToContract();
  const normResult = (r) => (r === '' || r === undefined || r === null ? '=' : String(r));

  if (form.level === 'PASS') {
    return !(saved && saved.level === 'PASS');
  }
  if (saved && saved.level === 'PASS') return true;

  return (form.level || '') !== (saved?.level || '') ||
         (form.strain || '') !== (saved?.strain || '') ||
         (form.dbl || '') !== (saved?.dbl || '') ||
         (form.decl || '') !== (saved?.decl || '') ||
         normResult(form.result) !== normResult(saved?.result);
}

function requestNavigationWithDiscardGuard(action) {
  const dialog = document.getElementById('entry-confirm-dialog');
  if (dialog && dialog.open) return;
  if (isFormDirty()) {
    showDiscardConfirmation(action);
  } else {
    action();
  }
}

function showConfirmation() {
  const c = readFormToContract();
  if (!MatchResults.isCompleteContract(c)) {
    showSaveFeedback(t('entry.hintFill'));
    return;
  }

  entryDialogMode = 'save';
  pendingDiscardAction = null;

  const board = getCurrentBoard();
  const mainEl = document.getElementById('confirm-contract-main');
  const detailEl = document.getElementById('confirm-contract-detail');
  const scoreEl = document.getElementById('confirm-score-value');
  const titleEl = document.getElementById('confirm-title');
  const msgEl = document.getElementById('confirm-message');
  const acceptBtn = document.getElementById('confirm-accept');
  const rejectBtn = document.getElementById('confirm-reject');
  const contractBox = document.getElementById('confirm-contract');
  const scoreBox = document.getElementById('confirm-score');

  if (titleEl) titleEl.textContent = t('entry.confirmTitle');
  if (msgEl) msgEl.textContent = t('entry.confirmMessage');
  if (acceptBtn) acceptBtn.textContent = t('entry.confirmAccept');
  if (rejectBtn) rejectBtn.textContent = t('entry.confirmReject');
  if (contractBox) contractBox.hidden = false;
  if (scoreBox) scoreBox.hidden = false;

  if (mainEl) mainEl.textContent = formatContractMain(c);
  if (detailEl) {
    if (c.level === 'PASS') {
      detailEl.textContent = '';
    } else {
      const trickText = c.result === '='
        ? t('entry.asContract')
        : t('entry.tricksTaken', { result: c.result });
      detailEl.textContent = `${c.decl} · ${trickText}`;
    }
  }
  if (scoreEl) {
    const declarerScore = contractDeclarerScore(c, board);
    scoreEl.textContent = declarerScore === null ? '—' : (declarerScore > 0 ? `+${declarerScore}` : `${declarerScore}`);
  }

  openEntryDialog();
}

function showDiscardConfirmation(action) {
  entryDialogMode = 'discard';
  pendingDiscardAction = action;

  const titleEl = document.getElementById('confirm-title');
  const msgEl = document.getElementById('confirm-message');
  const acceptBtn = document.getElementById('confirm-accept');
  const rejectBtn = document.getElementById('confirm-reject');
  const contractBox = document.getElementById('confirm-contract');
  const scoreBox = document.getElementById('confirm-score');

  if (titleEl) titleEl.textContent = t('entry.discardTitle');
  if (msgEl) msgEl.textContent = t('entry.discardMessage');
  if (acceptBtn) acceptBtn.textContent = t('entry.discardConfirm');
  if (rejectBtn) rejectBtn.textContent = t('entry.cancel');
  if (contractBox) contractBox.hidden = true;
  if (scoreBox) scoreBox.hidden = true;

  openEntryDialog();
}

function openEntryDialog() {
  const dialog = document.getElementById('entry-confirm-dialog');
  if (!dialog) return;
  dialog.hidden = false;
  if (typeof dialog.showModal === 'function') {
    dialog.showModal();
  } else {
    dialog.open = true;
  }
}

function closeConfirmation() {
  pendingDiscardAction = null;
  entryDialogMode = 'save';
  const dialog = document.getElementById('entry-confirm-dialog');
  if (dialog) {
    if (typeof dialog.close === 'function') {
      dialog.close();
    } else {
      dialog.open = false;
    }
    dialog.hidden = true;
  }
}

let isCommittingFormContract = false;

function commitFormContract() {
  if (isCommittingFormContract) return false;

  const board = getCurrentBoard();
  const role = activeEntryRole();
  const raw = readFormToContract();
  if (!MatchResults.isCompleteContract(raw)) {
    showSaveFeedback(t('entry.hintFill'));
    return false;
  }

  const contract = raw.level === 'PASS'
    ? { level: 'PASS', strain: '', dbl: '', decl: '', result: '=', updatedAt: new Date().toISOString(), deviceId: state.deviceId || null }
    : { ...raw, updatedAt: new Date().toISOString(), deviceId: state.deviceId || null };

  isCommittingFormContract = true;
  try {
    const ok = applyStateChange(candidate => {
      candidate.ui = candidate.ui || {};
      candidate.ui.currentBoard = board;
      candidate.duplicate = candidate.duplicate || {};
      candidate.duplicate.boards = candidate.duplicate.boards || {};
      ensureBoardEntry(board, candidate)[role] = { ...contract };
    });

    if (!ok) {
      return false;
    }

    closeConfirmation();
    showConfirmationSummary(board, role);
    return true;
  } finally {
    isCommittingFormContract = false;
  }
}

function getOtherTableRole(role) {
  return role === 't2' ? 't1' : 't2';
}

function getComparisonData(board, role) {
  const otherRole = getOtherTableRole(role);
  const boards = (state.duplicate && state.duplicate.boards) ? state.duplicate.boards : {};
  const entry1 = boards[board] && boards[board].t1 ? boards[board].t1 : null;
  const entry2 = boards[board] && boards[board].t2 ? boards[board].t2 : null;

  const hasThisTable = MatchResults.isCompleteContract(
    role === 't1' ? entry1 : entry2
  );
  const hasOtherTable = MatchResults.isCompleteContract(
    otherRole === 't1' ? entry1 : entry2
  );

  if (!hasThisTable) return null;

  const thisEntry = role === 't1' ? entry1 : entry2;
  const otherEntry = otherRole === 't1' ? entry1 : entry2;

  return {
    hasThisTable,
    hasOtherTable,
    thisEntry,
    otherEntry,
  };
}

function computeImpResult(board, role) {
  const data = getComparisonData(board, role);
  if (!data || !data.hasOtherTable) return null;

  const t1 = data.thisEntry;
  const t2 = data.otherEntry;

  const score1 = scoring.contractToScore(t1, board);
  const score2 = scoring.contractToScore(t2, board);

  if (score1 === null || score2 === null) return null;

  const diff = score1 - score2;
  const impValue = scoring.impFromDiff(diff);

  // Positive IMP means Table 1 (NS) earned it, negative means Table 2 (EW) earned it
  const winnerIsThisTable = (role === 't1' && impValue > 0) || (role === 't2' && impValue < 0);

  return {
    impValue: Math.abs(impValue),
    winnerIsThisTable,
    score1,
    score2,
  };
}

function computeNSScore(c, board) {
  if (!c || !c.level) return 0;
  if (c.level === 'PASS') return 0;
  if (!c.strain || !c.decl || c.result === '') return 0;

  const meta = getBoardMeta(board);
  const level = Number(c.level);
  const target = 6 + level;
  let tricksMade;
  if (c.result === '=') tricksMade = target;
  else if (String(c.result).startsWith('+')) tricksMade = target + Number(String(c.result).slice(1));
  else if (String(c.result).startsWith('-')) tricksMade = target - Math.abs(Number(String(c.result).slice(1)));
  else { const n = Number(c.result); if (Number.isFinite(n) && n >= 0 && n <= 13) tricksMade = n; else return 0; }

  const declSide = (c.decl === 'N' || c.decl === 'S') ? 'NS' : 'EW';
  let score = 0;

  if (tricksMade >= target) {
    const overtricks = tricksMade - target;
    const trickValue = c.strain === 'C' || c.strain === 'D' ? 20 : (c.strain === 'H' || c.strain === 'S' ? 30 : 30);
    let trickScore = level * trickValue + (c.strain === 'NT' ? 10 : 0);
    if (c.dbl === 'X') trickScore *= 2;
    if (c.dbl === 'XX') trickScore *= 4;

    const gameBonus = trickScore >= 100 ? (meta.vulnerability ? 500 : 300) : 50;
    let slamBonus = 0;
    if (level === 6) slamBonus = meta.vulnerability ? 750 : 500;
    if (level === 7) slamBonus = meta.vulnerability ? 1500 : 1000;
    let insult = 0;
    if (c.dbl === 'X') insult = 50;
    if (c.dbl === 'XX') insult = 100;

    let overScore = 0;
    if (c.dbl === '') {
      const per = (c.strain === 'C' || c.strain === 'D') ? 20 : 30;
      overScore = overtricks * per;
    } else if (c.dbl === 'X') {
      overScore = overtricks * (meta.vulnerability ? 200 : 100);
    } else { // XX
      overScore = overtricks * (meta.vulnerability ? 400 : 200);
    }

    score = trickScore + gameBonus + slamBonus + insult + overScore;
  } else {
    const under = target - tricksMade;
    if (c.dbl === '') {
      score = -under * (meta.vulnerability ? 100 : 50);
    } else if (c.dbl === 'X') {
      if (meta.vulnerability) {
        score = -(200 + (under - 1) * 300);
      } else {
        const seq = [100, 300, 500, 800, 1100, 1400, 1700, 2000, 2300, 2600, 2900, 3200, 3500];
        score = -seq[Math.min(under - 1, seq.length - 1)];
      }
    } else { // XX
      if (meta.vulnerability) {
        score = -(400 + (under - 1) * 600);
      } else {
        const seq = [200, 600, 1000, 1600, 2200, 2800, 3400, 4000, 4600, 5200, 5800, 6400, 7000];
        score = -seq[Math.min(under - 1, seq.length - 1)];
      }
    }
  }

  return declSide === 'NS' ? score : -score;
}

function formatTableRow(c, board) {
  if (!c || !c.level) return { contract: '', declarer: '', tricks: '', score: '' };
  if (c.level === 'PASS') return { contract: 'PASS', declarer: '', tricks: '—', score: '—' };

  const suit = { C: '♣', D: '♦', H: '♥', S: 'NT' }[c.strain] || c.strain || '';
  const dbl = c.dbl || '';
  const result = c.result || '=';

  // Calculate tricks taken from result
  const target = 6 + Number(c.level);
  let tricks;
  if (result === '=') {
    tricks = target;
  } else if (String(result).startsWith('+')) {
    tricks = target + Number(result.slice(1));
  } else if (String(result).startsWith('-')) {
    tricks = target - Math.abs(Number(result.slice(1)));
    if (tricks < 0) tricks = 0;
  } else if (Number.isFinite(Number(result)) && Number(result) >= 0 && Number(result) <= 13) {
    tricks = Number(result);
  } else {
    tricks = '—';
  }

  // Compute NS score from contract (no global scoring dependency)
  const nsScore = computeNSScore(c, board);
  const scoreDisplay = nsScore > 0 ? `+${nsScore}` : String(nsScore);

  const declarer = c.decl ? declarerName(c.decl) : '—';

  return { contract: `${c.level}${suit}${dbl}`, declarer, tricks: String(tricks), score: scoreDisplay };
}

function declarerName(decl) {
  const names = { N: 'N', E: 'E', S: 'S', W: 'W' };
  return names[decl] || decl || '—';
}

function showConfirmationSummary(board, role) {
  const container = document.getElementById('confirmation-summary');
  if (!container) return;

  const impData = computeImpResult(board, role);
  const otherRole = getOtherTableRole(role);
  const compData = getComparisonData(board, role);
  const hasOtherResult = compData && compData.hasOtherTable;

  let html = '';

  // Success message
  html += `<div class="confirmation-message">
    <span data-i18n="entry.resultSaved">Result saved</span> — Board ${board}
  </div>`;

  // Table comparison section
  html += `<div class="table-comparison">
    <div class="comparison-section table-1">
      <span data-i18n="entry.table1">Table 1</span>`;

  // Table 1 rows
  const t1Data = formatTableRow(compData.thisEntry, board);
  html += `<div class="comparison-row">
    <span data-i18n="entry.contract">Contract</span>
    <span class="comparison-value">${t1Data.contract}</span>
  </div>
  <div class="comparison-row">
    <span data-i18n="entry.declarer">Declarer</span>
    <span class="comparison-value">${t1Data.declarer}</span>
  </div>
  <div class="comparison-row">
    <span data-i18n="entry.tricksTaken">Tricks taken</span>
    <span class="comparison-value">${t1Data.tricks}</span>
  </div>
  <div class="comparison-row">
    <span data-i18n="entry.score">Score</span>
    <span class="comparison-value">${t1Data.score}</span>
  </div>`;

  // Table 2 section - only show contract/declarer/tricks/score when other table has result
  html += `</div>
    <div class="comparison-section table-2"${hasOtherResult ? '' : ' style="display:none;"'}>
      <span data-i18n="entry.table2">Table 2</span>`;

  const t2Data = formatTableRow(compData.otherEntry, board);
  html += `<div class="comparison-row">
    <span data-i18n="entry.contract">Contract</span>
    <span class="comparison-value">${t2Data.contract}</span>
  </div>
  <div class="comparison-row">
    <span data-i18n="entry.declarer">Declarer</span>
    <span class="comparison-value">${t2Data.declarer}</span>
  </div>
  <div class="comparison-row">
    <span data-i18n="entry.tricksTaken">Tricks taken</span>
    <span class="comparison-value">${t2Data.tricks}</span>
  </div>
  <div class="comparison-row">
    <span data-i18n="entry.score">Score</span>
    <span class="comparison-value">${t2Data.score}</span>
  </div>`;

  // IMP result section
  html += `</div>`;

  if (hasOtherResult) {
    html += `<div class="imp-result">
      <span data-i18n="entry.impValue">IMP</span>
      <strong class="imp-value ${impData.impValue > 0 ? 'imp-positive' : 'imp-negative'}">
        ${impData.impValue}
      </strong>
      <span class="imp-winner" data-i18n="${impData.winnerIsThisTable ? 'entry.impWinnerThisTable' : 'entry.impWinnerOtherTable'}"></span>
    </div>`;
  } else {
    html += `<div class="imp-result waiting">
      <span data-i18n="entry.waitingOtherTable">Waiting for the other table's result</span>
    </div>`;
  }

  html += `<button class="btn btn-primary" id="next-deal-btn" data-i18n="entry.nextDeal">Next deal</button>`;

  container.innerHTML = html;

  // Add event listener for the "Next deal" button
  const nextDealBtn = document.getElementById('next-deal-btn');
  if (nextDealBtn) {
    nextDealBtn.addEventListener('click', () => goToNextDeal(board));
  }

  // Translate the new content
  applyTranslations(container);
}

function goToNextDeal(currentBoard) {
  const maxBoard = Number(state.duplicate.boardsCount) || 1;
  if (currentBoard < maxBoard) {
    applyStateChange(candidate => {
      candidate.ui = candidate.ui || {};
      candidate.ui.currentBoard = currentBoard + 1;
    });
    updateEntryUI();
  } else {
    // Last board - go home or show match data
    goHomeFromEntry();
  }
}

function handleDealsEntryScan(payload) {
  const opened = applyResultsPayload(payload);
  if (opened && typeof closeScan === 'function') closeScan();
  return true;
}
