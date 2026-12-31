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

  if (!state.createdAt) {
    const ok = applyStateChange((candidate) => {
      candidate.createdAt = new Date().toISOString();
    });
    if (!ok) return;
  }

  showScreen('deals-entry');
  state.ui = state.ui || {};
  state.ui.lastActiveMode = 'duplicate';
  if (state.mode === 'home') {
    const ok = applyStateChange((candidate) => {
      candidate.mode = 'duplicate';
    });
    if (!ok) return;
  }
  updateEntryUI();
  bindEntryEvents();
  bindExchangeEvents();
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
  const isSaved = isCompleteContract(savedC);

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
  if (!isCompleteContract(c)) return null;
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
  if (isCompleteContract(c)) {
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
    if (!isCompleteContract(c)) {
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
      if (typeof openScan === 'function') openScan('import');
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
    payload = {
      kind: 'join',
      match: {
        id: state.matchId,
        teamA: state.duplicate.teamA,
        teamB: state.duplicate.teamB,
        boardsCount: state.duplicate.boardsCount,
        vpScale: state.duplicate.vpScale
      }
    };
  } else {
    // results kind
    const tableId = state.role === 't2' ? 't2' : 't1';
    const boardsCount = Number(state.duplicate.boardsCount) || 8;
    const results = [];
    for (let b = 1; b <= boardsCount; b++) {
      const entry = state.duplicate.boards && state.duplicate.boards[b]
        ? state.duplicate.boards[b][tableId]
        : null;
      if (isCompleteContract(entry)) {
        results.push({ board: b, contract: { ...entry } });
      }
    }
    if (results.length === 0) {
      if (statusEl) statusEl.textContent = t('match.noSavedDeals');
      textarea.hidden = true;
      return;
    }
    payload = {
      kind: 'results',
      matchId: state.matchId,
      tableId,
      results
    };
  }

  const jsonStr = encodePayload(payload);
  textarea.value = jsonStr;
  textarea.hidden = false;

  // Render QR SVG
  try {
    if (typeof qrcode !== 'function') throw new Error('QR');
    let qr = null;
    for (let type = 0; type <= 40; type++) {
      try { qr = qrcode(type, 'M'); qr.addData(jsonStr); qr.make(); break; } catch (e) { qr = null; }
    }
    if (!qr) throw new Error('QR size');
    visual.innerHTML = qr.createSvgTag({ scalable: true, margin: 2 });
    if (statusEl) statusEl.textContent = '';
  } catch (e) {
    visual.innerHTML = `<p class="muted">${esc(t('match.qrError', { error: e.message }))}</p>`;
    if (statusEl) statusEl.textContent = t('match.scannerUnavailable');
    textarea.hidden = false;
  }
}

function fmtDealsEntryShareContract(c, boardNumber) {
  if (!isCompleteContract(c)) return '—';
  if (c.level === 'PASS') return 'PAS';
  const strainSymbols = { C: '♣', D: '♦', H: '♥', S: '♠', NT: 'NT' };
  const strainSym = strainSymbols[c.strain] || c.strain;
  let s = `${c.level}${strainSym}${c.dbl ? c.dbl.toLowerCase() : ''}`;
  if (c.decl) s += ` ${c.decl}`;
  let resultStr = c.result !== undefined && c.result !== null ? c.result : '—';
  if (resultStr !== '—' && resultStr !== '=' && !resultStr.startsWith('+') && !resultStr.startsWith('-')) {
    resultStr = '+' + resultStr;
  }
  s += ` ${resultStr}`;
  try {
    const score = contractToScore(c, boardNumber);
    if (score !== null) {
      s += ` (${score})`;
    } else {
      s += ` (—)`;
    }
  } catch (e) {
    s += ` (—)`;
  }
  return s;
}

