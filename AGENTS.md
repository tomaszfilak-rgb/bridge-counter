# AGENTS.md — Bridge Counter

Instructions for coding agents working on the Bridge Counter project.

## General Rules

1. Do exactly what the user asks.
2. For small tasks, implement directly without lengthy analysis or planning.
3. Read only the files and code sections needed for the task.
4. Do not search the entire repository unless necessary.
5. Do not refactor unrelated code.
6. Do not update documentation for minor UI changes.
7. Do not use subagents unless explicitly requested by the user.
8. Do not add frameworks, libraries, backends, or build tools without user approval.

## Project Constraints

- Bridge Counter is a static, mobile-first PWA hosted on GitHub Pages.
- No backend, user accounts, or real-time cloud synchronization.
- The application must continue to work offline.
- Preserve existing Duplicate and Milton scoring rules (`scoring.js`).
- Preserve compatibility with saved matches:
  - localStorage key: `bridge-counter-v2` (v1 and its migration were decommissioned)
  - existing state migration through `mergeDeep()` and `defaultState()`.
- Changes to the saved data structure require a compatible migration.
- Preserve existing QR, import, and match data functionality unless explicitly asked to change them.

## Documentation

- `SPEC.md` describes product requirements and important decisions.
- `docs/architecture.md` describes the current implementation.
- `BACKLOG.md` lists planned and unfinished work.
- Do not read all documentation for a small UI task.
- Update documentation only when requirements, user-facing instructions, or architecture actually change.
- Never describe planned functionality as already implemented.

## Tests

Run only relevant checks:

- HTML/CSS-only changes: no JavaScript tests required.
- JavaScript changes: `node --check <changed-file.js>` (e.g. `node --check js/app.js`).
- Scoring or match-state changes: `node tests/scoring.test.js`.
- For visible UI changes, perform a browser smoke test when possible.
- If a browser test was not performed, state that clearly.
- Do not run unrelated tests just to demonstrate activity.

## Final Report

After completing the task, briefly report:

- What changed.
- Which files were modified.
- Which tests were performed.
- What was not tested.

Keep the report concise.