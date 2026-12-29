# SPEC.md — Bridge Counter

## 1. Project Goal

Bridge Counter is a simple, free, mobile-first PWA for keeping bridge scores, primarily for casual home games.

- Hosted on GitHub Pages over HTTPS.
- Works offline.
- Stores data locally.
- No backend, user accounts, or real-time cloud synchronization.
- The user interface is in Polish.

## 2. Game Modes

### 2.1 Duplicate

- Two tables, eight players, four pairs.
- Both tables play the same boards.
- Table 1: NS = Team A, EW = Team B.
- Table 2: NS = Team B, EW = Team A.
- Each table independently enters its results and player names.
- Results are compared using IMP and VP scoring.

### 2.2 Milton

- One table, four players.
- Players enter NS high-card points (PC) and the board result.
- Scoring is based on the expected score from the existing Milton table.
- No second table or result exchange.

## 3. Application Flow

The application is organized around a simple flow from the home screen to board entry and match management.

### 3.1 Home Screen

The home screen provides three main actions:

1. **Continue** — resume an existing match or Milton session.
2. **New Duplicate Match** — start a new Duplicate match.
3. **New Milton Session** — start a new Milton session.

Continue should be available when there is an existing session to resume.

### 3.2 New Duplicate Match

The flow is:

1. Create a new match.
2. Configure match details, teams, players, and table assignment.
3. Generate or scan a QR code to connect the second table, when applicable.
4. Open the board-entry screen.
5. Enter results independently at each table.
6. Open Match Data to exchange results, review the match, manage players, and correct entries.
7. View combined results and final IMP/VP score when both tables' results are available.

QR exchange is optional. A table must be able to start entering results without waiting for the other table.

### 3.3 New Milton Session

The flow is:

1. Create a new Milton session.
2. Configure session and player details.
3. Open the board-entry screen.
4. Enter PC and board results.
5. Review session results and totals.

Milton does not use QR table connection or result exchange.

### 3.4 Navigation and Session Continuity

- The home screen is the starting point for creating or resuming sessions.
- Board entry is the primary working screen.
- Match Data is a separate area for match management and review.
- Returning from Match Data must restore the previous board-entry state, including the selected board.
- Continuing a session must restore its saved data and position.
- Users must not lose entered results when navigating between screens.
- The application must clearly distinguish between local results and results imported from another table.

## 4. Board Entry

A board result consists of:

- PASS or a contract level from 1 to 7.
- Strain: ♣ ♦ ♥ ♠ NT.
- Double: none, X, or XX.
- Declarer: N, E, S, or W.
- Result: =, +n, or -n.

Dealer and vulnerability are determined by the board number (boards 1–16).

Milton also requires NS high-card points (PC, 0–40).

The main activity is entering results quickly. The interface must remain simple and mobile-friendly.

Saving a result should:
- Provide clear confirmation of the entered contract and score.
- Allow the user to correct the entry before final confirmation.
- Show a concise summary after saving.
- Allow quick progression to the next board.
- Avoid accidental duplicate saves.

The final board must be handled without attempting to navigate to a non-existent board.

## 5. Scoring Rules

Scoring is a core product requirement. Existing scoring algorithms, tables, and established results must be preserved unless the user explicitly requests a change.

### 5.1 Contract Scoring

Use standard duplicate bridge scoring, including:

- Contract level and strain.
- Doubles and redoubles.
- Vulnerability.
- Contract bonuses: part-score, game, and slam.
- Overtricks and undertricks.

PASS must be handled according to standard bridge scoring.

Dealer and vulnerability must follow the board number.

### 5.2 Duplicate Scoring

- Calculate each table's NS score using standard bridge scoring.
- Compare the two table results from the perspective of the same team.
- Convert the score difference to IMP using the official WBF IMP scale.
- The result of a single deal is stored as a single final positive value (in IMP units), attributed to the team that achieves the better result in that deal; the other team is recorded as 0.
- Calculate VP from the total IMP and the number of completed boards, using the existing VP method.
- Only boards with valid results from both tables count towards the match comparison.
- A missing result from either table must not be treated as zero.

