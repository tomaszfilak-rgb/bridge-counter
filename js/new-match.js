/* Bridge Counter V2 – New match page functionality */

let wizardMatchId = null;

document.addEventListener('DOMContentLoaded', () => {
  initI18n();
  initNewMatch();
});

/* ---------- Initialisation ---------- */
function initNewMatch() {
  const homeLink = el('home-link');
  if (homeLink) {
    homeLink.addEventListener('click', (e) => {
      e.preventDefault();
      window.location.href = 'index.html';
    });
  }

  const backBtn = el('new-back');
  if (backBtn) {
    backBtn.addEventListener('click', () => setStep(1));
  }

  const nextBtn = el('new-next');
  if (nextBtn) {
    nextBtn.addEventListener('click', () => {
      applyNewMatchConfig();
      setStep(2);
      renderJoinQr();
    });
  }

  const submitBtn = el('new-submit');
  if (submitBtn) {
    submitBtn.addEventListener('click', () => {
      // Ensure the new match is created from the form before leaving the page.
      applyNewMatchConfig();
      window.location.href = 'deals-entry.html';
    });
  }
}

/* ---------- Step switching ---------- */
function setStep(step) {
  const step1 = el('nm-step-1');
  const step2 = el('nm-step-2');
  const backBtn = el('new-back');
  const nextBtn = el('new-next');
  const submitBtn = el('new-submit');

  if (step === 1) {
    if (step1) step1.hidden = false;
    if (step2) step2.hidden = true;
    if (backBtn) backBtn.hidden = true;
    if (nextBtn) nextBtn.hidden = false;
    if (submitBtn) submitBtn.hidden = true;
  } else {
    if (step1) step1.hidden = true;
    if (step2) step2.hidden = false;
    if (backBtn) backBtn.hidden = false;
    if (nextBtn) nextBtn.hidden = true;
    if (submitBtn) submitBtn.hidden = false;
  }
}

/* ---------- Config -> state ---------- */
function applyNewMatchConfig() {
  const teamA = (el('new-team-a').value || '').trim() || t('common.teamA');
  const teamB = (el('new-team-b').value || '').trim() || t('common.teamB');
  const boardsRaw = el('new-boards').value;
  const boardsNum = Number(boardsRaw);
  const boardsCount = Number.isFinite(boardsNum) && boardsNum > 0 ? clampInt(boardsNum, 1, 16, 8) : 8;
  const vpScale = Number(el('new-vp-scale').value) || 20;

  // Reuse the match ID shown in the join QR when the wizard is submitted.
  startNewMatch({ role: 't1', teamA, teamB, boardsCount, matchId: wizardMatchId });
  wizardMatchId = state.matchId;
  state.duplicate.vpScale = vpScale;
  state.mode = 'duplicate';
  state.ui = state.ui || {};
  state.ui.lastActiveMode = 'duplicate';
  state.ui.dupSubtab = 'entry';
  state.ui.currentBoard = 1;
  state.ui.onboarded = true;
  saveState();
}

/* ---------- Join QR (step 2) ---------- */
function buildJoinPayload() {
  const d = state.duplicate;
  return {
    v: 1, kind: 'join',
    match: { id: state.matchId, type: 'duplicate', boardsCount: Number(d.boardsCount), teamA: d.teamA, teamB: d.teamB, vpScale: Number(d.vpScale) }
  };
}

function renderJoinQr() {
  const payload = buildJoinPayload();
  const text = JSON.stringify(payload);
  const textEl = el('new-qr-text');
  if (textEl) textEl.value = text;
  const visual = el('new-qr-visual');
  if (visual) renderQrTo(visual, text);
}

function renderQrTo(container, text) {
  container.innerHTML = '';
  try {
    if (typeof qrcode !== 'function') throw new Error(t('match.qrError', { error: 'QR lib' }));
    // choose type number automatically; try a few sizes
    let qr = null;
    for (let type = 0; type <= 40; type++) {
      try { qr = qrcode(type, 'M'); qr.addData(text); qr.make(); break; } catch (e) { qr = null; }
    }
    if (!qr) throw new Error('Kod QR za duży');
    container.innerHTML = qr.createSvgTag({ scalable: true, margin: 2 });
  } catch (e) {
    container.innerHTML = `<p class="muted">${esc(t('match.qrError', { error: e.message }))}</p>`;
  }
}
