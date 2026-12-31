# Bridge Rules Documentation

*Compiled from SPEC.md and the actual scoring.js implementation. All card-game specific rules preserved for reference.*

## 1. Board Metadata (Dealer & Vulnerability)

Determined by board number (1–16):

| Board | Vulnerability | Dealer |
|------|--------------|--------|
| 1 | none | N |
| 2 | NS | E |
| 3 | EW | S |
| 4 | both | W |
| 5 | NS | N |
| 6 | EW | E |
| 7 | both | S |
| 8 | none | W |
| 9 | NS | N |
| 10 | EW | E |
| 11 | both | S |
| 12 | none | W |
| 13 | NS | N |
| 14 | EW | E |
| 15 | both | S |
| 16 | none | W |

Cycle repeats: board 17 = board 1, etc.

Vulnerability check: `isVulnerable(vulnerability, declarer)`:
- `both` → always vulnerable
- `NS` → vulnerable if declarer is N or S
- `EW` → vulnerable if declarer is E or W
- `none` → never vulnerable

---

## 2. Contract Scoring Rules (Standard Duplicate Bridge)

**Input:** `{ level, suit, doubled, declarer, vulnerable, tricksMade }`

**Output:** NS-signed score (positive = NS gains, negative = EW gains)

**Scoring logic:**

- **Contract level 1–7**, suit: ♣ ♦ ♥ ♠ NT
- **Target tricks** = 6 + level
- **Trick points per trick** (depending on suit):
  - ♣, ♦: 20 per trick
  - ♥, ♠: 30 per trick
  - NT: first trick = 40 (30+10), subsequent = 30

- **Doubling**:
  - None (` `): base score
  - X (double): ×2 multiplier
  - XX (redouble): ×4 multiplier

- **Game bonus** (if trickScore ≥ 100):
  - Vulnerable: 500
  - Not vulnerable: 300
  - Part-score (< 100): 50

- **Slam bonus**:
  - Level 6: vulnerable 750, not vulnerable 500
  - Level 7: vulnerable 1500, not vulnerable 1000

- **Insult** (for doubles):
  - X: 50
  - XX: 100

- **Overtricks** (per overtrick trick):
  - No double: 20 (♣, ♦) or 30 (♥, ♠, NT)
  - X double: vul 200, not vul 100
  - XX double: vul 400, not vul 200

- **Undertricks** (per undertrick):
  - No double: vul 100, not vul 50
  - X double: vul -(200 + (under-1)×300), not vul sequence-based
  - XX double: vul -(400 + (under-1)×600), not vul sequence-based

- **PASS**: score = 0

- **Return value**: `declSide === 'NS' ? score : -score` (so positive = NS wins)

---

## 3. IMP Scale (WBF Law 78B)

**IMP table** (exclusive upper diff limits → IMP):

| Diff limit | IMP |
|-----------|-----|
| 20 | 0 |
| 50 | 1 |
| 90 | 2 |
| 130 | 3 |
| 170 | 4 |
| 220 | 5 |
| 270 | 6 |
| 320 | 7 |
| 370 | 8 |
| 430 | 9 |
| 500 | 10 |
| 600 | 11 |
| 750 | 12 |
| 900 | 13 |
| 1100 | 14 |
| 1300 | 15 |
| 1500 | 16 |
| 1750 | 17 |
| 2000 | 18 |
| 2250 | 19 |
| 2500 | 20 |
| 3000 | 21 |
| 3500 | 22 |
| 4000 | 23 |
| Infinity | 24 |

**`impFromDiff(diff)`**: Converts IMP difference to IMP units:
- Sign determined by diff sign (positive = NS better, negative = EW better)
- Uses exclusive upper bound lookup in IMP_TABLE
- Maximum 24 IMP for very large differences
- Symmetric: `impFromDiff(-d) = -impFromDiff(d)`
- `impFromDiff(0) = 0`, `impFromDiff(100000) = 24`

---

## 4. VP (Victory Points) Calculation

**VP scale** (WBF continuous, discrete 20-VP scale by board count):

