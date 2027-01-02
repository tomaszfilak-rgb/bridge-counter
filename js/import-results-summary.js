/* Bridge Counter V2 – Import Results Summary modal */

let importPayload = null; // QR payload with results from table 2
let importSaveInProgress = false; // guard against double-click

const IMPORT_CONTRACT_FIELDS = ['level', 'strain', 'dbl', 'decl', 'result'];
const IMPORT_STATUS_SYMBOLS = {
  'already-saved': '✓',
  'new': '↓',
  'conflict': '!',
  'waiting': '⌛'
};

function normalizeImportContract(contract) {
  const out = {};
  for (const field of IMPORT_CONTRACT_FIELDS) {
    out[field] = contract && contract[field] != null ? String(contract[field]) : '';
  }
  return out;
}

function hasImportContract(contract) {
  return IMPORT_CONTRACT_FIELDS.some(field => (contract[field] || '') !== '');
}

function importContractsEqual(a, b) {
  return IMPORT_CONTRACT_FIELDS.every(field => (a[field] || '') === (b[field] || ''));
}

function buildImportScannedMap(payload) {
  const map = {};
  const results = payload && Array.isArray(payload.results) ? payload.results : [];
  for (const r of results) {
    const board = Number(r && r.board);
    if (Number.isInteger(board) && board >= 1) {
      map[board] = normalizeImportContract(r && r.contract);
    }
  }
  return map;
}

function classifyImportBoard(boardNumber, scannedMap, boards, tableId) {
  const scanned = scannedMap[boardNumber];
  if (!scanned) return 'waiting';
  const local = normalizeImportContract(boards && boards[boardNumber] && boards[boardNumber][tableId]);
  if (!hasImportContract(local)) return 'new';
  return importContractsEqual(local, scanned) ? 'already-saved' : 'conflict';
}

function getImportStatusSummary(boards, boardsCount, scannedMap, tableId) {
  const counts = { 'already-saved': 0, new: 0, conflict: 0, waiting: 0 };
  const statuses = {};
  for (let b = 1; b <= boardsCount; b++) {
    const status = classifyImportBoard(b, scannedMap, boards, tableId);
    statuses[b] = status;
    counts[status]++;
  }
  return { counts, statuses };
}

/**
 * Handle a decoded results payload from the shared scan dialog.
 * Validates the envelope, confirms a mismatched match ID, clears scan status
 * and opens the import summary. Screen handlers own closeScan() timing.
 * @param {Object} payload - The decoded QR payload with kind: 'results'
 * @returns {boolean} true when the summary was opened, false when cancelled
 */
function applyResultsPayload(payload) {
  if (!MatchExchange.isValidResultsPayload(payload)) {
    throw new Error(t('match.importNoData'));
  }
  if (payload.matchId !== state.matchId) {
    const confirmed = typeof window !== 'undefined' && typeof window.confirm === 'function'
      ? window.confirm(t('match.importOtherMatch', { id: payload.matchId }))
      : false;
    if (!confirmed) return false;
  }
  const scanStatus = document.getElementById('scan-status');
  if (scanStatus) scanStatus.textContent = '';
  if (typeof showImportResultsSummary !== 'function') {
    throw new Error(t('match.importNoData'));
  }
  showImportResultsSummary(payload);
  return true;
}

/**
 * Show the import results summary modal after scanning a QR.
 * Called from applyResultsPayload() above.
 * @param {Object} payload - The decoded QR payload with kind: 'results'
 */
function showImportResultsSummary(payload) {
  importPayload = payload;
  importSaveInProgress = false;
  applyTranslations(document);

  displayStatusTiles();
  displayDealsGrid();

  const btnSave = document.getElementById('import-save-package');
  if (btnSave) {
    btnSave.disabled = false;
    btnSave.textContent = t('import.results.summary.save');
  }

  const modal = document.getElementById('import-results-summary');
  if (modal) {
    modal.hidden = false;
    if (typeof modal.showModal === 'function') {
      modal.showModal();
    }
    document.body.classList.add('import-results-active');
  }
}

/**
 * Compare the scanned results with local state and display four status counters.
 */
function displayStatusTiles() {
  const tilesContainer = document.getElementById('import-status-tiles');
  if (!tilesContainer || !importPayload) return;

  const boardsCount = Number(state.duplicate && state.duplicate.boardsCount) || 8;
  const tableId = importPayload.tableId === 't2' ? 't2' : 't1';
  const scannedMap = buildImportScannedMap(importPayload);
  const { counts } = getImportStatusSummary(state.duplicate && state.duplicate.boards, boardsCount, scannedMap, tableId);

  tilesContainer.innerHTML = '';

  const order = ['already-saved', 'new', 'conflict', 'waiting'];
  for (const status of order) {
    const tile = document.createElement('div');
    tile.className = `status-tile status-tile--${status}`;
    tile.dataset.status = status;
    tile.innerHTML = `
      <span class="status-number">${counts[status]}</span>
      <span class="status-label" data-i18n="import.results.summary.counter.${status}">${t('import.results.summary.counter.' + status)}</span>
    `;
    tilesContainer.appendChild(tile);
  }
}

/**
 * Display the deals grid with board numbers and status indicators.
 */
