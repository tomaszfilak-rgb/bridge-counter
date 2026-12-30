/* Bridge Counter V2 – Deals Entry screen functionality */

const ENTRY_RESULT_STEPS = [
  '-13', '-12', '-11', '-10', '-9', '-8', '-7', '-6', '-5', '-4', '-3', '-2', '-1',
  '=', '+1', '+2', '+3', '+4', '+5', '+6',
];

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

function bindHeaderNavigation() {
  const homeLink = document.getElementById('home-link');
  if (homeLink) {
    homeLink.addEventListener('click', (e) => {
      e.preventDefault();
      if (state.matchId) {
        saveCurrentFormToState();
      }
      applyStateChange((candidate) => {
        candidate.ui = candidate.ui || {};
        candidate.ui.lastActiveMode = 'duplicate';
        candidate.mode = 'home';
      });
      window.location.href = 'index.html';
    });
  }

  const matchDataLink = document.getElementById('match-data-link');
  if (matchDataLink) {
    matchDataLink.addEventListener('click', (e) => {
      e.preventDefault();
      if (!state.matchId) return;
      saveCurrentFormToState();
      window.location.href = 'match-details.html';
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
    const entry = ensureBoardEntry(board);
    const c = entry[activeEntryRole()];
    const isSaved = c && (c.level || c.level === 'PASS');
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
  triggerScorePreviewUpdate();
}

function activeEntryRole() {
  return state.duplicate.activeRole || 'table1';
}

function getCurrentBoard() {
  state.duplicate = state.duplicate || {};
  if (!state.duplicate.currentBoard) {
    state.duplicate.currentBoard = 1;
  }
  return state.duplicate.currentBoard;
}

function ensureBoardEntry(board) {
  state.duplicate = state.duplicate || {};
  state.duplicate.boards = state.duplicate.boards || {};
  if (!state.duplicate.boards[board]) {
    state.duplicate.boards[board] = {
      table1: emptyContract(),
      table2: emptyContract(),
    };
  }
  return state.duplicate.boards[board];
}

function emptyContract() {
  return {
    level: '',
    strain: '',
    dbl: '',
    decl: '',
    result: '=',
  };
}

/* ---------- Score Preview ---------- */
function updateScorePreview(board) {
  const entry = ensureBoardEntry(board);
  const role = activeEntryRole();
  const c = entry[role];

  const pointsEl = document.getElementById('preview-points');
  const scoreEl = document.getElementById('preview-score');

  if (!pointsEl || !scoreEl) return;

  if (!c || (!c.level && c.level !== 'PASS')) {
    pointsEl.textContent = '—';
    scoreEl.textContent = t('entry.previewIncomplete');
    scoreEl.className = 'preview-sub text-muted';
    return;
  }

  const meta = getBoardMeta(board);
  const scoringType = state.duplicate.scoringType || 'imp';

  try {
    const res = calculateBridgeScore({
      level: c.level,
      strain: c.strain,
      dbl: c.dbl,
      declarer: c.decl,
      result: c.result,
      vulnerability: meta.vulnerability,
    });

    if (res.error) {
      pointsEl.textContent = '—';
      scoreEl.textContent = t('entry.previewError');
      scoreEl.className = 'preview-sub text-danger';
      return;
    }

    pointsEl.textContent = res.score > 0 ? `+${res.score}` : `${res.score}`;

    // Compare with other table if both filled
    const otherRole = role === 'table1' ? 'table2' : 'table1';
    const otherC = entry[otherRole];
    if (otherC && (otherC.level || otherC.level === 'PASS')) {
      const otherRes = calculateBridgeScore({
        level: otherC.level,
        strain: otherC.strain,
        dbl: otherC.dbl,
        declarer: otherC.decl,
        result: otherC.result,
        vulnerability: meta.vulnerability,
      });

      if (!otherRes.error) {
        // diff from NS perspective
        const nsScore1 = role === 'table1' ? (c.decl === 'N' || c.decl === 'S' ? res.score : -res.score) : (c.decl === 'N' || c.decl === 'S' ? -res.score : res.score);
        const nsScore2 = otherRole === 'table1' ? (otherC.decl === 'N' || otherC.decl === 'S' ? otherRes.score : -otherRes.score) : (otherC.decl === 'N' || otherC.decl === 'S' ? -otherRes.score : otherRes.score);
        const diff = nsScore1 - nsScore2;

        if (scoringType === 'imp') {
          const imp = diffToIMP(diff);
          scoreEl.textContent = t('entry.previewImpDiff', { imp: imp > 0 ? `+${imp}` : `${imp}` });
        } else {
          scoreEl.textContent = t('entry.previewMatchPoints', { diff: diff > 0 ? `+${diff}` : `${diff}` });
        }
        scoreEl.className = 'preview-sub text-forest';
      } else {
        scoreEl.textContent = t('entry.previewSingleTable');
        scoreEl.className = 'preview-sub text-muted';
      }
    } else {
      scoreEl.textContent = t('entry.previewSingleTable');
      scoreEl.className = 'preview-sub text-muted';
    }
  } catch (err) {
    pointsEl.textContent = '—';
    scoreEl.textContent = t('entry.previewError');
    scoreEl.className = 'preview-sub text-danger';
  }
}

function triggerScorePreviewUpdate() {
  updateScorePreview(getCurrentBoard());
}

/* ---------- Form bindings & saving ---------- */
function bindEntryEvents() {
  // Navigation buttons
  document.getElementById('entry-prev')?.addEventListener('click', () => {
    saveCurrentFormToState();
    if (getCurrentBoard() > 1) {
      applyStateChange(candidate => {
        candidate.duplicate.currentBoard--;
      });
      updateEntryUI();
    }
  });

  document.getElementById('entry-next')?.addEventListener('click', () => {
    saveCurrentFormToState();
    const maxBoard = Number(state.duplicate.boardsCount) || 1;
    if (getCurrentBoard() < maxBoard) {
      applyStateChange(candidate => {
        candidate.duplicate.currentBoard++;
      });
      updateEntryUI();
    }
  });

  // Result stepper
  document.getElementById('entry-result-down')?.addEventListener('click', () => {
    changeEntryResult(-1);
    saveCurrentFormToState();
  });
  document.getElementById('entry-result-up')?.addEventListener('click', () => {
    changeEntryResult(1);
    saveCurrentFormToState();
  });

  // Choice button groups (delegation)
  document.querySelectorAll('.level-group, .strain-group, .dbl-group, .decl-group').forEach(group => {
    group.addEventListener('click', (e) => {
      const btn = e.target.closest('.choice');
      if (!btn) return;

      const groupId = group.id;
      const value = btn.dataset.value;

      if (groupId === 'entry-level-group') {
        const currentSelected = group.querySelector('.choice.selected')?.dataset.value;
        const newVal = currentSelected === value ? '' : value;
        setSelectedInGroup(groupId, newVal);

        const contractDetails = document.getElementById('entry-contract-details');
        if (contractDetails) {
          contractDetails.hidden = !newVal || newVal === 'PASS';
        }
      } else {
        const currentSelected = group.querySelector('.choice.selected')?.dataset.value;
        const newVal = currentSelected === value ? '' : value;
        setSelectedInGroup(groupId, newVal);
      }

      saveCurrentFormToState();
      updateEntryUI();
    });
  });

  // Header navigation (Home & Match Data)
  const homeLink = document.getElementById('home-link');
  if (homeLink) {
    homeLink.addEventListener('click', (e) => {
      e.preventDefault();
      saveCurrentFormToState();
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
      saveCurrentFormToState();
      window.location.href = 'match-details.html';
    });
  }

  // Match Data / Summary drawer / modal toggle
  document.getElementById('open-match-data-btn')?.addEventListener('click', () => {
    if (!state.matchId) return;
    saveCurrentFormToState();
    window.location.href = 'match-details.html';
  });

  // Role switcher (Table 1 / Table 2)
  document.querySelectorAll('input[name="entry-role"]').forEach(radio => {
    radio.addEventListener('change', (e) => {
      saveCurrentFormToState();
      applyStateChange(candidate => {
        candidate.duplicate.activeRole = e.target.value;
      });
      updateEntryUI();
    });
  });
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

function saveCurrentFormToState() {
  const board = getCurrentBoard();
  const role = activeEntryRole();
  const contract = readFormToContract();

  applyStateChange(candidate => {
    candidate.duplicate = candidate.duplicate || {};
    candidate.duplicate.boards = candidate.duplicate.boards || {};
    candidate.duplicate.boards[board] = candidate.duplicate.boards[board] || {
      table1: emptyContract(),
      table2: emptyContract(),
    };
    candidate.duplicate.boards[board][role] = contract;
  });
}
