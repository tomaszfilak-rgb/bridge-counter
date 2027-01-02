/* Bridge Counter V2 – Home screen functionality */

document.addEventListener('DOMContentLoaded', () => {
  initI18n();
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
  const locale = getLang() === 'en' ? 'en-GB' : 'pl-PL';
  return d.toLocaleString(locale, {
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
  const maxBoard = mode === 'milton' ? (Number(state.milton.boardsCount) || 9999) : (Number(state.duplicate.boardsCount) || 1);
  const board = clampInt(state.ui?.currentBoard || 1, 1, maxBoard, 1);

  if (title) title.textContent = t('home.continueMatch');
  if (date) {
    const formatted = formatMatchDate(state.createdAt);
    if (formatted) {
      date.textContent = t('home.startedAt', { date: formatted });
      date.setAttribute('datetime', state.createdAt);
    } else {
      date.textContent = '';
      date.removeAttribute('datetime');
    }
  }
  if (meta) {
    const names = mode === 'milton'
      ? `${state.milton.nsName || t('common.ns')} vs ${state.milton.ewName || t('common.ew')}`
      : `${state.duplicate.teamA || t('common.teamA')} vs ${state.duplicate.teamB || t('common.teamB')}`;
    meta.textContent = t('home.meta', { names, board, max: maxBoard });
  }
}

let pendingNewGameAction = null;

function closeNewGameWarning() {
  const dlg = document.getElementById('new-game-warning');
  pendingNewGameAction = null;
  if (dlg && dlg.open && dlg.close) dlg.close();
  else if (dlg) dlg.removeAttribute('open');
}

function confirmNewGame(mode, action) {
  const dlg = document.getElementById('new-game-warning');
  if (!(state.matchId && state.createdAt) || !dlg) {
    action();
    return;
  }

  const title = document.getElementById('new-game-warning-title');
  const message = document.getElementById('new-game-warning-message');
  if (title) title.textContent = mode === 'milton' ? t('home.newMiltonWarningTitle') : t('home.newMatchWarningTitle');
  if (message) {
    message.textContent = mode === 'milton' ? t('home.newMiltonWarning') : t('home.newMatchWarning');
  }

  pendingNewGameAction = action;
  if (!dlg.open) {
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
  }
}

function bindHomeEvents() {
  const langBtn = document.getElementById('btn-language');
  const langMenu = document.getElementById('language-menu');
  if (langBtn && langMenu) {
    const closeLangMenu = () => {
      langMenu.hidden = true;
      langBtn.setAttribute('aria-expanded', 'false');
    };
    langBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = langMenu.hidden;
      langMenu.hidden = !open;
      langBtn.setAttribute('aria-expanded', String(open));
    });
    document.addEventListener('click', (e) => {
      if (!langMenu.hidden && !langMenu.contains(e.target)) closeLangMenu();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !langMenu.hidden) closeLangMenu();
    });
    langMenu.querySelectorAll('.language-option[data-lang]').forEach((opt) => {
      opt.addEventListener('click', () => {
        const lang = opt.getAttribute('data-lang');
        setLang(lang);
        renderHome();
        closeLangMenu();
      });
    });
  }

  const warningDlg = document.getElementById('new-game-warning');
  if (warningDlg) {
    const abortBtn = document.getElementById('new-game-abort');
    const proceedBtn = document.getElementById('new-game-proceed');
    if (abortBtn) abortBtn.addEventListener('click', closeNewGameWarning);
    if (proceedBtn) {
      proceedBtn.addEventListener('click', () => {
        const action = pendingNewGameAction;
        closeNewGameWarning();
        if (action) action();
      });
    }
    warningDlg.addEventListener('close', () => { pendingNewGameAction = null; });
  }

  const startDuplicate = () => confirmNewGame('duplicate', () => {
    if (applyStateChange((candidate) => {
      candidate.ui = candidate.ui || {};
      candidate.ui.lastActiveMode = 'duplicate';
      candidate.mode = 'duplicate';
    })) {
      window.location.href = 'new-match.html';
    }
  });

  for (const id of ['btn-new-dup', 'btn-start-dup']) {
    const btn = document.getElementById(id);
    if (btn) btn.addEventListener('click', startDuplicate);
  }

  const cont = document.getElementById('btn-continue-match');
  if (cont) {
    cont.addEventListener('click', () => {
      const isMilton = activeHomeMode() === 'milton';
      if (applyStateChange((candidate) => {
        candidate.mode = isMilton ? 'milton' : 'duplicate';
        candidate.ui = candidate.ui || {};
        candidate.ui.lastActiveMode = candidate.mode;
      })) {
        window.location.href = isMilton ? 'milton.html' : 'deals-entry.html';
      }
    });
  }

  for (const id of ['btn-new-milton', 'btn-start-milton']) {
    const btn = document.getElementById(id);
    if (btn) {
      btn.addEventListener('click', () => confirmNewGame('milton', () => {
        if (startNewMiltonSession()) {
          window.location.href = 'milton.html';
        }
      }));
    }
  }

  const joinBtn = document.getElementById('btn-join-match');
  if (joinBtn) {
    joinBtn.addEventListener('click', () => confirmNewGame('duplicate', () => openScan('join', handleJoinScan)));
  }
}

function handleJoinScan(payload) {
  if (!applyJoinPayload(payload)) return false;
  const scanStatus = document.getElementById('scan-status');
  if (scanStatus) scanStatus.textContent = t('scan.joined', { id: payload.match.id });
  setTimeout(() => { window.location.href = 'deals-entry.html'; }, 800);
  return true;
}