function displayDealsGrid() {
  const dealsGrid = document.getElementById('import-deals-grid');
  const dealsCard = document.getElementById('import-deals-card');
  if (!dealsGrid || !dealsCard || !importPayload) return;

  const boardsCount = Number(state.duplicate && state.duplicate.boardsCount) || 8;
  const tableId = importPayload.tableId === 't2' ? 't2' : 't1';
  const scannedMap = buildImportScannedMap(importPayload);
  const { statuses } = getImportStatusSummary(state.duplicate && state.duplicate.boards, boardsCount, scannedMap, tableId);

  const statusClasses = {
    'already-saved': 'status-already',
    'new': 'status-new',
    'conflict': 'status-conflict',
    'waiting': 'status-waiting'
  };

  let html = '';
  for (let b = 1; b <= boardsCount; b++) {
    const status = statuses[b] || 'waiting';
    const statusKey = status === 'already-saved' ? 'already' : status;
    const statusLabel = t('import.results.summary.status.' + statusKey);
    const ariaLabel = t('import.results.summary.deal.aria', { board: b, status: statusLabel });
    html += `
      <div class="deal-tile" data-board="${b}" data-status="${status}" aria-label="${ariaLabel}">
        <span class="deal-number">${b}</span>
        <span class="deal-status ${statusClasses[status]}" aria-hidden="true">${IMPORT_STATUS_SYMBOLS[status]}</span>
      </div>
    `;
  }

  dealsGrid.innerHTML = html;
  dealsCard.hidden = false;
}

/**
 * Handle "Zapisz całą paczkę" button click.
 * Delegates the save-and-replace transaction to applyStateChange(), which
 * persists a deep copy of the state and commits it only when saving succeeds.
 */
function handleSavePackage() {
  if (importSaveInProgress || !importPayload) return;
  importSaveInProgress = true;

  const btn = document.getElementById('import-save-package');
  if (btn) {
    btn.disabled = true;
    btn.textContent = t('common.save');
  }

  let committed = false;

  try {
    const tableId = importPayload.tableId === 't2' ? 't2' : 't1';
    const results = Array.isArray(importPayload.results) ? importPayload.results : [];

    const ok = applyStateChange((candidate) => {
      if (!candidate.duplicate) {
        candidate.duplicate = { boardsCount: Number(candidate.duplicate && candidate.duplicate.boardsCount) || 8, boards: {} };
      }
      if (!candidate.duplicate.boards) candidate.duplicate.boards = {};
      const boardsCount = Number(candidate.duplicate.boardsCount) || 8;

      for (const r of results) {
        const b = Number(r && r.board);
        if (!Number.isInteger(b) || b < 1 || b > boardsCount) continue;

        const rawContract = r && r.contract;
        if (typeof isCompleteContract === 'function' && !isCompleteContract(rawContract)) continue;

        const scanned = normalizeImportContract(rawContract);
        if (!hasImportContract(scanned)) continue;

        if (!candidate.duplicate.boards[b]) candidate.duplicate.boards[b] = {};
        const local = normalizeImportContract(candidate.duplicate.boards[b][tableId]);

        if (hasImportContract(local) && importContractsEqual(local, scanned)) continue;

        candidate.duplicate.boards[b][tableId] = {
          ...scanned,
          updatedAt: (r && r.contract && r.contract.updatedAt) || new Date().toISOString(),
          deviceId: (r && r.contract && r.contract.deviceId) || candidate.deviceId || null
        };
      }
    });

    // applyStateChange() leaves the in-memory state untouched when saving fails
    if (!ok) {
      importSaveInProgress = false;
      if (btn) {
        btn.disabled = false;
        btn.textContent = t('import.results.summary.save');
      }
      return;
    }

    // Only after a successful commit: recalculate and close modal
    committed = true;
    if (typeof renderOverview === 'function') renderOverview();
    if (typeof renderBoardStatusTable === 'function') renderBoardStatusTable();
    if (typeof updateEntryUI === 'function') updateEntryUI();
    hideImportResultsSummary();
    showSaveFeedback(t('match.importSuccess', { table: tableId === 't1' ? '1' : '2' }));
  } catch (e) {
    if (!committed) {
      importSaveInProgress = false;
      if (btn) {
        btn.disabled = false;
        btn.textContent = t('import.results.summary.save');
      }
    }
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
  if (modal) {
    if (typeof modal.close === 'function' && modal.open) modal.close();
    modal.hidden = true;
  }
  document.body.classList.remove('import-results-active');
  importPayload = null;
  importSaveInProgress = false;
}

/* ---------- Event binding ---------- */
if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
  document.addEventListener('DOMContentLoaded', () => {
    const btnSave = document.getElementById('import-save-package');
    if (btnSave) {
      btnSave.addEventListener('click', handleSavePackage);
    }

    const btnCancel = document.getElementById('import-cancel');
    if (btnCancel) {
      btnCancel.addEventListener('click', handleCancel);
    }

    const modal = document.getElementById('import-results-summary');
    if (modal && typeof modal.addEventListener === 'function' && !modal.dataset?.importCloseBound) {
      modal.dataset.importCloseBound = '1';
      modal.addEventListener('close', () => {
        importPayload = null;
        importSaveInProgress = false;
        if (typeof document !== 'undefined' && document.body) {
          document.body.classList.remove('import-results-active');
        }
      });
    }
  });
}
