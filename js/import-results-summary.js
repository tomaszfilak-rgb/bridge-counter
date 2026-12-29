/* Bridge Counter V2 – Import Results Summary modal */

let importPayload = null; // QR payload with results from table 2

/**
 * Show the import results summary modal after scanning a QR.
 * Called from match-details.js after applyResultsPayload.
 * @param {Object} payload - The decoded QR payload with kind: 'results'
 */
function showImportResultsSummary(payload) {
  importPayload = payload;
  applyTranslations(document);

  // Display status tiles based on comparison
  displayStatusTiles();

  // Display deals grid
  displayDealsGrid();

  // Show the modal
  const modal = document.getElementById('import-results-summary');
  if (modal) {
    modal.hidden = false;
    document.body.classList.add('import-results-active');
  }
}

/**
 * Compare the scanned results with local state and display status tiles (2x2 grid).
 */
function displayStatusTiles() {
  const tilesContainer = document.getElementById('import-status-tiles');
  if (!tilesContainer) return;

  const boardsCount = Number(state.duplicate.boardsCount) || 8;
  const tableId = importPayload.tableId === 't2' ? 't2' : 't1';
  const scannedResults = importPayload.results || [];

  // Build a map of board -> scanned contract
  const scannedMap = {};
  for (const r of scannedResults) {
    const board = Number(r.board);
    if (!isNaN(board)) {
      scannedMap[board] = {
        level: r.contract?.level || '',
        strain: r.contract?.strain || '',
        dbl: r.contract?.dbl || '',
        decl: r.contract?.decl || '',
        result: r.contract?.result || ''
      };
    }
  }

  // Determine status for each board
  const statuses = {};
  for (let b = 1; b <= boardsCount; b++) {
    const localEntry = state.duplicate.boards?.[b];
    const scannedEntry = scannedMap[b];

    if (!scannedEntry) {
      // No result in scanned package for this board
      statuses[b] = 'waiting';
      continue;
    }

    if (!localEntry) {
      // Local has no result, scanned has one -> New
      statuses[b] = 'new';
      continue;
    }

    // Compare results
    const localResult = localEntry[tableId]?.result || '';
    const scannedResult = scannedEntry.result || '';

    if (localResult === scannedResult && localEntry[tableId]?.level === scannedEntry.level) {
      // Identical -> Already saved
      statuses[b] = 'already-saved';
    } else if (localResult !== '' && localResult !== undefined) {
      // Both have results, but they differ -> Conflict
      statuses[b] = 'conflict';
    } else {
      // Fallback -> New
      statuses[b] = 'new';
    }
  }

  // Clear and render 2x2 grid (max 4 boards visible at once)
  tilesContainer.innerHTML = '';

  // Show up to 4 boards in the 2x2 grid
  const boardsToShow = Math.min(boardsCount, 4);

  for (let i = 1; i <= boardsToShow; i++) {
    const tile = document.createElement('div');
    tile.className = `status-tile status-tile--${statuses[i] || 'waiting'}`;
    tile.dataset.board = i;
    tile.dataset.status = statuses[i] || 'waiting';

    // Add board number (no sensitive data revealed)
    tile.innerHTML = `
      <span class="status-number" data-i18n="common.board">Board ${i}</span>
      <span class="status-indicator"></span>
    `;

    tile.addEventListener('click', () => {
      // Click on tile could scroll to that board in the deals list
    });

    tilesContainer.appendChild(tile);
  }
}

/**
 * Display the deals grid with board numbers and status indicators.
 * Shows all boards, responsive layout (4 columns on wide, auto-fit on narrow).
 */
