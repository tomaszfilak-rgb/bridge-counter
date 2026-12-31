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
function fmtShareContract(c) {
  if (!isCompleteContract(c)) return '—';
  if (c.level === 'PASS') return 'PAS';
  let s = `${c.level}${c.strain}${c.dbl || ''}`;
  if (c.decl) s += ` (${c.decl})`;
  s += ` ${c.result || '—'}`;
  return s;
}

// Share text format: [level][strain] [declarer] [result] [score]
// Strain symbols: ♣ ♦ ♥ ♠, NT = no trump
function fmtShareContractShare(c, boardNumber) {
  if (!isCompleteContract(c)) return '—';
  if (c.level === 'PASS') return 'PAS';
  // Map strain letters to symbols
  const strainSymbols = { C: '♣', D: '♦', H: '♥', S: '♠', NT: 'NT' };
  const strainSym = strainSymbols[c.strain] || c.strain;
  let s = `${c.level}${strainSym}${c.dbl ? c.dbl.toLowerCase() : ''}`;
  // Add declarer position after contract
  if (c.decl) s += ` ${c.decl}`;
  // Add result (overtricks/undertricks) - add + sign only for numeric over/under results
  // '=' means contract made exactly, no sign needed
  let resultStr = c.result !== undefined && c.result !== null ? c.result : '—';
  // Only add + sign for positive numeric results that aren't '='
  if (resultStr !== '—' && resultStr !== '=' && !resultStr.startsWith('+') && !resultStr.startsWith('-')) {
    resultStr = '+' + resultStr;
  }
  s += ` ${resultStr}`;
  // Add score in brackets to visually separate from trick result
  try {
    const score = contractToScore(c, boardNumber);
    if (score !== null) {
      // Format score in brackets: (450) or (-50)
      s += ` (${score})`;
    } else {
      s += ` (—)`;
    }
  } catch (e) {
    s += ` (—)`;
  }
  return s;
}

function buildShareText() {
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
    const bEntry = d.boards?.[b] || { t1: emptyContract(), t2: emptyContract() };
    const c1 = bEntry.t1;
    const c2 = bEntry.t2;
    let rowImpA = '';
    let rowImpB = '';
    // Get vulnerability and dealer for this board
    // Board numbers cycle 1-16, vulnerability/dealer determined by board number
    // Using simple mapping based on board number modulo 16 (matches actual implementation)
    const boardNum = ((b - 1) % 16) + 1;
    // Determine vulnerability from board number pattern
    const vulMap = {
      1: 'none', 2: 'NS', 3: 'EW', 4: 'both',
      5: 'NS', 6: 'EW', 7: 'both', 8: 'none',
      9: 'NS', 10: 'EW', 11: 'both', 12: 'none',
      13: 'NS', 14: 'EW', 15: 'both', 16: 'none'
    };
    const vulnerability = vulMap[boardNum] || 'none';
    // Dealer cycles: N, E, S, W repeating every 4 boards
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
    const share1 = fmtShareContractShare(c1, b);
    const share2 = fmtShareContractShare(c2, b);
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
  const text = buildShareText();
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

  const boardsCount = Number(d.boardsCount) || 8;
  let playedCount = 0;
  let impA = 0;
  let impB = 0;

  for (let b = 1; b <= boardsCount; b++) {
    const bEntry = d.boards?.[b];
    if (!bEntry) continue;
    const c1 = bEntry.t1;
    const c2 = bEntry.t2;
    if (isCompleteContract(c1) && isCompleteContract(c2)) {
      const s1 = contractToScore(c1, b);
      const s2 = contractToScore(c2, b);
      if (s1 !== null && s2 !== null) {
        playedCount++;
        const signedTeamAImp = impFromDiff(s1 - s2);
        const teamAImp = Math.max(0, signedTeamAImp);
        const teamBImp = Math.max(0, -signedTeamAImp);
        impA += teamAImp;
        impB += teamBImp;
      }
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
    el('md-diff-line').textContent = t('match.diff', { diff: Math.abs(diff), team: diff >= 0 ? (d.teamA || t('common.teamA')) : (d.teamB || t('common.teamB')) });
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
  const boardsCount = Number(d.boardsCount) || 8;
  const teamA = d.teamA || t('common.teamA');
  const teamB = d.teamB || t('common.teamB');

  const vulnerabilityLabels = { none: 'None', NS: 'NS', EW: 'EW', both: 'Both' };
  const formatContract = (contract) => {
    if (!isCompleteContract(contract)) return '—';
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
    if (!isCompleteContract(contract) || score === null) return '—';
    return score > 0 ? `+${score}` : String(score);
  };
  const formatTableResult = (contract, score) => {
    const summary = formatContract(contract);
    const nsScore = formatNsScore(score, contract);
    return summary === '—' ? '—' : `${summary} · ${nsScore}`;
  };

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
  let totalTeamAImp = 0;
  let totalTeamBImp = 0;

  for (let b = 1; b <= boardsCount; b++) {
    const meta = getBoardMeta(b);
    const vulnerability = vulnerabilityLabels[meta.vulnerability] || meta.vulnerability;

    const bEntry = d.boards?.[b] || { t1: emptyContract(), t2: emptyContract() };
    const c1 = bEntry.t1;
    const c2 = bEntry.t2;

    const hasT1 = isCompleteContract(c1);
    const hasT2 = isCompleteContract(c2);
    const s1 = hasT1 ? contractToScore(c1, b) : null;
    const s2 = hasT2 ? contractToScore(c2, b) : null;

    let teamAImp = null;
    let teamBImp = null;
    if (s1 !== null && s2 !== null && hasT1 && hasT2) {
      const signedTeamAImp = impFromDiff(s1 - s2);
      teamAImp = Math.max(0, signedTeamAImp);
      teamBImp = Math.max(0, -signedTeamAImp);
      totalTeamAImp += teamAImp;
      totalTeamBImp += teamBImp;
    }

    const t2ForDisplay = hasT1 ? c2 : null;
    html += `<tr>
      <td class="board-column"><span>${b} (${vulnerability})</span><small>${esc(t('entry.dealer'))} ${meta.dealer}</small></td>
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
