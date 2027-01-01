/* Bridge Counter V2 – Match Details functionality */

document.addEventListener('DOMContentLoaded', () => {
  initI18n();
  initMatchDetails();
});

function initMatchDetails() {
  if (!state.matchId) {
    showSaveFeedback(t('match.noActive'));
  }

  // Navigation buttons
  const entryLink = document.getElementById('entry-link');
  if (entryLink) {
    entryLink.addEventListener('click', (e) => {
      e.preventDefault();
      window.location.href = 'deals-entry.html';
    });
  }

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

  // Bottom action buttons
  const btnShareQR = document.getElementById('md-btn-share-our-qr');
  if (btnShareQR) {
    btnShareQR.addEventListener('click', () => renderMatchQr('results'));
  }

  const btnJoinQR = document.getElementById('md-btn-join-qr');
  if (btnJoinQR) {
    btnJoinQR.addEventListener('click', () => renderMatchQr('join'));
  }

  const btnImportQR = document.getElementById('md-btn-import-qr');
  if (btnImportQR) {
    btnImportQR.addEventListener('click', () => openScan('import'));
  }

  // Bind player inputs
  bindMatchDetailsPlayerInputs();

  // Share via Web Share (Duplicate only)
  const btnShareWhatsapp = document.getElementById('md-btn-share-whatsapp');
  if (btnShareWhatsapp) {
    btnShareWhatsapp.addEventListener('click', () => shareMatchResults());
    if (state.mode !== 'duplicate') btnShareWhatsapp.hidden = true;
  }
  const fallbackClose = document.getElementById('md-share-fallback-close');
  if (fallbackClose) {
    fallbackClose.addEventListener('click', () => {
      const dlg = el('md-share-fallback');
      if (dlg && dlg.close) dlg.close();
    });
  }

  // Render sections
  renderOverview();
  renderPlayers();
  renderBoardStatusTable();
}

/* ---------- Share via Web Share (Duplicate only) ---------- */
function showShareFallback(text) {
  const ta = el('md-share-fallback-text');
  if (ta) ta.value = text;
  const dlg = el('md-share-fallback');
  if (dlg && dlg.showModal) dlg.showModal();
  else if (dlg) dlg.setAttribute('open', '');
}

async function shareMatchResults() {
  if (!state.matchId) {
    showSaveFeedback(t('match.noActive'));
    return;
  }
  if (state.mode !== 'duplicate') {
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
  const nav = { title: t('match.pageTitle'), text };
  try {
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share(nav);
        return;
      } catch (e) {
        if (e && e.name === 'AbortError') return;
      }
    }
  } catch (e) {
    // fall through to fallback dialog
  }
  showShareFallback(text);
}