**`vpFromImpDiff(impDiff, boards, scaleMax)`**:
- `boards` = number of completed boards
- `scaleMax` = maximum VP scale (typically 20 or 30)
- Uses `VP_TABLE_20` indexed by number of boards
- For N boards, picks the nearest defined table ≤ N
- Returns VP for team A; VP_B = scaleMax - VP_A

**VP_TABLE_20** (20-VP scale, keyed by board count):

| Boards | VP Table (impDiff → VP) |
|--------|------------------------|
| 1 | [[1,10,10],[2,11,9],[3,12,8],[4,13,7],[5,14,6],[6,15,5],[7,16,4],[8,17,3],[9,18,2],[10,19,1],[999,20,0]] |
| 2 | [[1,10,10],[2,11,9],[3,12,8],[4,13,7],[5,14,6],[7,15,5],[9,16,4],[11,17,3],[13,18,2],[15,19,1],[999,20,0]] |
| 3 | [[1,10,10],[2,11,9],[4,12,8],[6,13,7],[8,14,6],[10,15,5],[12,16,4],[14,17,3],[16,18,2],[18,19,1],[999,20,0]] |
| 4 | [[1,10,10],[3,11,9],[5,12,8],[7,13,7],[9,14,6],[11,15,5],[13,16,4],[15,17,3],[18,18,2],[21,19,1],[999,20,0]] |
| 5 | [[2,10,10],[4,11,9],[6,12,8],[8,13,7],[10,14,6],[12,15,5],[15,16,4],[18,17,3],[21,18,2],[24,19,1],[999,20,0]] |
| 6 | [[2,10,10],[4,11,9],[7,12,8],[10,13,7],[13,14,6],[16,15,5],[19,16,4],[22,17,3],[25,18,2],[28,19,1],[999,20,0]] |
| 7 | [[2,10,10],[5,11,9],[8,12,8],[11,13,7],[14,14,6],[17,15,5],[20,16,4],[23,17,3],[26,18,2],[30,19,1],[999,20,0]] |
| 8 | [[2,10,10],[5,11,9],[8,12,8],[11,13,7],[14,14,6],[18,15,5],[22,16,4],[26,17,3],[30,18,2],[34,19,1],[999,20,0]] |
| 9 | [[2,10,10],[5,11,9],[9,12,8],[13,13,7],[16,14,6],[20,15,5],[24,16,4],[28,17,3],[32,18,2],[36,19,1],[999,20,0]] |
| 10 | [[2,10,10],[6,11,9],[10,12,8],[14,13,7],[18,14,6],[22,15,5],[26,16,4],[31,17,3],[36,18,2],[41,19,1],[999,20,0]] |
| 12 | [[3,10,10],[7,11,9],[11,12,8],[15,13,7],[19,14,6],[24,15,5],[29,16,4],[34,17,3],[39,18,2],[45,19,1],[999,20,0]] |
| 14 | [[3,10,10],[8,11,9],[12,12,8],[17,13,7],[22,14,6],[27,15,5],[32,16,4],[38,17,3],[44,18,2],[50,19,1],[999,20,0]] |
| 16 | [[3,10,10],[8,11,9],[13,12,8],[18,13,7],[24,14,6],[30,15,5],[36,16,4],[42,17,3],[48,18,2],[55,19,1],[999,20,0]] |

**Key VP test cases**:
- `vpFromImpDiff(0, 8, 20)` = 10 (remis = half scale)
- `vpFromImpDiff(10, 8, 20)` = 13 (skala 20: 13:7)
- `vpFromImpDiff(10, 8, 30)` = 19.5 (skala 30: 19.5:10.5)
- `vpFromImpDiff(100, 8, 20)` = 20 (maximum)
- `vpFromImpDiff(-100, 8, 20)` = 0 (minimum)

---

## 5. Milton Scoring

**Milton table** (keyed by NS high-card points PC, 20–40):

