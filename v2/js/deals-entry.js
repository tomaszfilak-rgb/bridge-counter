/* Bridge Counter V2 – Deals Entry screen functionality */

/* ---------- On DOM load ---------- */
document.addEventListener('DOMContentLoaded', () => {
  initDealsEntry();
});

/* ---------- Initialisation ---------- */
function initDealsEntry() {
  // Show appropriate screen based on match state
  if (!state.matchId) {
    // No active match: show message, do not load entry form
    showScreen('no-match');
    return;
  }
  showScreen('deals-entry');

  // Update UI based on state
  updateEntryUI();

  // Bind event listeners
  bindEntryEvents();
}

/* ---------- Screen management ---------- */
function showScreen(screenName) {
  // Hide all screens
  document.querySelectorAll('.entry-screen, .no-match').forEach(s => s.style.display = 'none');

  // Show requested screen
  const screen = document.getElementById(screenName);
  if (screen) screen.style.display = 'block';

  // Update match data visibility state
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

  // Update match name
  const matchNameEl = document.getElementById('match-name');
  if (matchNameEl) {
    matchNameEl.textContent = state.matchId ? 'Mecz ' + state.matchId : '—';
  }

  // Update vulnerability
  const vulEl = document.getElementById('entry-vul');
  if (vulEl) {
    vulEl.textContent = { none: '—', NS: 'NS', EW: 'EW', both: 'obie' }[meta.vulnerability] || '—';
    vulEl.className = `badge-vul vul-${meta.vulnerability}`;
  }

  // Update dealer
  const dealerEl = document.getElementById('entry-dealer');
  if (dealerEl) {
    dealerEl.textContent = meta.dealer;
  }

  // Update mobile vulnerability
  const vulElMobile = document.getElementById('entry-vul-mobile');
  if (vulElMobile) {
    vulElMobile.textContent = { none: '—', NS: 'NS', EW: 'EW', both: 'obie' }[meta.vulnerability] || '—';
    vulElMobile.className = `badge-vul vul-${meta.vulnerability}`;
  }

  // Update mobile dealer
  const dealerElMobile = document.getElementById('entry-dealer-mobile');
  if (dealerElMobile) {
    dealerElMobile.textContent = meta.dealer;
  }

  // Update board number
  const boardNumEl = document.getElementById('entry-board-num');
  if (boardNumEl) {
    boardNumEl.textContent = `Board ${board}/${maxBoard}`;
  }

  // Populate form from current board entry
  populateForm(board);

  // Calculate and show score preview
  updateScorePreview(board);
}

/* ---------- Populate form from state ---------- */
function populateForm(board) {
  const entry = ensureBoardEntry(board);
  const c = entry[state.role] || emptyContract();

  // Level radios
  const levelGroup = document.getElementById('entry-level-group');
  if (levelGroup) {
    levelGroup.querySelectorAll('.choice').forEach(btn => btn.classList.remove('selected'));
    if (c.level === 'PASS') {
      levelGroup.querySelector('.choice.pass').classList.add('selected');
    } else {
      const levelBtn = levelGroup.querySelector(`.choice[data-value="${c.level}"]`);
      if (levelBtn) levelBtn.classList.add('selected');
    }
  }

  // Show contract details when level is selected
  const contractDetails = document.getElementById('entry-contract-details');
  if (contractDetails) {
    const levelSelected = c.level && c.level !== 'PASS';
    contractDetails.hidden = !levelSelected;
  }

  // Strain radios
  const strainGroup = document.getElementById('entry-strain-group');
  if (strainGroup) {
    strainGroup.querySelectorAll('.choice').forEach(btn => btn.classList.remove('selected'));
    if (c.strain) {
      const strainBtn = strainGroup.querySelector(`.choice.suit[data-value="${c.strain}"]`);
      if (strainBtn) strainBtn.classList.add('selected');
    }
  }

  // Double radios
  const dblGroup = document.getElementById('entry-dbl-group');
  if (dblGroup) {
    dblGroup.querySelectorAll('.choice').forEach(btn => btn.classList.remove('selected'));
    if (c.dbl) {
      const dblBtn = dblGroup.querySelector(`.choice.${c.dbl.toLowerCase()}`);
      if (dblBtn) dblBtn.classList.add('selected');
    }
  }

  // Declarer radios
  const declGroup = document.getElementById('entry-decl-group');
  if (declGroup) {
    declGroup.querySelectorAll('.choice').forEach(btn => btn.classList.remove('selected'));
    if (c.decl) {
      const declBtn = declGroup.querySelector(`.choice.player[data-value="${c.decl}"]`);
      if (declBtn) declBtn.classList.add('selected');
    }
  }

  // Result selector
  const resultSel = document.getElementById('entry-result');
  if (resultSel) {
    resultSel.value = c.result || '';
  }

  // Update hint
  const hintEl = document.getElementById('entry-hint');
  if (hintEl) {
    const hasLevel = c.level && c.level !== 'PASS';
    hintEl.textContent = hasLevel ? 'Uzupełnij kontrakt i wynik' : 'Wybierz kontrakt i rezultat';
  }
}

