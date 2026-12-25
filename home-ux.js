/* ---------- Home & Flows UX (SPEC.md §3.2) ---------- */

function renderHomeView() {
  const continueBox = el('home-continue-box');
  const continueTitle = el('home-continue-title');
  const continueDesc = el('home-continue-desc');

  if (state.ui?.onboarded && state.createdAt) {
    if (continueBox) continueBox.style.display = 'block';
    const dateStr = new Date(state.createdAt).toLocaleString('pl-PL', {
      day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
    });
    const modeName = state.mode === 'duplicate' ? 'Duplicate match' : 'Milton session';
    if (continueTitle) continueTitle.textContent = `Kontynuuj ${modeName}`;
    if (continueDesc) continueDesc.textContent = `Wznowienie gry rozpoczętej ${dateStr}.`;
  } else {
    if (continueBox) continueBox.style.display = 'none';
  }
}

function initHomeFlows() {
  const btnHome = el('btn-goto-home');
  if (btnHome) {
    btnHome.addEventListener('click', () => {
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
        state.mode = 'home';
        saveState();
        applyMode();
        renderHomeView();
      } else if (mode === 'duplicate' || mode === 'milton') {
        state.mode = mode;
        saveState();
        applyMode();
      }
    });
  });

  const btnCont = el('home-btn-continue');
  if (btnCont) {
    btnCont.addEventListener('click', () => {
      if (!state.mode || state.mode === 'home') state.mode = 'duplicate';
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

function openNewDuplicateFlow() {
  state.mode = 'duplicate';
  state.createdAt = new Date().toISOString();
  state.matchId = uid('m');
  state.role = 't1';
  state.captainUnlocked = false;
  state.duplicate.boards = {};
  state.duplicate.players = { t1: { N: '', S: '', E: '', W: '' }, t2: { N: '', S: '', E: '', W: '' } };
  saveState();
  openWizard(true, 'duplicate', true);
}

function openNewMiltonFlow() {
  state.mode = 'milton';
  state.createdAt = new Date().toISOString();
  state.matchId = uid('milton');
  state.milton.boards = {};
  saveState();
  openWizard(true, 'milton', false);
}

function openJoinMatchFlow() {
  openScan('join');
}

function openWizard(isConfiguring = false, flowMode = 'duplicate', showQrStep = false) {
  const dlg = el('wizard-dialog');
  if (!dlg) return;
  wizardStep = 1;
  updateWizardStepView(flowMode, showQrStep);

  const dupGroup = el('wizard-dup-group');
  const miltonGroup = el('wizard-milton-group');
  const roleRow = el('wizard-role-row');
  const closeBtn = el('wizard-close');
  if (closeBtn) closeBtn.style.display = isConfiguring ? 'inline-block' : 'none';

  if (flowMode === 'duplicate') {
    if (dupGroup) dupGroup.style.display = 'block';
    if (miltonGroup) miltonGroup.style.display = 'none';
    if (roleRow) roleRow.style.display = 'block';

    el('wizard-team-a').value = state.duplicate.teamA;
    el('wizard-team-b').value = state.duplicate.teamB;
    el('wizard-boards').value = state.duplicate.boardsCount;
    el('wizard-vp-scale').value = String(state.duplicate.vpScale);
    el('wizard-role').value = state.role;
    updateWizardPlayersTitle();

    const active = getActiveTable();
    el('wizard-p-N').value = state.duplicate.players?.[active]?.N || '';
    el('wizard-p-S').value = state.duplicate.players?.[active]?.S || '';
    el('wizard-p-E').value = state.duplicate.players?.[active]?.E || '';
    el('wizard-p-W').value = state.duplicate.players?.[active]?.W || '';
  } else {
    if (dupGroup) dupGroup.style.display = 'none';
    if (miltonGroup) miltonGroup.style.display = 'block';
    if (roleRow) roleRow.style.display = 'none';

    el('wizard-milton-ns').value = state.milton.nsName;
    el('wizard-milton-ew').value = state.milton.ewName;
    el('wizard-milton-boards').value = state.milton.boardsCount;
  }

  if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open','');
}

function updateWizardStepView(flowMode = 'duplicate', showQrStep = false) {
  const step1 = el('wizard-step-1');
  const step2 = el('wizard-step-2');
  const backBtn = el('wizard-back');
  const nextBtn = el('wizard-next');
  const submitBtn = el('wizard-submit');
  const title = el('wizard-title');

  if (wizardStep === 1) {
    if (step1) step1.style.display = 'block';
    if (step2) step2.style.display = 'none';
    if (backBtn) backBtn.style.display = 'none';
    if (nextBtn) nextBtn.style.display = flowMode === 'duplicate' && showQrStep ? 'inline-block' : 'none';
    if (submitBtn) submitBtn.style.display = flowMode === 'duplicate' && showQrStep ? 'none' : 'inline-block';
    if (title) title.textContent = flowMode === 'duplicate' ? 'Nowy mecz Duplicate — Konfiguracja' : 'Nowa sesja Milton — Ustawienia';
  } else {
    if (step1) step1.style.display = 'none';
    if (step2) step2.style.display = 'block';
    if (backBtn) backBtn.style.display = 'inline-block';
    if (nextBtn) nextBtn.style.display = 'none';
    if (submitBtn) submitBtn.style.display = 'inline-block';
    if (title) title.textContent = 'Dołączenie drugiego stołu (QR)';

    const payloadObj = buildJoinPayload();
    const payload = encodePayload(payloadObj);
    const qrTextInp = el('wizard-qr-text');
    const qrVisual = el('wizard-qr-visual');
    if (qrTextInp) qrTextInp.value = payload;
    if (qrVisual) renderQrTo(qrVisual, payload);
  }
}
