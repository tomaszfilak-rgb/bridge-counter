# Future refactor: decouple state transactions from DOM/i18n feedback

**Status:** Proposal — not implemented. Do not describe this work as already available.

**Date:** 2027-01-02

## Summary

`js/app.js` currently combines two responsibilities:

1. Persisting and rolling back application state (`saveState`, `applyStateChange`).
2. Presenting save failures in the UI and choosing localized messages (`reportSaveError`).

That coupling makes the state transaction layer depend on DOM elements, scanner dialog state, and the i18n dictionary. It also limits failure results to a boolean, so screen controllers cannot distinguish failure causes or test persistence behaviour without simulating UI concerns.

The intended direction in `docs/target-architecture.md` is for state/persistence code to return explicit results while screen controllers decide how to present errors.

## Current behaviour

Relevant code is in `js/app.js`:

- `saveState(candidate)` serializes the candidate state, checks the serialized value, writes the main key, and updates the backup key. On serialization/storage failure it calls `reportSaveError(e)` and returns `false`; on success it returns `true`.
- `reportSaveError(e)` classifies the error as quota/security/generic, reads the current language through `getLang()`/`I18N`, formats a translated message, calls `showSaveFeedback(msg)`, and may also write the message into `#scan-status` when the scan dialog exists.
- `applyStateChange(updater)` deep-clones the previous state, applies `updater` to the candidate, calls `saveState(candidate)`, and commits the candidate only when saving succeeds. If cloning, the updater, or persistence fails, it restores the previous in-memory state and returns `false` (the failure path also calls `reportSaveError` through the error handling).

Callers rely on the boolean result to gate UI actions. Current call sites include:

- `js/deals-entry.js` — board/UI updates, save confirmation, navigation discard guard.
- `js/import-results-summary.js` — package save and modal state.
- `js/match-details.js` — player edits and navigation.
- `js/home.js` — join flow and navigation.
- `js/milton.js` — session initialization, deal saves, and navigation.
- `js/i18n.js` — language persistence.
- `js/app.js` — match/Milton session initialization and join handling.

Existing tests such as `tests/save-recovery.test.js`, `tests/import-results-summary.test.js`, and `tests/deals-entry-all-or-nothing.test.js` verify the current rollback and feedback behaviour, but many of them need DOM/i18n mocks or source slicing because persistence and presentation live in the same functions.

## Problem

The state layer has dependencies it should not own:

- DOM access (`showSaveFeedback`, `#scan-status`, scanner dialog state).
- Localized text selection through i18n globals.
- UI knowledge about which feedback elements exist on a page.
- No structured failure reason: `saveState`/`applyStateChange` return only `true`/`false`, and an updater exception looks the same to callers as a storage failure.

This creates several issues:

- Persistence can only be tested with UI setup or source extraction.
- Changing error wording or feedback placement affects state code.
- Callers cannot make explicit choices based on the failure kind.
- The architecture drifts from the target boundary where controllers own rendering and state code returns results.

## Proposed direction

Keep state rollback and persistence semantics unchanged, but make the lower layer return a structured result.

Suggested conceptual result shape:

```js
{ ok: true }

{ ok: false, error: { code: 'quota' | 'security' | 'serialize' | 'invalid-state' | 'storage' | 'updater', cause: error } }
```

Suggested responsibilities:

- **Persistence/state transaction layer**
  - Serialize and validate the candidate.
  - Preserve backup/main-key semantics and atomic save ordering.
  - Roll back to the previous in-memory state on updater or save failure.
  - Return `{ ok: true }` or `{ ok: false, error }`.
  - Do not read or write DOM, call `showSaveFeedback`, inspect `#scan-status`, or call `t()`/`getLang()`.

- **UI/controller layer**
  - Map structured error codes to the existing PL/EN i18n keys.
  - Decide where feedback appears (entry feedback, scanner status, etc.).
  - Preserve each screen's existing failure behaviour: keep dialogs open, do not advance boards, do not navigate, re-enable buttons, and allow retry.

For backward compatibility during migration, a temporary adapter may keep a boolean-returning helper, but it should be removed once call sites are migrated rather than becoming a second permanent API.

## Migration plan

Do this as a separate focused refactor after candidate #2 (`MatchResults` validation ownership and `ensureBoardEntry` reuse) is merged.

1. **Add characterisation coverage first**
   - Inventory every `applyStateChange` call site and the UI action gated by its result.
   - Ensure failure tests cover quota, security, serialization, updater exception, successful save, backup preservation, dialog retention, feedback text, and retry.
   - Keep the existing direct `saveState()` tests meaningful.

2. **Separate persistence result from presentation**
   - Introduce a result-returning save/transaction API in `js/app.js` (or extract a small state module if that makes the boundary clearer).
   - Move error classification into the result-returning layer.
   - Replace `reportSaveError` with a UI-facing presenter (for example `presentSaveError(error)`) that maps error codes to existing i18n messages and updates the appropriate feedback areas.

3. **Migrate all call sites in one focused change or small controlled phases**
   - Update controllers to inspect `result.ok`/`result.error`.
   - Explicitly preserve navigation/dialog/board-advance gating at each call site.
   - Avoid leaving half-migrated screens relying on hidden global feedback.
   - Remove obsolete globals and compatibility code before completing the refactor.

4. **Update tests**
   - Test the transaction/persistence layer directly with no DOM/i18n mocks.
   - Test controllers for presentation and gating of each error category.
   - Update source-slicing harnesses that currently extract `reportSaveError`/`saveState` from `js/app.js`.
   - Run `npm run test:node:all` and the relevant E2E suites.

5. **Update documentation in the same change**
   - Update `docs/architecture.md` to describe the implemented result boundary and controller-owned presentation.
   - Do not update this proposal to say it is implemented until the code and tests are complete.

## Out of scope for this refactor

- Changing storage keys, backup format, state schema, or migration policy.
- Changing scoring, QR/import payloads, or match data rules.
- Splitting unrelated helpers into new modules.
- Changing user-facing error wording or success behaviour.
- Removing `loadState()` recovery messaging in the same change; that is a related but separate coupling that can be evaluated later.

## Acceptance criteria

- Persistence/transaction functions have no DOM or i18n dependencies.
- Save and transaction failures return structured error codes and preserve rollback/backup semantics.
- Every existing controller failure path keeps its current user-visible behaviour, including PL/EN messages.
- Existing tests pass, with new direct tests for structured results and controller presentation.
- `docs/architecture.md` matches the implemented boundary.