/* ---------- Score preview ---------- */
function updateScorePreview(board) {
  const entry = ensureBoardEntry(board);
  const c = entry[state.role] || emptyContract();
  const score = contractToScore(c, board);

  const scoreEl = document.getElementById('entry-score');
  if (scoreEl) {
    if (score !== null && !Number.isNaN(score)) {
      scoreEl.textContent = String(score);
      scoreEl.className = `entry-outcome-value ${scoreClass(score)}`;
    } else {
      scoreEl.textContent = '—';
      scoreEl.className = 'entry-outcome-value';
    }
  }
}

/* ---------- Event binding ---------- */
function bindEntryEvents() {
  const board = getCurrentBoard();
  const maxBoard = Number(state.duplicate.boardsCount) || 1;

  // Level selection
  const levelGroup = document.getElementById('entry-level-group');
  if (levelGroup) {
    levelGroup.querySelectorAll('.choice').forEach(btn => {
      btn.addEventListener('click', () => {
        const value = btn.dataset.value;

        // Reset all level buttons
        levelGroup.querySelectorAll('.choice').forEach(b => b.classList.remove('selected'));

        if (value === 'PASS') {
          btn.classList.add('selected');
          // Clear other contract fields
          const strainGroup = document.getElementById('entry-strain-group');
          if (strainGroup) strainGroup.querySelectorAll('.choice').forEach(b => b.classList.remove('selected'));
          const dblGroup = document.getElementById('entry-dbl-group');
          if (dblGroup) dblGroup.querySelectorAll('.choice').forEach(b => b.classList.remove('selected'));
          const declGroup = document.getElementById('entry-decl-group');
          if (declGroup) declGroup.querySelectorAll('.choice').forEach(b => b.classList.remove('selected'));

          const resultSel = document.getElementById('entry-result');
          if (resultSel) resultSel.value = '';

          const contractDetails = document.getElementById('entry-contract-details');
          if (contractDetails) contractDetails.hidden = true;

          updateScorePreview(board);
          showSaveFeedback('Zapisano.');
          return;
        }

        btn.classList.add('selected');

        // Show contract details when level is selected
        const contractDetails = document.getElementById('entry-contract-details');
        if (contractDetails) contractDetails.hidden = false;

        updateScorePreview(board);
        showSaveFeedback('Wybrano poziom.');
      });
    });
  }

  // Strain selection
  const strainGroup = document.getElementById('entry-strain-group');
  if (strainGroup) {
    strainGroup.querySelectorAll('.choice').forEach(btn => {
      btn.addEventListener('click', () => {
        btn.classList.toggle('selected', btn.dataset.value === getSelectedStrain());
        updateScorePreview(board);
        showSaveFeedback('Wybrano miano.');
      });
    });
  }

  // Double selection
  const dblGroup = document.getElementById('entry-dbl-group');
  if (dblGroup) {
    dblGroup.querySelectorAll('.choice').forEach(btn => {
      btn.addEventListener('click', () => {
        btn.classList.toggle('selected', btn.dataset.value === getSelectedDbl());
        updateScorePreview(board);
        showSaveFeedback('Wybrano kontrabę.');
      });
    });
  }

  // Declarer selection
  const declGroup = document.getElementById('entry-decl-group');
  if (declGroup) {
    declGroup.querySelectorAll('.choice').forEach(btn => {
      btn.addEventListener('click', () => {
        btn.classList.toggle('selected', btn.dataset.value === getSelectedDecl());
        updateScorePreview(board);
        showSaveFeedback('Wybrano rozgrywającego.');
      });
    });
  }

  // Result selector change
  const resultSel = document.getElementById('entry-result');
  if (resultSel) {
    resultSel.addEventListener('change', () => {
      updateScorePreview(board);
      showSaveFeedback('Wybrano wynik.');
    });
  }

  // Save and next button
  const saveNext = document.getElementById('entry-save-next');
  if (saveNext) {
    saveNext.onclick = () => {
      readEntryFormToState();

      // Move to next board if not last
      if (state.ui.currentBoard < maxBoard) {
        state.ui.currentBoard += 1;
      }
      saveState();
      updateEntryUI();
      showSaveFeedback('Zapisano. Przejdź do następnego rozdania.');
    };
  }

  // Previous deal button
  const prevBtn = document.getElementById('entry-prev');
  if (prevBtn) {
    prevBtn.addEventListener('click', () => {
      if (board > 1) {
        state.ui.currentBoard = board - 1;
        saveState();
        updateEntryUI();
      }
    });
  }

  // Next deal button
  const nextBtn = document.getElementById('entry-next');
  if (nextBtn) {
    nextBtn.addEventListener('click', () => {
      if (board < maxBoard) {
        state.ui.currentBoard = board + 1;
        saveState();
        updateEntryUI();
      }
    });
  }

  // Home link
  const homeLink = document.getElementById('home-link');
  if (homeLink) {
    homeLink.addEventListener('click', (e) => {
      e.preventDefault();
      state.mode = 'home';
      saveState();
      render();
    });
  }

  // Match data link
  const matchDataLink = document.getElementById('match-data-link');
  if (matchDataLink) {
    matchDataLink.addEventListener('click', (e) => {
      e.preventDefault();
      // Placeholder - navigate to match data
      showSaveFeedback('Funkcja dostępna w widoku kapitana.');
    });
  }
}