| PC | pre (not vulnerable) | post (vulnerable) |
|-----|-------------------|-------------------|
| 20 | 0 | 0 |
| 21 | 50 | 50 |
| 22 | 70 | 70 |
| 23 | 110 | 110 |
| 24 | 200 | 290 |
| 25 | 300 | 440 |
| 26 | 350 | 520 |
| 27 | 400 | 600 |
| 28 | 430 | 630 |
| 29 | 460 | 660 |
| 30 | 490 | 690 |
| 31 | 600 | 800 |
| 32 | 700 | 1050 |
| 33 | 900 | 1350 |
| 34 | 1000 | 1500 |
| 35 | 1100 | 1650 |
| 36 | 1200 | 1800 |
| 37 | 1400 | 2100 |
| 38 | 1400 | 2100 |
| 39 | 1400 | 2100 |
| 40 | 1400 | 2100 |

**`miltonExpected(nsHcp, nsVulnerable)`**:
- PC = clamp(nsHcp, 0, 40)
- If PC < 20: returns `-miltonExpected(40 - PC, nsVulnerable)` — mirror rule: total HCP = 40, so EW PC = 40 − NS PC, and the expected NS score equals the negative of EW's expected score (e.g. PC 19 → −50, PC 10 → −490/−690, PC 0 → −1400/−2100)
- Looks up row by exact PC match (PC 20–40)
- If PC not found (e.g., > 40): returns `nsVulnerable ? 1950 : 1300`
- Returns `row.post` if vulnerable, `row.pre` if not vulnerable

**Milton score difference**: `difference = actual NS score - expected NS score`
- Convert difference to IMP using existing IMP scale
- Positive IMP → NS; negative IMP → EW
- Result stored as single positive IMP value attributed to better-performing side

---

## 6. Duplicate Scoring Flow

1. **Calculate each table's NS score** using standard bridge contract scoring
2. **Compare two table results** from perspective of same team
3. **Convert score difference to IMP** using WBF IMP scale
4. **Single deal result**: stored as positive IMP value attributed to better-performing team; other team recorded as 0
5. **Calculate VP** from total IMP and number of completed boards (using VP_TABLE_20)
6. **Only boards with valid results from both tables** count toward match comparison
7. **Missing result from either table must NOT be treated as zero**

**Table orientation**:
- Table 1: NS = Team A, EW = Team B
- Table 2: NS = Team B, EW = Team A (orientations reversed)

---

## 7. Milton Scoring Flow

1. **Expected NS score** from Milton table, PC value (0–40), and board vulnerability
2. **Actual NS score** calculated using standard bridge contract scoring
3. **Difference**: `actual - expected`
4. **Convert difference to IMP** using existing IMP scale
5. **Positive IMP → NS**, **negative IMP → EW**
6. **Single deal result**: stored as positive IMP value attributed to better-performing side; other side recorded as 0

---

## 8. Data & Exchange Rules

**Local data**:
- Store all data locally in localStorage key `bridge-counter-v2`
- Data must survive page reloads and application restarts
- Preserve existing matches and sessions
- Never delete user data without explicit user action

**QR Exchange (Duplicate only)**:
- Joining other table using QR
- Sharing results from current table using QR or equivalent code
- Importing results received from other table

**Import requirements**:
- Show import preview before applying changes
- Never silently overwrite local table results
- Repeated imports must not create duplicate records
- Detect and resolve conflicting records deterministically
- Preserve match and table identification
- Clearly distinguish local results from imported results

**Match Data area** (separate from board entry):
- Sharing and importing table results
- Reviewing both tables' results
- Viewing IMP and VP comparison
- Editing team and player names
- Reviewing boards and correcting entered results
- Reviewing board completion status

**Critical**: 
- Must not imply real-time synchronization
- Information about other table available only after import
- A board without imported result from other table must NOT be presented as if its result were known
- Milton does not use table-to-table data exchange

---

## 9. Board Entry Rules

A board result consists of:
- **PASS** or contract level 1–7
- **Suit**: ♣ ♦ ♥ ♠ NT
- **Double**: none, X, or XX
- **Declarer**: N, E, S, or W
- **Result**: =, +n, or -n

- Dealer and vulnerability determined by board number (boards 1–16)
- Milton also requires NS high-card points (PC, 0–40)

---

## 10. Scoring Invariants (must preserve)