/* ---------- QR Payload Generation & Display ---------- */
function renderMatchQr(kind = 'results') {
  const visual = document.getElementById('md-qr-visual');
  const textarea = document.getElementById('md-qr-text');
  if (!visual || !textarea) return;
  visual.innerHTML = '';

  // Need match data to generate QR
  if (!state.matchId) {
    el('md-import-status').textContent = t('match.noMatchFirst');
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
    // For results QR, need at least some boards entered
    const boardsCount = Number(state.duplicate.boardsCount) || 8;
    let hasData = false;
    for (let b = 1; b <= boardsCount && !hasData; b++) {
      const entry = state.duplicate.boards?.[b]?.[state.role === 't2' ? 't2' : 't1'];
      if (isCompleteContract(entry)) hasData = true;
    }
    if (!hasData) {
      el('md-import-status').textContent = t('match.noSavedDeals');
      return;
    }

    const tableId = state.role === 't2' ? 't2' : 't1';
    const results = [];
    for (let b = 1; b <= boardsCount; b++) {
      const entry = state.duplicate.boards?.[b]?.[tableId];
      if (isCompleteContract(entry)) {
        results.push({ board: b, contract: entry });
      }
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
  textarea.style.display = 'block';

  // Generate QR code – use identical pattern to new-match.js
  try {
    if (typeof qrcode !== 'function') throw new Error('QR');
    // choose type number automatically; try a few sizes
    let qr = null;
    for (let type = 0; type <= 40; type++) {
      try { qr = qrcode(type, 'M'); qr.addData(jsonStr); qr.make(); break; } catch (e) { qr = null; }
    }
    if (!qr) throw new Error('QR size');
    visual.innerHTML = qr.createSvgTag({ scalable: true, margin: 2 });
    // Clear status on success
    el('md-import-status').textContent = '';
  } catch (e) {
    // Library not available or error generating QR - show textarea fallback
    visual.innerHTML = `<p class="muted">${esc(t('match.qrError', { error: e.message }))}</p>`;
    el('md-import-status').textContent = t('match.scannerUnavailable');
    textarea.style.display = 'block';
  }
}

/* ---------- Overview Calculation ---------- */
function renderOverview() {
  const d = state.duplicate;

  // Team names in match meta rows
  const teamAEl = el('match-team-a');
  const teamBEl = el('match-team-b');
  if (teamAEl) teamAEl.textContent = d.teamA || t('common.teamA');
  if (teamBEl) teamBEl.textContent = d.teamB || t('common.teamB');

  const nameA = el('md-score-name-a');
  const nameB = el('md-score-name-b');
  if (nameA) nameA.textContent = d.teamA || t('common.teamA');
  if (nameB) nameB.textContent = d.teamB || t('common.teamB');

  const summary = calculateMatchSummary(d);

  if (el('md-imp-a')) el('md-imp-a').textContent = fmtSigned(summary.impA);
  if (el('md-imp-b')) el('md-imp-b').textContent = fmtSigned(summary.impB);
  if (el('md-vp-a')) el('md-vp-a').textContent = summary.vpA.toFixed(1);
  if (el('md-vp-b')) el('md-vp-b').textContent = summary.vpB.toFixed(1);
  if (el('md-played-count')) el('md-played-count').textContent = summary.playedCount;
  if (el('md-total-count')) el('md-total-count').textContent = summary.boardsCount;
  if (el('md-diff-line')) {
    el('md-diff-line').textContent = t('match.diff', { diff: Math.abs(summary.diff), team: summary.diff >= 0 ? (d.teamA || t('common.teamA')) : (d.teamB || t('common.teamB')) });
  }
}

/* ---------- Players Management ---------- */
function bindMatchDetailsPlayerInputs() {
  for (const table of ['t1', 't2']) {
    for (const seat of ['N', 'S', 'E', 'W']) {
      const inp = el(`md-p-${table}-${seat}`);
      if (!inp) continue;
      inp.addEventListener('input', (e) => {
        const value = e.target.value;
        applyStateChange((candidate) => {
          candidate.duplicate.players = candidate.duplicate.players || { t1:{N:'',S:'',E:'',W:''}, t2:{N:'',S:'',E:'',W:''} };
          candidate.duplicate.players[table] = candidate.duplicate.players[table] || { N:'', S:'', E:'', W:'' };
          candidate.duplicate.players[table][seat] = value;
        });
      });
    }
  }
}

function renderPlayers() {
  const d = state.duplicate;
  const teamA = d.teamA || t('common.teamA');
  const teamB = d.teamB || t('common.teamB');
  if (el('players-md-t1-ns-team')) el('players-md-t1-ns-team').textContent = teamA;
  if (el('players-md-t1-ew-team')) el('players-md-t1-ew-team').textContent = teamB;
  if (el('players-md-t2-ns-team')) el('players-md-t2-ns-team').textContent = teamB;
  if (el('players-md-t2-ew-team')) el('players-md-t2-ew-team').textContent = teamA;

  for (const table of ['t1', 't2']) {
    for (const seat of ['N', 'S', 'E', 'W']) {
      const inp = el(`md-p-${table}-${seat}`);
      if (!inp) continue;
      inp.value = d.players?.[table]?.[seat] || '';
    }
  }
}

/* ---------- Duplicate match results table ---------- */
function renderBoardStatusTable() {
  const container = el('md-board-status-table');
  if (!container) return;
  const d = state.duplicate;
  const teamA = d.teamA || t('common.teamA');
  const teamB = d.teamB || t('common.teamB');

  const vulnerabilityLabels = { none: 'None', NS: 'NS', EW: 'EW', both: 'Both' };
  const formatContract = (contract) => {
    if (!MatchResults.isCompleteContract(contract)) return '—';
    if (contract.level === 'PASS') return 'PASS · — · 0';
    const strain = { C: '♣', D: '♦', H: '♥', S: '♠', NT: 'NT' }[contract.strain] || contract.strain || '—';
    const declarer = contract.decl || '—';
    const target = 6 + Number(contract.level);
    let tricks = '—';
    if (contract.result === '=') tricks = String(target);
    else if (/^[+-]\d+$/.test(String(contract.result || ''))) {
      const made = target + Number(contract.result);
      if (made >= 0 && made <= 13) tricks = String(made);
    }
    return `${contract.level}${strain}${contract.dbl || ''} ${declarer} · ${tricks}`;
  };
  const formatNsScore = (score, contract) => {
    if (!MatchResults.isCompleteContract(contract) || score === null) return '—';
    return score > 0 ? `+${score}` : String(score);
  };
  const formatTableResult = (contract, score) => {
    const summary = formatContract(contract);
    const nsScore = formatNsScore(score, contract);
    return summary === '—' ? '—' : `${summary} · ${nsScore}`;
  };

  const { rows, totalTeamAImp, totalTeamBImp } = MatchResults.computeBoardResults(d);

  let html = `<table class="match-results-table">
    <colgroup>
      <col class="board-column">
      <col class="table-result-column">
      <col class="table-result-column">
      <col class="team-imp-column">
      <col class="team-imp-column">
    </colgroup>
    <thead>
      <tr>
        <th scope="col">${esc(t('common.dealer'))}</th>
  <th scope="col">${esc(t('match.table1'))} (${esc(teamA)} NS / ${esc(teamB)} EW)</th>
  <th scope="col">${esc(t('match.table2'))} (${esc(teamB)} NS / ${esc(teamA)} EW)</th>
        <th class="team-a-imp" scope="col">A IMP</th>
        <th class="team-b-imp" scope="col">B IMP</th>
      </tr>
    </thead>
    <tbody>`;

  for (const row of rows) {
    const meta = row.meta;
    const vulnerability = vulnerabilityLabels[meta.vulnerability] || meta.vulnerability;
    const c1 = row.table1;
    const c2 = row.table2;
    const s1 = row.score1;
    const s2 = row.score2;
    const hasT1 = row.hasT1;
    const teamAImp = row.teamAImp;
    const teamBImp = row.teamBImp;
    const t2ForDisplay = hasT1 ? c2 : null;

    html += `<tr>
      <td class="board-column"><span>${row.board} (${vulnerability})</span><small>${esc(t('entry.dealer'))} ${meta.dealer}</small></td>
      <td class="table-result-cell">${esc(formatTableResult(c1, s1))}</td>
      <td class="table-result-cell">${esc(formatTableResult(t2ForDisplay, s2))}</td>
      <td class="team-imp-cell team-a-imp">${teamAImp === null ? '—' : teamAImp}</td>
      <td class="team-imp-cell team-b-imp">${teamBImp === null ? '—' : teamBImp}</td>
    </tr>`;
  }

  html += `<tr class="results-total-row">
    <th colspan="3" scope="row">${esc(t('match.totalImp'))}</th>
    <td class="team-imp-cell team-a-imp">${totalTeamAImp}</td>
    <td class="team-imp-cell team-b-imp">${totalTeamBImp}</td>
  </tr></tbody></table>`;
  container.innerHTML = html;
}

/* ---------- Scan / Import / Join (shared dialog in js/app.js) ---------- */
function onJoinApplied() {
  renderOverview();
  renderPlayers();
  renderBoardStatusTable();
  setTimeout(closeScan, 800);
}

function applyResultsPayload(payload) {
  if (!payload.matchId || !payload.tableId || !Array.isArray(payload.results)) throw new Error(t('match.importNoData'));
  if (payload.matchId !== state.matchId) {
    if (!confirm('ID meczu w kodzie różni się od bieżącego. Zaimportować mimo to?')) return;
  }
  // Just verify payload and show import results summary modal without modifying state yet
  el('scan-status').textContent = '';
  showImportResultsSummary(payload);
  setTimeout(closeScan, 800);
}