/* ---------- Read form to state ---------- */
function readEntryFormToState() {
  const board = getCurrentBoard();
  const entry = ensureBoardEntry(board);
  const active = state.role === 't1' || state.role === 't2' ? state.role : 't1';

  entry[active] = {
    ...entry[active],
    level: getSelectedValue('entry-level-group'),
    strain: getSelectedValue('entry-strain-group'),
    dbl: getSelectedValue('entry-dbl-group'),
    decl: getSelectedValue('entry-decl-group'),
    result: document.getElementById('entry-result') ? document.getElementById('entry-result').value : '',
    updatedAt: new Date().toISOString(),
    deviceId: state.deviceId
  };
  saveState();
}

/* ---------- Helper getters ---------- */
function getSelectedValue(groupId) {
  const group = document.getElementById(groupId);
  if (!group) return '';
  const selected = group.querySelector('.choice.selected');
  return selected ? selected.dataset.value : '';
}

function getSelectedStrain() {
  const group = document.getElementById('entry-strain-group');
  if (!group) return '';
  const selected = group.querySelector('.choice.selected');
  return selected ? selected.dataset.value : '';
}

function getSelectedDbl() {
  const group = document.getElementById('entry-dbl-group');
  if (!group) return '';
  const selected = group.querySelector('.choice.selected');
  return selected ? selected.dataset.value : '';
}

function getSelectedDecl() {
  const group = document.getElementById('entry-decl-group');
  if (!group) return '';
  const selected = group.querySelector('.choice.selected');
  return selected ? selected.dataset.value : '';
}

/* ---------- Show save feedback ---------- */
function showSaveFeedback(msg) {
  const node = document.getElementById('entry-save-feedback');
  if (!node) return;
  node.textContent = msg;
  node.classList.add('visible');
  node.classList.remove('muted-state');
  setTimeout(() => { node.classList.add('muted-state'); node.textContent = 'Zapisano.'; }, 1800);
}