- Use existing **WBF IMP scale**
- Preserve existing **VP calculation method**
- Preserve existing **Milton expected-score table**
- Do not introduce alternative scoring methods without explicit approval
- Any scoring change must include appropriate tests with known expected results

---
## 11. Share Text Formatting Rules

**Purpose:** Rules for generating shareable match text (triple-backtick monospace format).

### 11.1 Triple Backticks
- Shared text is always wrapped in ``` ``` (triple backticks) for monospace/code block formatting
- Ensures consistent display in WhatsApp and other sharing platforms

### 11.2 Contract Format
- **Structure:** `[level][strain] [declarer] [result] [(score)]`
- **Strain symbols:** `C→♣, D→♦, H→♥, S→♠, NT→NT` (single symbols, not full names like "DIAMONDS", "SPADES")
- **Double/redouble:** Lowercase `x` or `xx` immediately after strain symbol
  - Example: `1♠x` (single double), `1♠xx` (redouble)
  - No space between strain and double/redouble marker
- **Declarer:** `N`, `E`, `S`, or `W` placed after contract and double
  - Example: `3NT N`, `1♠x S`, `1♠xx E`
- **Result signs:**
  - `=` = contract made exactly (no over/under tricks)
  - `-n` = n undertricks (e.g., `-1`, `-2`)
  - `+n` = n overtricks (e.g., `+1`, `+2`; sign added if not present)
- **Score in brackets:** `(450)` or `(-50)` — visually separates from trick result
  - Positive scores: `(450)`
  - Negative scores: `(-50)`
  - Always in parentheses, never bare negative numbers

### 11.3 Example Per Board
```
1. 3NT N = (450) | 2NT E -1 (-50) A: 10 B: 0
2. 1♠x = (450) | 1♠xx +1 (100)  
3. PAS | 1♥ N 2 (—)  
4. 4♥ N = (500) | 3♥ E -1 (-50) A: 10 B: 0
```

### 11.4 Full Shared Text Layout
```
```
ePierniczek — Drużyna A vs Drużyna B
Data: środa, 30.12
Gra: Duplicate · 8 rozdania

Zawodnicy:
Stół 1 (Drużyna A NS / Drużyna B EW): N: Anna S: Piotr E: Krzysztof W: Kasia
Stół 2 (Drużyna A EW / Drużyna B NS): N: Bartosz S: Monika E: Adrian W: Zosia

Rozdania:
1. 3NT N = (450) | 2NT E -1 (-50) A: 10 B: 0
2. 1♠x = (450) | 1♠xx +1 (100)  
3. PAS | 1♥ N 2 (—)  
4. 4♥ N = (500) | 3♥ E -1 (-50) A: 10 B: 0
5. 1♦ S 2 (—) | 1♦ W = (350)  
6. 2♣ N = (400) | 2♣ E 1 (—)  
7. 3NT N 4 (—) | 2NT E -2 (-100)  
8. 4♠ N = (500) | 4♠ E 1 (—)  

Podsumowanie: 2/8 rozdań ukończonych; 20 IMP dla Drużyna A; VP: 10.0 / 10
```
```

### 11.5 Key Formatting Rules Summary
- **Triple backticks** ``` ``` for monospace
- **Strain symbols**: ♣ ♦ ♥ ♠ NT (not full names)
- **Double/redouble**: lowercase `x`/`xx` after strain, no space
- **Result**: `=`, `-n`, `+n` (sign only for numeric over/under, not for `=`)
- **Score**: always in brackets `(450)` or `(-50)`
- **IMP columns**: `A: X B: Y` at end of each board row
- **Summary**: total IMP difference + VP scores

### 11.6 Design Rationale
- Lowercase `x`/`xx` for doubles chosen for visual distinctness from Roman numerals
- Symbol strain suits (♣ ♦ ♥ ♠) save horizontal space vs. full names
- Brackets around score `(450)` prevent confusion with overtrick `+` sign
- Explicit seating labels `(NS/EW)` prevent ambiguity about who sits where
- All text in Polish (`ePierniczek`, `Drużyna`, `rozdania`) with English via i18n

---