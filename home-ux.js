/* ---------- Home & Flows UX (SPEC.md §3.2) ---------- */

function renderHomeView() {
  const continueBox = el('home-continue-box');
  const continueTitle = el('home-continue-title');
  const continueDesc = el('home-continue-desc');

  const activeMode = state.ui?.lastActiveMode || state.mode || 'duplicate';
  const hasGame = state.ui?.onboarded && state.createdAt;

  if (hasGame && continueBox) {
    continueBox.style.display = 'block';
    const dateStr = new Date(state.createdAt).toLocaleString('pl-PL', {
      day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
    });
    const modeName = activeMode === 'milton' ? 'Milton session' : 'Duplicate match';
    if (continueTitle) continueTitle.textContent = `Kontynuuj ${modeName}`;
    if (continueDesc) continueDesc.textContent = `Wznowienie gry rozpoczętej ${dateStr}.`;
  } else if (continueBox) {
    continueBox.style.display = 'none';
  }
}

function initHomeFlows() {
  const btnHome = el('btn-goto-home');
  if (btnHome) {
    btnHome.addEventListener('click', () => {
      if (state.mode && state.mode !== 'home') {
        state.ui = state.ui || {};
        state.ui.lastActiveMode = state.mode;
      }
      state.mode = 'home';
      saveState();
      applyMode();
      renderHomeView();
    });
  }

  document.querySelectorAll('.mode-tab[data-mode]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const mode = e.target.dataset.mode;
      if (mode === 'home') {
        if (state.mode && state.mode !== 'home') {
          state.ui = state.ui || {};
          state.ui.lastActiveMode = state.mode;
        }
        state.mode = 'home';
        saveState();
        applyMode();
        renderHomeView();
      } else if (mode === 'duplicate' || mode === 'milton') {
        state.mode = mode;
        state.ui = state.ui || {};
        state.ui.lastActiveMode = mode;
        saveState();
        applyMode();
      }
    });
  });

  const btnCont = el('home-btn-continue');
  if (btnCont) {
    btnCont.addEventListener('click', () => {
      const target = state.ui?.lastActiveMode || (state.mode === 'home' ? 'duplicate' : state.mode) || 'duplicate';
      state.mode = target;
      saveState();
      applyMode();
    });
  }

  const btnNewDup = el('home-btn-new-dup');
  if (btnNewDup) {
    btnNewDup.addEventListener('click', () => {
      openNewDuplicateFlow();
    });
  }

  const btnNewMilton = el('home-btn-new-milton');
  if (btnNewMilton) {
    btnNewMilton.addEventListener('click', () => {
      openNewMiltonFlow();
    });
  }

  const btnJoin = el('home-btn-join');
  if (btnJoin) {
    btnJoin.addEventListener('click', () => {
      openJoinMatchFlow();
    });
  }
}

// Temporary pending state for safe new game creation (does not overwrite until confirmed)
let pendingNewGame = null;

function openNewDuplicateFlow() {
  pendingNewGame = {
    mode: 'duplicate',
    createdAt: new Date().toISOString(),
    matchId: uid('m'),
    role: 't1',
    captainUnlocked: false,
    duplicate: {
      teamA: 'Drużyna A',
      teamB: 'Drużyna B',
      boardsCount: 8,
      vpScale: 20,
      players: { t1: { N: '', S: '', E: '', W: '' }, t2: { N: '', S: '', E: '', W: '' } },
      boards: {}
    }
  };
  openWizard(true, 'duplicate', true);
}

function openNewMiltonFlow() {
  pendingNewGame = {
    mode: 'milton',
    createdAt: new Date().toISOString(),
    matchId: uid('milton'),
    milton: {
      nsName: 'NS',
      ewName: 'EW',
      boardsCount: 8,
      boards: {}
    }
  };
  openWizard(true, 'milton', false);
}

function openJoinMatchFlow() {
  openScan('join');
}