function displayDealsGrid() {
  const dealsGrid = document.getElementById('import-deals-grid');
  const dealsCard = document.getElementById('import-deals-card');
  if (!dealsGrid || !dealsCard) return;

  const boardsCount = Number(state.duplicate.boardsCount) || 8;
  const tableId = importPayload.tableId === 't2' ? 't2' : 't1';
  const scannedResults = importPayload.results || [];

  // Build scanned map
  const scannedMap = {};
  for (const r of scannedResults) {
    const board = Number(r.board);
    if (!isNaN(board)) {
      scannedMap[board] = {
        level: r.contract?.level || '',
        strain: r.contract?.strain || '',
        dbl: r.contract?.dbl || '',
        decl: r.contract?.decl || '',
        result: r.contract?.result || ''
      };
    }
  }

  let html = '';

  for (let b = 1; b <= boardsCount; b++) {
    const localEntry = state.duplicate.boards?.[b];
    const scannedEntry = scannedMap[b];

    // Determine status
    let statusClass = 'status-waiting';
    let statusAria = 'Oczekiwanie';

    if (!scannedEntry) {
      statusClass = 'status-waiting';
      statusAria = 'Brak w paczce';
    } else if (!localEntry) {
      statusClass = 'status-new';
      statusAria = 'Nowy wynik';
    } else {
      const localResult = localEntry[tableId]?.result || '';
      const scannedResult = scannedEntry.result || '';

      if (localResult === scannedResult && localEntry[tableId]?.level === scannedEntry.level) {
        statusClass = 'status-already';
        statusAria = 'Identyczne';
      } else {
        statusClass = 'status-conflict';
        statusAria = 'Konflikt';
      }
    }

    html += `
      <div class="deal-tile" data-board="${b}" aria-label="Board ${b}" role="button" tabindex="0">
        <span class="deal-number">${b}</span>
        <span class="deal-status ${statusClass}" aria-hidden="true"></span>
        <span class="deal-status-visual" aria-label="${statusAria}"></span>
      </div>
    `;
  }

  dealsGrid.innerHTML = html;

  // Show deals card
  dealsCard.hidden = false;

  // Add click handlers to deal tiles
  document.querySelectorAll('.deal-tile').forEach(tile => {
    tile.addEventListener('click', () => {
      // Could navigate to details, but per spec no individual buttons per deal
    });
  });
}

/**
 * Handle "Zapisz całą paczkę" button click.
 * Atomically saves all results: new results added, conflicts overwritten,
 * identical left unchanged, waiting left unchanged.
 */
function handleSavePackage() {
  const btn = document.getElementById('import-save-package');
  btn.disabled = true;
  btn.textContent = t('common.save');

  try {
    const tableId = importPayload.tableId === 't2' ? 't2' : 't1';
    const results = importPayload.results || [];

    // Build new boards state
    const newBoards = { ...state.duplicate.boards };
    let hasChanges = false;

    for (const r of results) {
      const b = Number(r.board);
      if (!Number.isFinite(b) || b < 1) continue;

      ensureBoardEntry(b);
      // Ensure clone of board object so modifying sub-properties works safely
      newBoards[b] = { ...(newBoards[b] || {}) };

      const existing = newBoards[b][tableId];
      const scannedLevel = r.contract?.level || '';
      const scannedResult = r.contract?.result || '';

      if (!existing || existing.level === '' || existing.result === '') {
        // No local result -> add new
        newBoards[b][tableId] = {
          level: scannedLevel,
          strain: r.contract?.strain || '',
          dbl: r.contract?.dbl || '',
          decl: r.contract?.decl || '',
          result: scannedResult,
          updatedAt: r.contract?.updatedAt || new Date().toISOString(),
          deviceId: r.contract?.deviceId || state.deviceId
        };
        hasChanges = true;
      } else if (
        existing.level === scannedLevel &&
        existing.result === scannedResult
      ) {
        // Identical -> leave unchanged
        // (no change needed, hasChanges stays as-is)
      } else {
        // Conflict -> overwrite
        newBoards[b][tableId] = {
          level: scannedLevel,
          strain: r.contract?.strain || '',
          dbl: r.contract?.dbl || '',
          decl: r.contract?.decl || '',
          result: scannedResult,
          updatedAt: r.contract?.updatedAt || new Date().toISOString(),
          deviceId: r.contract?.deviceId || state.deviceId
        };
        hasChanges = true;
      }
    }

    // Save state
    state.duplicate.boards = newBoards;
    saveState();

    // Recalculate table results, IMP and VP
    renderOverview();
    renderBoardStatusTable();

    // Hide the modal
    hideImportResultsSummary();

    showSaveFeedback(t('match.importSuccess', { table: tableId === 't1' ? '1' : '2' }));

  } catch (e) {
    // On error, restore button state
    const btn = document.getElementById('import-save-package');
    btn.disabled = false;
    btn.textContent = t('import.results.summary.save');
    showSaveFeedback(t('save.error.generic', { message: e.message }));
  }
}

/**
 * Handle "Anuluj" button click - close summary without changes.
 */
function handleCancel() {
  hideImportResultsSummary();
}

/**
 * Hide the import results summary modal.
 */
function hideImportResultsSummary() {
  const modal = document.getElementById('import-results-summary');
  if (modal) modal.hidden = true;
  document.body.classList.remove('import-results-active');
  importPayload = null;
}

/* ---------- Event binding ---------- */
if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
  document.addEventListener('DOMContentLoaded', () => {
    // Bind save button
    const btnSave = document.getElementById('import-save-package');
    if (btnSave) {
      btnSave.addEventListener('click', handleSavePackage);
    }

    // Bind cancel button
    const btnCancel = document.getElementById('import-cancel');
    if (btnCancel) {
      btnCancel.addEventListener('click', handleCancel);
    }
  });
}
