/* Bridge Counter V2 – Match Details functionality */

let scanStream = null;
let scanTimer = null;
let scanMode = 'import'; // 'join' | 'import'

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

  // Bind scan dialog events
  bindScanDialogEvents();

  // Render sections
  renderOverview();
  renderPlayers();
  renderBoardStatusTable();
}

/* ---------- QR Payload Generation & Display ---------- */
function encodePayload(payload) {
  return JSON.stringify(payload);
}

function decodePayload(str) {
  const clean = String(str || '').trim();
  return JSON.parse(clean);
}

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

  let html = `<table style="width:100%; border-collapse:collapse; table-layout: fixed; font-size:11px; text-align:center;">
    <thead>
      <tr style="border-bottom:2px solid var(--line);">
        <th style="padding:6px; text-align:left;" rowspan="2">Rozd.</th>
        <th style="padding:6px; text-align:left;" rowspan="2">Założenia</th>
        <th style="padding:6px; background:var(--green-soft); border-left:1px solid var(--line);" colspan="5">Stół 1 (${teamA} NS / ${teamB} EW)</th>
        <th style="padding:6px; background:#f0e7d8; border-left:1px solid var(--line);" colspan="5">Stół 2 (${teamB} NS / ${teamA} EW)</th>
        <th style="padding:6px; border-left:1px solid var(--line);" rowspan="2">IMP</th>
      </tr>
      <tr style="border-bottom:2px solid var(--line);">
        <th style="padding:4px; background:var(--green-soft); border-left:1px solid var(--line);">Kontrakt</th>
        <th style="padding:4px; background:var(--green-soft);">Rozgr.</th>
        <th style="padding:4px; background:var(--green-soft);">Rez.</th>
        <th style="padding:4px; background:var(--green-soft);">NS Pkt</th>
        <th style="padding:4px; background:var(--green-soft);">EW Pkt</th>
        <th style="padding:4px; background:#f0e7d8; border-left:1px solid var(--line);">Kontrakt</th>
        <th style="padding:4px; background:#f0e7d8;">Rozgr.</th>
        <th style="padding:4px; background:#f0e7d8;">Rez.</th>
        <th style="padding:4px; background:#f0e7d8;">NS Pkt</th>
        <th style="padding:4px; background:#f0e7d8;">EW Pkt</th>
      </tr>
    </thead>
    <tbody>`;

  for (let b = 1; b <= boardsCount; b++) {
    const meta = getBoardMeta(b);
    const vulBadge = `<span class="badge-vul vul-${meta.vulnerability}" style="font-size:9px; padding:2px 4px; border-radius:4px;">${meta.vulnerability}</span>`;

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

    html += `<tr style="border-bottom:1px solid var(--line);">
      <td style="padding:6px; text-align:left; font-weight:600;">${b}</td>
      <td style="padding:6px; text-align:left;">${vulBadge}</td>
      <td style="padding:6px; border-left:1px solid var(--line);">${esc(t1Contract)}</td>
      <td style="padding:6px;">${esc(t1Decl)}</td>
      <td style="padding:6px;">${esc(t1Res)}</td>
      <td style="padding:6px;">${esc(t1Ns)}</td>
      <td style="padding:6px;">${esc(t1Ew)}</td>
      <td style="padding:6px; border-left:1px solid var(--line); color:${hasT1 ? 'inherit' : 'var(--muted)'};">${esc(t2Contract)}</td>
      <td style="padding:6px; color:${hasT1 ? 'inherit' : 'var(--muted)'};">${esc(t2Decl)}</td>
      <td style="padding:6px; color:${hasT1 ? 'inherit' : 'var(--muted)'};">${esc(t2Res)}</td>
      <td style="padding:6px; color:${hasT1 ? 'inherit' : 'var(--muted)'};">${esc(t2Ns)}</td>
      <td style="padding:6px; color:${hasT1 ? 'inherit' : 'var(--muted)'};">${esc(t2Ew)}</td>
      <td style="padding:6px; border-left:1px solid var(--line); font-weight:600;">${esc(impStr)}</td>
    </tr>`;
  }

  html += `</tbody></table>`;
  container.innerHTML = html;
}

