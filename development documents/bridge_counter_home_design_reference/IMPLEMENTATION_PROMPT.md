# Refactor the Bridge Counter Home screen to match the supplied mockup


## Workflow
1. Inspect only the current Home screen markup, styles and handlers needed for this task.
2. Preserve existing DOM IDs and event handlers wherever possible.
3. Reuse the current app architecture; no frameworks, dependencies or build tools.
4. Use the SVGs in `icons/` (or carefully adapt them). Do not use emoji.

## Target layout, top to bottom

### Header
Deep forest-green rounded header with:
- Playing-card logo on the left.
- Small uppercase label `BRYDŹ`.
- Main title `Bridge Counter`.
- Outlined `Eksport` button on the right.
Do not draw the operating-system status bar or Android navigation bar.

### Welcome card
Large ivory card, centered:
- `WITAMY W BRIDGE COUNTER`
- `Wybierz działanie`
- `Wznowienie istniejącej gry lub rozpoczęcie nowej rozgrywki bez utraty danych.`

### Continue match
When a resumable match exists, show a prominent light-green inset card:
- `Kontynuuj mecz`
- Actual saved match date/time, taken from existing metadata.
- Large forest-green `Kontynuuj` button.
This is the most prominent action. Preserve the existing continuation and state-restoration behavior. Do not invent match data. If no resumable match exists, preserve the current empty state.

### New match options
Two balanced cards side by side where the viewport allows:
- Duplicate: green circular trophy icon; `Nowy mecz Duplicate`; `Rozgrywka dwustołowa (Stół 1 / Stół 2, IMP i VP).`
- Milton: green circular players icon; `Nowa sesja Milton`; `Rozgrywka jednostołowa z tabelą oczekiwanego zapisu.`
On narrow screens, stack or adapt them gracefully without horizontal scrolling or clipped content.

### Join match
A separate wide ivory card at the bottom:
- QR icon on the left.
- `Dołącz do meczu (Duplicate)`
- `Skanuj kod QR lub wklej kod dołączenia dla Stół 2.`
Preserve the existing QR scan and join-code workflow.

## Visual language
Starting tokens:
- Forest green `#075B3C`
- Deep green `#06452F`
- Light green `#E7F0D8`
- Warm cream `#F8F5E9`
- Card ivory `#FFFDF6`
- Main text `#202522`
- Secondary text `#62645F`

Use rounded cards, soft restrained shadows, serif display typography for the brand/welcome headings, clean sans-serif for controls and descriptions, consistent SVG icon stroke/size, and controlled generous spacing. Subtle card-suit decoration near the bottom is optional and must not distract.

## Functional constraints
- Preserve Continue behavior and match restoration.
- Preserve New Duplicate and New Milton setup flows.
- Preserve QR scanning and join-code behavior.
- Do not change scoring, match state, localStorage schema, migrations, QR/import/export logic or Milton behavior.
- Do not remove functionality or rename existing IDs/handlers unless unavoidable.
- Do not refactor unrelated screens or files.
- Do not update documentation for this visual task.

## Verification
Check at 390px and 360px:
- No horizontal scrolling, overlap, clipping or unexpected wrapping.
- Continue remains prominent.
- New Duplicate and Milton cards remain readable and tappable.
- Join card remains usable.

Verify Export, Continue, New Duplicate, New Milton and Join Duplicate still trigger their existing workflows. Run only relevant tests. If browser testing is unavailable, say so; do not claim visual or interaction tests were performed unless they were.

## Final report
Briefly list files changed, visual changes, tests performed and anything not verified.