function buildDealsEntryShareText() {
  const d = state.duplicate;
  const teamA = d.teamA || t('common.teamA');
  const teamB = d.teamB || t('common.teamB');
  const boardsCount = Number(d.boardsCount) || 8;
  // Build table rows for shared text table format with padded column widths
  // First pass: collect all cell values to determine max widths per column
  const columnValues = [[], [], [], [], []];  // 5 columns
  // Header row
  columnValues[0].push('Rozd');
  columnValues[1].push('Stol 1');
  columnValues[2].push('Stol 2');
  columnValues[3].push('IMP A');
  columnValues[4].push('Imp B');
  // Vulnerability short labels
  const vulShort = { none: '-', NS: 'NS', EW: 'EW', both: 'both' };
  // Data rows cell values
  const dataCells = [];
  let played = 0;
  let impA = 0;
  let impB = 0;
  for (let b = 1; b <= boardsCount; b++) {
    const bEntry = d.boards && d.boards[b] ? d.boards[b] : { t1: emptyContract(), t2: emptyContract() };
    const c1 = bEntry.t1;
    const c2 = bEntry.t2;
    let rowImpA = '';
    let rowImpB = '';
    // Get vulnerability and dealer for this board
    const boardNum = ((b - 1) % 16) + 1;
    const vulMap = {
      1: 'none', 2: 'NS', 3: 'EW', 4: 'both',
      5: 'NS', 6: 'EW', 7: 'both', 8: 'none',
      9: 'NS', 10: 'EW', 11: 'both', 12: 'none',
      13: 'NS', 14: 'EW', 15: 'both', 16: 'none'
    };
    const vulnerability = vulMap[boardNum] || 'none';
    const dealerLetters = ['N', 'E', 'S', 'W'];
    const dealer = dealerLetters[(boardNum - 1) % 4];
    const vulShortLabel = vulShort[vulnerability] || '-';
    const firstCol = `${boardNum} ${vulShortLabel}/${dealer}`;
    if (isCompleteContract(c1) && isCompleteContract(c2)) {
      const s1 = contractToScore(c1, b);
      const s2 = contractToScore(c2, b);
      if (s1 !== null && s2 !== null) {
        played++;
        const imp = impFromDiff(s1 - s2);
        rowImpA = imp > 0 ? imp : 0;
        rowImpB = imp < 0 ? -imp : 0;
        impA += rowImpA;
        impB += rowImpB;
      }
    }
    const share1 = fmtDealsEntryShareContract(c1, b);
    const share2 = fmtDealsEntryShareContract(c2, b);
    // Collect cell values for width calculation
    columnValues[0].push(firstCol);
    columnValues[1].push(share1);
    columnValues[2].push(share2);
    columnValues[3].push(rowImpA.toString());
    columnValues[4].push(rowImpB.toString());
    // Row: board+vul/dealer | contract1 | contract2 | IMP A | IMP B
    dataCells.push({ firstCol, share1, share2, rowImpA, rowImpB });
  }
  // Calculate max width for each column (add 2 chars padding)
  const colWidths = columnValues.map(col => {
    let maxLen = 0;
    for (const val of col) {
      maxLen = Math.max(maxLen, val.length);
    }
    return maxLen + 2;  // add small padding
  });
  // Second pass: build padded table rows
  const tableRows = [];
  // Header row with padding
  const headerCells = ['Rozd', 'Stol 1', 'Stol 2', 'IMP A', 'Imp B'];
  const headerRow = headerCells.map((cell, i) => cell.padEnd(colWidths[i])).join(' | ');
  tableRows.push(headerRow);
  // Separator row with padded dashes
  const separatorRow = colWidths.map(w => '-'.repeat(w)).join(' | ');
  tableRows.push(separatorRow);
  // Data rows with padded values
  for (let i = 0; i < dataCells.length; i++) {
    const row = dataCells[i];
    const paddedCells = [
      row.firstCol.padEnd(colWidths[0]),
      row.share1.padEnd(colWidths[1]),
      row.share2.padEnd(colWidths[2]),
      row.rowImpA.toString().padEnd(colWidths[3]),
      row.rowImpB.toString().padEnd(colWidths[4])
    ];
    tableRows.push(paddedCells.join(' | '));
  }
  // Full shared text: triple backticks wrap everything
  const dLine = d.createdAt ? new Date(d.createdAt) : null;
  const locale = getLang() === 'en' ? 'en-GB' : 'pl-PL';
  const lines = [];
  lines.push('```');
  lines.push(`ePierniczek — ${teamA} vs ${teamB}`);
  const dateStr = dLine ? dLine.toLocaleDateString(locale, { weekday: 'long', month: '2-digit', day: '2-digit' }) : t('common.none');
  lines.push(`Data: ${dateStr}`);
  lines.push(`${getLang() === 'en' ? 'Game' : 'Gra'}: Duplicate · ${boardsCount} ${t('common.boards')}`);
  lines.push('');
  lines.push(getLang() === 'en' ? 'Players:' : 'Zawodnicy:');
  const p1 = d.players?.t1 || {};
  const p2 = d.players?.t2 || {};
  lines.push(`${t('match.table1')} (${teamA} NS / ${teamB} EW): N: ${p1.N || t('common.none')} S: ${p1.S || t('common.none')} E: ${p1.E || t('common.none')} W: ${p1.W || t('common.none')}`);
  lines.push(`${t('match.table2')} (${teamA} EW / ${teamB} NS): N: ${p2.N || t('common.none')} S: ${p2.S || t('common.none')} E: ${p2.E || t('common.none')} W: ${p2.W || t('common.none')}`);
  lines.push('');
  lines.push(getLang() === 'en' ? 'Boards:' : 'Rozdania:');
  // Add table header and rows (padded widths)
  lines.push(tableRows[0]);  // header with padded widths
  // Add data rows (no separate separator row needed - widths handle it)
  for (let i = 1; i < tableRows.length; i++) {
    lines.push(tableRows[i]);
  }
  // Summary
  const diff = (impA || 0) - (impB || 0);
  const vpA = vpFromImpDiff(diff, boardsCount, Number(d.vpScale) || 20);
  const summaryLabel = getLang() === 'en' ? 'Summary' : 'Podsumowanie';
  const completedLabel = getLang() === 'en' ? 'boards completed' : 'rozdań ukończonych';
  lines.push(`${summaryLabel}: ${ played }/${ boardsCount } ${ completedLabel }; ${ Math.abs(diff) } IMP dla ${diff >= 0 ? teamA : teamB}; VP: ${vpA.toFixed(1)} / ${ (Number(d.vpScale) || 20) - vpA}`);
  lines.push('```');
  return lines.join('\n');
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
  const text = buildDealsEntryShareText();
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
  if (!isCompleteContract(c)) {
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
  if (!isCompleteContract(raw)) {
    showSaveFeedback(t('entry.hintFill'));
    return false;
  }

  const contract = raw.level === 'PASS'
    ? { level: 'PASS', strain: '', dbl: '', decl: '', result: '=', updatedAt: new Date().toISOString(), deviceId: state.deviceId || null }
    : { ...raw, updatedAt: new Date().toISOString(), deviceId: state.deviceId || null };

  isCommittingFormContract = true;
  try {
    const ok = applyStateChange(candidate => {
      candidate.duplicate = candidate.duplicate || {};
      candidate.duplicate.boards = candidate.duplicate.boards || {};
      if (!candidate.duplicate.boards[board]) {
        candidate.duplicate.boards[board] = { t1: emptyContract(), t2: emptyContract() };
      }
      if (!candidate.duplicate.boards[board].t1) candidate.duplicate.boards[board].t1 = emptyContract();
      if (!candidate.duplicate.boards[board].t2) candidate.duplicate.boards[board].t2 = emptyContract();
      candidate.duplicate.boards[board][role] = { ...contract };
    });

    if (!ok) {
      return false;
    }

    closeConfirmation();
    const maxBoard = Number(state.duplicate.boardsCount) || 1;
    if (board < maxBoard) {
      applyStateChange(candidate => {
        candidate.ui = candidate.ui || {};
        candidate.ui.currentBoard = board + 1;
      });
    }
    updateEntryUI();
    showSaveFeedback(t('entry.saved', { board }));
    return true;
  } finally {
    isCommittingFormContract = false;
  }
}

function applyResultsPayload(payload) {
  if (!payload || !payload.matchId || !payload.tableId || !Array.isArray(payload.results)) {
    throw new Error(t('match.importNoData'));
  }
  if (payload.matchId !== state.matchId) {
    const confirmed = typeof window !== 'undefined' && typeof window.confirm === 'function'
      ? window.confirm(t('match.importOtherMatch', { id: payload.matchId }))
      : false;
    if (!confirmed) return false;
  }
  const scanStatus = document.getElementById('scan-status');
  if (scanStatus) scanStatus.textContent = '';
  if (typeof closeScan === 'function') closeScan();
  if (typeof showImportResultsSummary !== 'function') {
    throw new Error(t('match.importNoData'));
  }
  showImportResultsSummary(payload);
  return true;
}