/* ---------- Scan / Import / Join Dialog ---------- */
function openScan(mode = 'import') {
  scanMode = mode;
  el('scan-input').value = '';
  el('scan-status').textContent = '';
  el('scan-title').textContent = mode === 'join' ? 'Dołącz do meczu' : 'Importuj wyniki drugiego stołu';
  el('scan-desc').textContent = mode === 'join'
    ? 'Zeskanuj QR od założyciela meczu albo wklej kod JSON. Dołączysz jako Stół 2.'
    : 'Zeskanuj QR / wklej kod JSON / wczytaj plik z wynikami drugiego stołu.';
  const dlg = el('scan-dialog');
  if (dlg && dlg.showModal) dlg.showModal();
  else if (dlg) dlg.setAttribute('open', '');
}

function closeScan() {
  stopScan();
  const dlg = el('scan-dialog');
  if (dlg && dlg.close) dlg.close();
  else if (dlg) dlg.removeAttribute('open');
}

async function startScan() {
  el('scan-status').textContent = 'Uruchamiam kamerę...';
  try {
    stopScan();
    scanStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    const video = el('scan-video');
    video.srcObject = scanStream;
    await video.play();
    el('scan-status').textContent = 'Skieruj kamerę na kod QR.';
    tickScan();
  } catch (e) {
    el('scan-status').textContent = 'Nie udało się uruchomić kamery. Użyj wklejenia kodu lub pliku JSON.';
  }
}

function stopScan() {
  if (scanTimer) { cancelAnimationFrame(scanTimer); scanTimer = null; }
  if (scanStream) { scanStream.getTracks().forEach(t => t.stop()); scanStream = null; }
  const video = el('scan-video');
  if (video) { video.srcObject = null; }
}

function tickScan() {
  const video = el('scan-video');
  if (!video || !scanStream) return;
  if (video.readyState === video.HAVE_ENOUGH_DATA) {
    const canvas = el('scan-canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const jsqrFn = (typeof jsQR !== 'undefined' ? jsQR : (window.jsQR || null));
    if (jsqrFn) {
      const code = jsqrFn(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' });
      if (code && code.data) {
        el('scan-input').value = code.data;
        el('scan-status').textContent = 'Odczytano kod QR.';
        stopScan();
        applyScanInput();
        return;
      }
    } else {
      el('scan-status').textContent = 'Brak biblioteki skanera. Wklej kod JSON ręcznie.';
      stopScan();
      return;
    }
  }
  scanTimer = requestAnimationFrame(tickScan);
}

function handleScanFile(e) {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => { el('scan-input').value = String(reader.result || ''); el('scan-status').textContent = `Wczytano plik: ${file.name}`; };
  reader.readAsText(file);
  e.target.value = '';
}

function applyScanInput() {
  try {
    const payload = decodePayload(el('scan-input').value);
    if (payload.kind === 'join') {
      applyJoinPayload(payload);
    } else if (payload.kind === 'results') {
      applyResultsPayload(payload);
    } else {
      throw new Error('Nieznany typ payloadu.');
    }
  } catch (e) {
    el('scan-status').textContent = `Błąd: ${e.message}`;
  }
}

function applyJoinPayload(payload) {
  if (!payload.match || !payload.match.id) throw new Error('Brak danych meczu.');
  const m = payload.match;
  state.matchId = m.id;
  state.mode = 'duplicate';
  state.role = 't2';
  state.captainUnlocked = false;
  state.duplicate.teamA = m.teamA || state.duplicate.teamA;
  state.duplicate.teamB = m.teamB || state.duplicate.teamB;
  state.duplicate.boardsCount = clampInt(m.boardsCount || 8, 1, 16, 8);
  state.duplicate.vpScale = Number(m.vpScale) || 20;
  state.duplicate.boards = {};
  state.duplicate.players = { t1:{N:'',S:'',E:'',W:''}, t2:{N:'',S:'',E:'',W:''} };
  saveState();
  renderOverview();
  renderPlayers();
  renderBoardStatusTable();
  el('scan-status').textContent = `Dołączono do meczu ${m.id} jako Stół 2.`;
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

function bindScanDialogEvents() {
  const closeBtn = el('scan-close');
  if (closeBtn) closeBtn.addEventListener('click', closeScan);

  const startBtn = el('scan-start');
  if (startBtn) startBtn.addEventListener('click', startScan);

  const stopBtn = el('scan-stop');
  if (stopBtn) stopBtn.addEventListener('click', stopScan);

  const fileInp = el('scan-file');
  if (fileInp) fileInp.addEventListener('change', handleScanFile);

  const applyBtn = el('scan-apply');
  if (applyBtn) applyBtn.addEventListener('click', applyScanInput);

  const dialog = el('scan-dialog');
  if (dialog) {
    dialog.addEventListener('click', (e) => {
      e.target === dialog && closeScan();
    });
  }
}
