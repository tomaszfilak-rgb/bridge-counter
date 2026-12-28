/* Bridge Counter V2 – Home screen functionality */

document.addEventListener('DOMContentLoaded', () => {
  renderHome();
  bindHomeEvents();
});

function activeHomeMode() {
  const mode = state.ui?.lastActiveMode || state.mode;
  return mode === 'milton' ? 'milton' : 'duplicate';
}

function formatMatchDate(iso) {
  const d = new Date(iso);
  if (!iso || Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('pl-PL', {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
  });
}

function renderHome() {
  const box = document.getElementById('home-continue');
  if (!box) return;

  const hasMatch = !!(state.matchId && state.createdAt);
  box.hidden = !hasMatch;
  if (!hasMatch) return;

  const mode = activeHomeMode();
  const title = document.getElementById('home-continue-title');
  const date = document.getElementById('home-continue-date');
  const meta = document.getElementById('home-continue-meta');
  const maxBoard = Number(mode === 'milton' ? state.milton.boardsCount : state.duplicate.boardsCount) || 1;
  const board = clampInt(state.ui?.currentBoard || 1, 1, maxBoard, 1);

  if (title) title.textContent = mode === 'milton' ? 'Kontynuuj sesję Milton' : 'Kontynuuj mecz';
  if (date) {
    const formatted = formatMatchDate(state.createdAt);
    if (formatted) {
      date.textContent = `Rozpoczęto ${formatted}`;
      date.setAttribute('datetime', state.createdAt);
    } else {
      date.textContent = '';
      date.removeAttribute('datetime');
    }
  }
  if (meta) {
    const names = mode === 'milton'
      ? `${state.milton.nsName || 'NS'} vs ${state.milton.ewName || 'EW'}`
      : `${state.duplicate.teamA || 'Drużyna A'} vs ${state.duplicate.teamB || 'Drużyna B'}`;
    meta.textContent = `${names} · rozdanie ${board}/${maxBoard}`;
  }
}

function bindHomeEvents() {
  const exportBtn = document.getElementById('btn-export');
  if (exportBtn) {
    exportBtn.addEventListener('click', () => {
      showSaveFeedback('Eksport nie jest jeszcze dostępny w V2.');
    });
  }

  const startDuplicate = () => {
    state.ui = state.ui || {};
    state.ui.lastActiveMode = 'duplicate';
    state.mode = 'duplicate';
    saveState();
    window.location.href = 'new-match.html';
  };

  for (const id of ['btn-new-dup', 'btn-start-dup']) {
    const btn = document.getElementById(id);
    if (btn) btn.addEventListener('click', startDuplicate);
  }

  const cont = document.getElementById('btn-continue-match');
  if (cont) {
    cont.addEventListener('click', () => {
      const isMilton = activeHomeMode() === 'milton';
      state.mode = isMilton ? 'milton' : 'duplicate';
      state.ui = state.ui || {};
      state.ui.lastActiveMode = state.mode;
      saveState();
      window.location.href = isMilton ? 'milton.html' : 'deals-entry.html';
    });
  }

  for (const id of ['btn-new-milton', 'btn-start-milton']) {
    const btn = document.getElementById(id);
    if (btn) {
      btn.addEventListener('click', () => {
        startNewMiltonSession();
        window.location.href = 'milton.html';
      });
    }
  }

  const joinBtn = document.getElementById('btn-join-match');
  if (joinBtn) {
    joinBtn.addEventListener('click', () => {
      // Create fresh match or prompt to join via scan dialog
      const fresh = startNewMatch({ role: 't2' });
      fresh.createdAt = new Date().toISOString();
      fresh.matchId = uid('m');
      saveState();
      window.location.href = 'match-details.html';
    });
  }
}
