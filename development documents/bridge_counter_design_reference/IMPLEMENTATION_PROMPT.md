# Task: Match the active Duplicate screen to the supplied reference image

The file `reference-mockup.png` is the visual source of truth. Reproduce its appearance as closely as possible in the existing Bridge Counter app. Do not treat it as loose inspiration.

## Mandatory workflow
1. Inspect only the files and code sections needed for the active Duplicate screen and its styles.
2. Identify the existing HTML elements, CSS selectors, and event handlers that render this screen.
3. Preserve existing DOM IDs and event wiring wherever possible.
4. Implement the visual changes in the existing project; do not rebuild the app or introduce a framework.
5. Use the SVGs in `icons/` for matching controls, or carefully adapt them. Do not substitute emoji or platform-dependent glyphs.
6. Compare the rendered screen against `reference-mockup.png` at mobile widths (390px and 360px). Adjust spacing, sizing, alignment, colors, radii, shadows, and icon scale until it is as close as practical.

## Target composition
- A compact, deep forest-green rounded top bar with the card mark, match title/subtitle, Home icon, and “Dane meczu” action.
- A cream rounded “Aktywny mecz” card. Left: trophy in a green circle, title and subtitle. Right: two light-green badges, “Po partii” with value (e.g. “NS”) and “Dealer” with value (e.g. “N”).
- Keep “Po partii” and “Dealer” in this Active Match row. Do not put these indicators in the board-navigation row or repeat them in the entry form.
- A separate board navigation card with previous arrow, board number, and next arrow. Preserve the existing board navigation behavior.
- A large ivory “Wpis wyniku” card with the cards icon, heading/subtitle, divider, contract level controls, result selector, score summary panel, and prominent green “Zapisz i następne” button.
- Warm cream page background, soft card shadows, consistent rounded corners, and subtle card-suit decoration near the bottom if it can be added without interfering with content.

## Visual tokens
Use these as starting values; the screenshot takes precedence:
- Forest green `#075B3C`
- Deep green `#06452F`
- Light green `#E7F0D8`
- Warm cream `#F8F5E9`
- Card ivory `#FFFDF6`
- Main text `#202522`
- Secondary text `#62645F`

## Exactness requirements
- Match the screenshot's hierarchy and relative proportions, not just its colors.
- Use consistent SVG icon stroke weight and optical size.
- Match the compact header, card spacing, padding, corner radii, and button heights.
- Keep labels in Polish exactly as shown in the screenshot.
- Avoid unexpected wrapping, horizontal scrolling, clipping, or overlapping at 360px and 390px.
- The Home and “Dane meczu” controls must remain functional.

## Strict scope
- This is a visual redesign of the active Duplicate screen only.
- Do not change scoring formulas, match state, storage format, QR/import/export, or Milton behavior.
- Do not remove controls or change their semantics.
- Do not rename existing IDs or event handlers.
- Do not add dependencies, build tools, or frameworks.
- Do not update documentation unless explicitly requested.

## Verification and report
- Run `node --check app.js` only if JavaScript was modified.
- Perform a browser screenshot comparison if browser testing is available.
- Test the Home, “Dane meczu”, previous/next board, and save actions.
- If browser testing is unavailable, state that clearly. Do not claim pixel-perfect matching or successful interaction tests without actually testing them.
- Report changed files and any unverified behavior concisely.
