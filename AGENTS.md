# AGENTS.md — Bridge Counter

Instructions for coding agents working on the Bridge Counter project.

## General Rules

These rules apply to every session regardless of the selected model or laptop.

1. Do exactly what the user asks; keep changes small and focused.
2. For small tasks, implement directly without lengthy analysis or planning.
3. Inspect and read only the files and code sections relevant to the requested task.
4. Do not explore or search the entire repository unnecessarily.
5. Do not introduce frameworks, dependencies, libraries, backends, or build tools without user approval.
6. Do not redesign or refactor unrelated functionality; do not update documentation for minor UI changes.
7. Do not use subagents unless explicitly requested by the user.
8. Validate JavaScript syntax after JavaScript changes (`node --check <changed-file.js>`).
9. Run only relevant tests and checks.
10. Clearly distinguish checks actually performed from checks not performed.

## Local Environment and Work Modes

- **Before planning or executing tests**, read `.opencode/local-environment.md` if it exists.
- This file is machine-specific, local-only, and intentionally excluded from Git (via `.gitignore`). Never commit it and never copy its machine-specific values into shared project rules or application code.
- **If `.opencode/local-environment.md` does not exist**, apply these conservative defaults:
  - No browser testing.
  - No headless browser.
  - Do not attempt to install browsers or dependencies.
  - Use static checks and existing automated tests only.
- **When browser testing is unavailable** (not enabled in the local environment file, or file missing):
  - Never attempt to launch Chrome, Chromium, Playwright, Puppeteer, or another headless browser.
  - Do not search the machine for alternative browsers.
  - Do not install browser packages.
  - Do not repeatedly retry failed browser commands.
  - Skip browser testing and state clearly in the final report that it was unavailable.
- **When browser testing is explicitly available** in `.opencode/local-environment.md` (Chrome available and browser-based testing enabled), it may be used when relevant to the task, within the capabilities declared there (headed vs. headless).

### Work Modes

The work mode (`conservative` or `full`) is an explicit local setting in `.opencode/local-environment.md`. Do **not** attempt to automatically identify or infer the model to choose a mode. If the file or setting is missing, default to `conservative`.

- **`conservative`** (for weaker or less reliable models, or unset):
  - Prefer small, isolated changes.
  - Avoid broad refactoring and unnecessary architectural decisions.
  - Read only the relevant code.
  - Do not create additional abstractions unless essential; prefer existing project patterns.
  - Run only essential validation.
  - If the task is too broad, split it into smaller independently verifiable tasks.
- **`full`** (when explicitly selected for a stronger coding model):
  - More extensive reasoning and investigation are allowed when necessary.
  - Multi-step changes are allowed when justified.
  - Still avoid unrelated repository exploration and unnecessary refactoring.
  - All changes must be validated.

## Project Constraints

- Bridge Counter is a static, mobile-first PWA hosted on GitHub Pages.
- No backend, user accounts, or real-time cloud synchronization.
- The application must continue to work offline.
- Preserve existing data compatibility, plus the existing Duplicate and Milton scoring rules (`scoring.js`).
- Preserve compatibility with saved matches:
  - localStorage key: `bridge-counter-v2`
  - existing state migration through `mergeDeep()` and `defaultState()`.
- Changes to the saved data structure require a compatible migration.
- Preserve existing QR, import, and match data functionality unless explicitly asked to change them.

## UI Design System

The full UI design system is documented in `docs/ui-design-system.md`. In short: all visual styling comes from `css/style.css` (the single source of truth), using the design tokens defined there. New or modified screens and components must reuse the shared classes and tokens; do not add page-specific style blocks or inline styles.

All user-facing labels and texts (including `aria-label`, placeholders, and messages) must go through `js/i18n.js`: use `data-i18n*` attributes in HTML and `t(key, vars)` in JS, adding both PL and EN entries instead of hardcoded strings.

## Documentation

- `SPEC.md` describes product requirements and important decisions.
- `docs/architecture.md` describes the current implementation.
- `BACKLOG.md` lists planned and unfinished work.
- `docs/ui-design-system.md` defines the UI design system (design tokens and styling rules for all screens and components).
- Do not read all documentation for a small UI task.
- Update documentation only when requirements, user-facing instructions, or architecture actually change.
- Never describe planned functionality as already implemented.

## Tests

Run only relevant checks:

- HTML/CSS-only changes: no JavaScript tests required.
- JavaScript changes: `node --check <changed-file.js>` (e.g. `node --check js/app.js`).
- Scoring or match-state changes: `node tests/scoring.test.js`.
- For visible UI changes, perform a browser smoke test only if browser testing is explicitly available in `.opencode/local-environment.md`; otherwise skip it per the rules above.
- Clearly state which checks (including browser tests) were performed and which were not, and why.
- Do not run unrelated tests just to demonstrate activity.

## Final Report

After completing the task, briefly report:

- What changed.
- Which files were modified.
- Which tests were performed.
- What was not tested.

Keep the report concise.