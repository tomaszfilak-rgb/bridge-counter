# AGENTS-light.md — Bridge Counter (Lightweight Guide)

## Key Requirements
- Static, mobile-first PWA hosted on GitHub Pages (root branch, `main`).
- No backend, user accounts, or real-time cloud sync.
- Must work offline.
- Preserve existing QR, import, and match data functionality.
- For building new pages, refer to `@docs/ui-design-system.md` — all visual styling comes from `css/style.css` using design tokens; reuse shared classes (`card`, `btn`, `btn-primary`, `btn-ghost`, `input`); do not add page-specific style blocks or inline styles.

## User Journeys & Flows
**Home Screen** (`index.html`):
- "Continue" — resume existing match/Milton session if `state.matchId` and `state.createdAt` exist.
- "New Duplicate Match" → `new-match.html` (configure teams, boards, VP scale; then QR for Table 2).
- "New Milton Session" → `milton.html` (configure players, enter PC and results).

**Duplicate Flow**:
1. Create match → configure teams/boards/VP scale → generate QR for Table 2 (optional).
2. Enter results at each table independently via `deals-entry.html`.
3. Open "Match Data" (`match-details.html`) to share/import results via QR, review IMP/VP comparison, edit names.
4. Final combined IMP/VP score displayed when both tables have results.

**Milton Flow**:
1. Create session → configure players → enter PC (0–40) and board results via `milton.html`.
2. Review session totals (expected vs actual, converted to IMP).

**QR/Import**:
- Payload is plain JSON: `buildJoinPayload()` = `{ kind: 'join', match: { id, teamA, teamB, boardsCount, vpScale } }`; `renderMatchQr('results')` = `{ kind: 'results', matchId, tableId, results: [{ board, contract }, ...] }`.
- Import preview required; never silently overwrite local results; detect conflicts deterministically.

## Technical Architecture
- **Multi-page, no router**: separate HTML files, navigation via `window.location.href`, shared state in `localStorage` (`bridge-counter-v2`).
- **Scoring**: pure functions in `scoring.js` (UMD — global in browser, `require()` in Node). No DOM dependencies. Tested in `tests/scoring.test.js`.
- **State** (`js/app.js`): `defaultState()`, `loadState()`, `saveState()`, `mergeDeep()`, `normalizePlayers()`. Auto-save after every change.
- **i18n**: `js/i18n.js` — PL/EN dictionaries, `t(key, vars)` in JS, `data-i18n*` attributes in HTML. Language stored in `state.ui.lang`.
- **UI Styling**: all styles from `css/style.css` (design tokens in `:root`); reuse shared classes (`card`, `btn`, `btn-primary`, `btn-ghost`, `input`). No page-specific style blocks or inline styles.
- **PWA/Offline**: `manifest.json` + `icon.svg` for install; `service-worker.js` caches all pages/JS/CSS/manifest/icon. Network-first with fallback to `./index.html`. Bump `CACHE` constant (`bridge-counter-v2-r10`) when assets change.
- **QR**: vendored `qrcode.min.js` and `jsqr.js` loaded via `<script>`. Camera requires HTTPS/localhost.

## Architecture
- Consult `docs/target-architecture.md` when making architectural changes or refactoring.
- Treat `docs/architecture.md` as the source of truth for the current implementation.
- Update `docs/architecture.md` in the same PR when architecture, module responsibilities, or dependencies change.
- Follow the target architecture incrementally. Do not introduce unnecessary abstractions or restructure unrelated code.

## Testing Approach
Run tests relevant to the changed area. Expand test coverage for changes with broader or unclear impact; in particular, run the full Node test suite for changes affecting shared scoring, state, payloads, or migrations: `npm run test:node:all`.

Refer to `docs/testing-strategy.md` for the detailed testing strategy and mapping of changed areas to test scripts. Do not run tests for documentation-only changes unless executable code is also affected.

## Key Instructions for Agents
1. Do exactly what the user asks; keep changes small and focused.
2. Inspect and read only files relevant to the task; do not explore the entire repo unnecessarily.
3. Do not introduce frameworks, dependencies, libraries, backends, or build tools without user approval.
4. Do not redesign or refactor unrelated functionality; do not update documentation for minor UI changes.
5. Only the `orchestrator` agent may delegate tasks to `@coder`; subagents must never spawn subagents.
6. Validate JavaScript syntax after changes: `node --check <changed-file.js>`.
7. Run only relevant tests; clearly state which were performed and which were skipped and why.
8. All user-facing labels/texts must go through `js/i18n.js`: use `data-i18n*` attributes in HTML and `t(key, vars)` in JS, adding both PL and EN entries.
9. Styling comes from `css/style.css` only; reuse shared classes — no page-specific style blocks or inline styles.
10. Never describe planned functionality as already implemented.
11. After completing a task, briefly report: what changed, which files were modified, which tests were performed, what was not tested.
12. Never decide on your own to do workarounds (e.g. find ways to write to protected files in planning mode, build your own HTML parsers, build workarounds to analyse images if the model has no image recognition capability, etc.). In such events, always ask the user first before attempting any such workarounds.