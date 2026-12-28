/* Bridge Counter V2 – Match Details functionality */

document.addEventListener('DOMContentLoaded', () => {
  initMatchDetails();
});

function initMatchDetails() {
  if (!state.matchId) {
    showSaveFeedback('Brak aktywnego meczu.');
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
      state.ui = state.ui || {};
      state.ui.lastActiveMode = 'duplicate';
      state.mode = 'home';
      saveState();
      window.location.href = 'index.html';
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
function fmtShareContract(c) {
  if (!c || !c.level) return '—';
  if (c.level === 'PASS') return 'PAS';
  let s = `${c.level}${c.strain}${c.dbl || ''}`;
  if (c.decl) s += ` (${c.decl})`;
  s += ` ${c.result || '—'}`;
  return s;
}

function buildShareText() {
  const d = state.duplicate;
  const teamA = d.teamA || 'Drużyna A';
  const teamB = d.teamB || 'Drużyna B';
  const boardsCount = Number(d.boardsCount) || 8;
  const lines = [];
  lines.push(`Bridge Counter — ${teamA} vs ${teamB}`);
  const date = d.createdAt ? new Date(d.createdAt) : null;
  lines.push(`Data: ${date ? date.toLocaleDateString('pl-PL') : '—'}`);
  lines.push(`Gra: Duplicate · ${boardsCount} rozdań`);
  const p1 = d.players?.t1 || {};
  const p2 = d.players?.t2 || {};
  lines.push('');
  lines.push('Zawodnicy:');
  lines.push(`Stół 1 (${teamA}): N: ${p1.N || '—'} S: ${p1.S || '—'} E: ${p1.E || '—'} W: ${p1.W || '—'}`);
  lines.push(`Stół 2 (${teamB}): N: ${p2.N || '—'} S: ${p2.S || '—'} E: ${p2.E || '—'} W: ${p2.W || '—'}`);
  lines.push('');
  lines.push('Rozdania:');
  for (let b = 1; b <= boardsCount; b++) {
    const c1 = d.boards?.[b]?.t1;
    const c2 = d.boards?.[b]?.t2;
    lines.push(`${b}. ${fmtShareContract(c1)} | ${fmtShareContract(c2)}`);
  }
  let played = 0;
  let impA = 0;
  let impB = 0;
  for (let b = 1; b <= boardsCount; b++) {
    const be = d.boards?.[b];
    if (!be || !be.t1 || !be.t1.level || !be.t2 || !be.t2.level) continue;
    const s1 = contractToScore(be.t1, b);
    const s2 = contractToScore(be.t2, b);
    if (s1 === null || s2 === null) continue;
    played++;
    const imp = impFromDiff(s1 - s2);
    impA += imp;
    impB -= imp;
  }
  const diff = impA - impB;
  const vpA = vpFromImpDiff(diff, boardsCount, Number(d.vpScale) || 20);
  lines.push('');
  lines.push(`Podsumowanie: ${played}/${boardsCount} rozdań ukończonych; Różnica: ${fmtSigned(diff)} IMP dla ${diff >= 0 ? teamA : teamB}; WN: ${vpA.toFixed(1)} / ${(Number(d.vpScale) || 20) - vpA}`);
  return lines.join('\n');
}

function showShareFallback(text) {
  const ta = el('md-share-fallback-text');
  if (ta) ta.value = text;
  const dlg = el('md-share-fallback');
  if (dlg && dlg.showModal) dlg.showModal();
  else if (dlg) dlg.setAttribute('open', '');
}

async function shareMatchResults() {
  if (!state.matchId) {
    showSaveFeedback('Brak aktywnego meczu.');
    return;
  }
  if (state.mode !== 'duplicate') {
    showSaveFeedback('Udostępnianie tylko dla meczu Duplicate.');
    return;
  }
  const text = buildShareText();
  const nav = { title: 'Bridge Counter — wyniki meczu', text };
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
    el('md-import-status').textContent = 'Brak aktywnego meczu – najpierw założyć mecz.';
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
      if (entry && entry.level) hasData = true;
    }
    if (!hasData) {
      el('md-import-status').textContent = 'Brak zapisanych rozdania – najpierw wpisz kontrakty w Widoku/Wpis.';
      return;
    }

    const tableId = state.role === 't2' ? 't2' : 't1';
    const results = [];
    for (let b = 1; b <= boardsCount; b++) {
      const entry = state.duplicate.boards?.[b]?.[tableId];
      if (entry && entry.level) {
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
    if (typeof qrcode !== 'function') throw new Error('Brak biblioteki QR');
    // choose type number automatically; try a few sizes
    let qr = null;
    for (let type = 0; type <= 40; type++) {
      try { qr = qrcode(type, 'M'); qr.addData(jsonStr); qr.make(); break; } catch (e) { qr = null; }
    }
    if (!qr) throw new Error('Kod QR za duży');
    visual.innerHTML = qr.createSvgTag({ scalable: true, margin: 2 });
    // Clear status on success
    el('md-import-status').textContent = '';
  } catch (e) {
    // Library not available or error generating QR - show textarea fallback
    visual.innerHTML = `<p class="muted">Nie udało się wygenerować QR (${esc(e.message)}). Użyj kodu tekstowego poniżej.</p>`;
    el('md-import-status').textContent = 'Skaner niedostępny – wklej kod JSON poniżej';
    textarea.style.display = 'block';
  }
}

/* ---------- Overview Calculation ---------- */
function renderOverview() {
  const d = state.duplicate;
  const nameA = el('md-score-name-a');
  const nameB = el('md-score-name-b');
  if (nameA) nameA.textContent = d.teamA || 'Drużyna A';
  if (nameB) nameB.textContent = d.teamB || 'Drużyna B';

  const boardsCount = Number(d.boardsCount) || 8;
  let playedCount = 0;
  let impA = 0;
  let impB = 0;

  for (let b = 1; b <= boardsCount; b++) {
    const bEntry = d.boards?.[b];
    if (!bEntry) continue;
    const c1 = contractToScore(bEntry.t1, b);
    const c2 = contractToScore(bEntry.t2, b);
    if (c1 !== null && c2 !== null && bEntry.t1.level && bEntry.t2.level) {
      playedCount++;
      const net = c1 - c2;
      const boardImp = impFromDiff(net);
      impA += boardImp;
      impB -= boardImp;
    }
  }

  const diff = impA - impB;
  const vpA = vpFromImpDiff(diff, boardsCount, Number(d.vpScale) || 20);
  const vpB = (Number(d.vpScale) || 20) - vpA;

  if (el('md-imp-a')) el('md-imp-a').textContent = fmtSigned(impA);
  if (el('md-imp-b')) el('md-imp-b').textContent = fmtSigned(impB);
  if (el('md-vp-a')) el('md-vp-a').textContent = vpA.toFixed(1);
  if (el('md-vp-b')) el('md-vp-b').textContent = vpB.toFixed(1);
  if (el('md-played-count')) el('md-played-count').textContent = playedCount;
  if (el('md-total-count')) el('md-total-count').textContent = boardsCount;
  if (el('md-diff-line')) {
    el('md-diff-line').textContent = `Różnica: ${Math.abs(diff)} IMP dla ${diff >= 0 ? (d.teamA || 'Drużyna A') : (d.teamB || 'Drużyna B')}`;
  }
}

/* ---------- Players Management ---------- */
function bindMatchDetailsPlayerInputs() {
  for (const table of ['t1', 't2']) {
    for (const seat of ['N', 'S', 'E', 'W']) {
      const inp = el(`md-p-${table}-${seat}`);
      if (!inp) continue;
      inp.addEventListener('input', (e) => {
        state.duplicate.players = state.duplicate.players || { t1:{N:'',S:'',E:'',W:''}, t2:{N:'',S:'',E:'',W:''} };
        state.duplicate.players[table] = state.duplicate.players[table] || { N:'', S:'', E:'', W:'' };
        state.duplicate.players[table][seat] = e.target.value;
        saveState();
      });
    }
  }
}

function renderPlayers() {
  const d = state.duplicate;
  const teamA = d.teamA || 'Drużyna A';
  const teamB = d.teamB || 'Drużyna B';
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

/* ---------- Board Status Table (Separate columns for NS points and EW points per table) ---------- */
function renderBoardStatusTable() {
  const container = el('md-board-status-table');
  if (!container) return;
  const d = state.duplicate;
  const boardsCount = Number(d.boardsCount) || 8;
  const teamA = d.teamA || 'Drużyna A';
  const teamB = d.teamB || 'Drużyna B';

  let html = `<table class="match-results-table">
    <thead>
      <tr>
        <th class="board-column" rowspan="2">Rozd.</th>
        <th class="vulnerability-column" rowspan="2">Założenia</th>
        <th class="table-one-heading table-one-start" colspan="5">Stół 1 (${esc(teamA)} NS / ${esc(teamB)} EW)</th>
        <th class="table-two-heading table-two-start" colspan="5">Stół 2 (${esc(teamB)} NS / ${esc(teamA)} EW)</th>
        <th class="imp-column" rowspan="2">IMP</th>
      </tr>
      <tr>
        <th class="table-one-heading table-one-start">Kontrakt</th>
        <th class="table-one-heading">Rozgr.</th>
        <th class="table-one-heading">Rez.</th>
        <th class="table-one-heading">NS Pkt</th>
        <th class="table-one-heading">EW Pkt</th>
        <th class="table-two-heading table-two-start">Kontrakt</th>
        <th class="table-two-heading">Rozgr.</th>
        <th class="table-two-heading">Rez.</th>
        <th class="table-two-heading">NS Pkt</th>
        <th class="table-two-heading">EW Pkt</th>
      </tr>
    </thead>
    <tbody>`;
  let cardsHtml = '<div class="match-result-cards">';

  for (let b = 1; b <= boardsCount; b++) {
    const meta = getBoardMeta(b);
    const vulBadge = `<span class="badge-vul vul-${meta.vulnerability}">${esc(meta.vulnerability)}</span>`;

    const bEntry = d.boards?.[b] || { t1: emptyContract(), t2: emptyContract() };
    const c1 = bEntry.t1;
    const c2 = bEntry.t2;

    const hasT1 = c1 && c1.level !== '';
    const hasT2 = c2 && c2.level !== '';

    const s1 = contractToScore(c1, b);
    const s2 = contractToScore(c2, b);

    let impStr = '—';
    if (s1 !== null && s2 !== null && hasT1 && hasT2) {
      const net = s1 - s2;
      impStr = fmtSigned(impFromDiff(net));
    }

    const fmtContract = (c) => (!c || !c.level) ? '—' : (c.level === 'PASS' ? 'PAS' : `${c.level}${c.strain}${c.dbl || ''}`);
    const fmtDecl = (c) => (!c || !c.level || c.level === 'PASS') ? '—' : (c.decl || '—');
    const fmtRes = (c) => (!c || !c.level || c.level === 'PASS') ? '—' : (c.result || '—');
    
    const fmtNs = (c, score) => {
      if (!c || !c.level) return '—';
      if (c.level === 'PASS') return '0';
      if (score === null) return '—';
      return score > 0 ? `+${score}` : (score < 0 ? `${score}` : '0');
    };

    const fmtEw = (c, score) => {
      if (!c || !c.level) return '—';
      if (c.level === 'PASS') return '0';
      if (score === null) return '—';
      return score > 0 ? `-${score}` : (score < 0 ? `+${Math.abs(score)}` : '0');
    };

    const t1Contract = fmtContract(c1);
    const t1Decl = fmtDecl(c1);
    const t1Res = fmtRes(c1);
    const t1Ns = fmtNs(c1, s1);
    const t1Ew = fmtEw(c1, s1);

    const t2Contract = hasT1 ? fmtContract(c2) : '—';
    const t2Decl = hasT1 ? fmtDecl(c2) : '—';
    const t2Res = hasT1 ? fmtRes(c2) : '—';
    const t2Ns = hasT1 ? fmtNs(c2, s2) : '—';
    const t2Ew = hasT1 ? fmtEw(c2, s2) : '—';

    const secondTableClass = hasT1 ? 'table-two-cell' : 'table-two-cell is-unplayed';
    html += `<tr>
      <td class="board-column">${b}</td>
      <td class="vulnerability-column">${vulBadge}</td>
      <td class="table-one-cell">${esc(t1Contract)}</td>
      <td class="table-one-cell">${esc(t1Decl)}</td>
      <td class="table-one-cell">${esc(t1Res)}</td>
      <td class="table-one-cell">${esc(t1Ns)}</td>
      <td class="table-one-cell">${esc(t1Ew)}</td>
      <td class="${secondTableClass}">${esc(t2Contract)}</td>
      <td class="${secondTableClass}">${esc(t2Decl)}</td>
      <td class="${secondTableClass}">${esc(t2Res)}</td>
      <td class="${secondTableClass}">${esc(t2Ns)}</td>
      <td class="${secondTableClass}">${esc(t2Ew)}</td>
      <td class="imp-column">${esc(impStr)}</td>
    </tr>`;

    const cardFields = (values) => `
      <dl class="match-result-fields">
        <div><dt>Kontrakt</dt><dd>${esc(values.contract)}</dd></div>
        <div><dt>Rozgrywający</dt><dd>${esc(values.declarer)}</dd></div>
        <div><dt>Rezultat</dt><dd>${esc(values.result)}</dd></div>
        <div><dt>Punkty NS</dt><dd>${esc(values.ns)}</dd></div>
        <div><dt>Punkty EW</dt><dd>${esc(values.ew)}</dd></div>
      </dl>`;
    cardsHtml += `<article class="match-result-card">
      <header class="match-result-card-header">
        <h3>Rozdanie ${b}</h3>
        ${vulBadge}
      </header>
      <section class="match-result-table-one">
        <h4>Stół 1</h4>
        ${cardFields({ contract: t1Contract, declarer: t1Decl, result: t1Res, ns: t1Ns, ew: t1Ew })}
      </section>
      <section class="match-result-table-two${hasT1 ? '' : ' is-unplayed'}">
        <h4>Stół 2</h4>
        ${cardFields({ contract: t2Contract, declarer: t2Decl, result: t2Res, ns: t2Ns, ew: t2Ew })}
      </section>
      <div class="match-result-imp"><span>Różnica IMP</span><strong>${esc(impStr)}</strong></div>
    </article>`;
  }

  html += `</tbody></table>`;
  cardsHtml += '</div>';
  container.innerHTML = html + cardsHtml;
}

/* ---------- Scan / Import / Join (shared dialog in js/app.js) ---------- */
function onJoinApplied() {
  renderOverview();
  renderPlayers();
  renderBoardStatusTable();
  setTimeout(closeScan, 800);
}

function applyResultsPayload(payload) {
  if (!payload.matchId || !payload.tableId || !Array.isArray(payload.results)) throw new Error('Brak danych wyników.');
  if (payload.matchId !== state.matchId) {
    if (!confirm('ID meczu w kodzie różni się od bieżącego. Zaimportować mimo to?')) return;
  }
  const tableId = payload.tableId === 't2' ? 't2' : 't1';
  for (const r of payload.results) {
    const b = Number(r.board);
    if (!Number.isFinite(b)) continue;
    ensureBoardEntry(b);
    state.duplicate.boards[b][tableId] = {
      level: r.contract.level || '',
      strain: r.contract.strain || '',
      dbl: r.contract.dbl || '',
      decl: r.contract.decl || '',
      result: r.contract.result || '',
      updatedAt: r.contract.updatedAt || new Date().toISOString(),
      deviceId: r.contract.deviceId || null
    };
  }
  saveState();
  renderOverview();
  renderBoardStatusTable();
  el('scan-status').textContent = `Pomyślnie zaimportowano wyniki ze Stołu ${tableId === 't1' ? '1' : '2'}.`;
  setTimeout(closeScan, 800);
}
