# Testing strategy

**Constraints:** No browser/headless/install/search/retry unless `.opencode/local-environment.md` explicitly allows it (missing = static+Node only). Run only relevant checks; report exact commands and skipped checks/why. Preserve scoring, `bridge-counter-v2`, `mergeDeep()/defaultState()`, QR/import (`join`,`results`).

**Checks:** (1) `node --check <changed>.js` for each changed JS. (2) Node tests: `node tests/<name>.test.js` or all `for f in tests/*.test.js; do node "$f"; done`. (3) Browser/PWA smoke only when explicitly enabled.
**Existing tests:** `scoring.test.js`, `deals-entry-stepper.test.js`, `match-results-renderer.test.js`, `milton-registration.test.js`.

| Change | Run |
|---|---|
| Docs-only | Nothing |
| HTML/CSS-only | No JS tests; optional mobile smoke if browser enabled |
| `scoring.js` | check + `scoring.test.js` (+ all if shared impact) |
| `js/app.js` / state/storage/migration | check + all 4; add/extend Node test for migration/normalization |
| `js/deals-entry.js` | check + `deals-entry-stepper.test.js` (+ all if shared) |
| `js/match-details.js` / import/QR merge | check + `match-results-renderer.test.js` (+ all); keep `(matchId,boardNo,tableId)` merge compatible |
| `js/milton.js` | check + `milton-registration.test.js` (+ `scoring.test.js` if scoring-related) |
| `js/home.js` / `js/new-match.js` | check changed file(s); all 4 if shared state/payload touched |
| `service-worker.js` / manifest/PWA | check SW; verify cache assets; bump `CACHE` on asset changes; offline smoke only if enabled |
| Camera/file/real DOM | Node-test parsing/logic only; real browser smoke only if enabled |
**Rule:** smallest relevant set; if unsure or touching shared scoring/state/payload/migration, run all 4. Browser E2E (np. symulacja 2 urządzeń) jest możliwe lokalnie przez Playwright, gdy `.opencode/local-environment.md` to pozwala; bez tego pliku zawsze obowiązuje reguła Node-only.