Table orientation must remain consistent:

- Table 1: NS = Team A, EW = Team B.
- Table 2: NS = Team B, EW = Team A.

### 5.3 Milton Scoring

- Expected NS score is determined by the existing Milton table, PC value, and board vulnerability.
- Actual NS score is calculated using standard bridge contract scoring.
- Score difference:

  `difference = actual NS score - expected NS score`

- Convert the difference to IMP using the existing IMP scale.
- Positive IMP belongs to NS; negative IMP belongs to EW.
- The result of a single deal is stored as a single final positive value (in IMP units), attributed to the side that achieves the better result in that deal; the other side is recorded as 0.
- Preserve the existing Milton table and its calculation rules.

### 5.4 Scoring Invariants

- Use the existing WBF IMP scale.
- Preserve the existing VP calculation method.
- Preserve the existing Milton expected-score table.
- Do not introduce alternative scoring methods without explicit approval.
- Any scoring change must include appropriate tests with known expected results.

## 6. Data and Table Exchange

### 6.1 Local Data

- Store all data locally.
- Data must survive page reloads and application restarts.
- Preserve existing matches and sessions.
- Never delete user data without an explicit user action.

### 6.2 QR Exchange

Duplicate supports:

- Joining the other table using QR.
- Sharing results from the current table using QR or an equivalent code.
- Importing results received from the other table.

Import requirements:

- Show an import preview before applying changes.
- Never silently overwrite local table results.
- Repeated imports must not create duplicate records.
- Detect and resolve conflicting records deterministically.
- Preserve match and table identification.
- Clearly distinguish local results from imported results.

### 6.3 Match Data

The Match Data area is separate from board entry and provides access to:

- Sharing and importing table results.
- Reviewing both tables' results.
- Viewing IMP and VP comparison.
- Editing team and player names.
- Reviewing boards and correcting entered results.
- Reviewing board completion status.

The application must not imply real-time synchronization. Information about the other table is available only after it has been imported.

A board without an imported result from the other table must not be presented as if its result were known.

Milton does not use table-to-table data exchange.

## 7. Technical Constraints

- Preserve the static PWA architecture and offline functionality.
- Preserve GitHub Pages compatibility.
- Preserve the localStorage key `bridge-counter-v2`.
- v1 (`bridge-counter-v1`) and its migration were decommissioned; only `bridge-counter-v2` is read.
- Any saved-data structure change requires a compatible migration through `mergeDeep()` and `defaultState()`.
- Preserve existing QR and import functionality.
- Do not add a backend, accounts, frameworks, or dependencies without user approval.

### 7.1 Current v2 scope note

The v2 implementation is a multi-page static PWA (`index.html`, `new-match.html`, `deals-entry.html`, `match-details.html`, `milton.html`) with pure scoring in `scoring.js`. The requirements in §3.4, §4 (confirmation summary), §6.2 (import preview and conflict resolution), §6.3 (reviewing both tables, correcting entries, IMP/VP comparison in Match Data), and the captain view / text & CSV export from v1 are **not implemented in v2**. See `docs/architecture.md` for the current implementation and `BACKLOG.md` for open work.

## 8. Out of Scope

- Backend, user accounts, and real-time synchronization.
- Tournaments and Howell/Mitchell movements.
- More than two tables in Duplicate.
- Card-by-card entry or hand diagrams.
- Matchpoint scoring.
- Native Android or iOS applications.

## 9. Project Documentation

- `AGENTS.md` — instructions for coding agents.
- `docs/architecture.md` — current architecture and implementation.
- `BACKLOG.md` — planned and unfinished work.

This document describes product requirements. It does not imply that every listed feature is already implemented.