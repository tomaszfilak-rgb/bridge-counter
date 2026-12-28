# UI Design System

All visual styling lives in `css/style.css`. That file is the single source of truth for every screen and component. Design tokens are CSS custom properties defined in that file.

## Design tokens

Defined in `css/style.css` under `:root`:

| Token | Value | Used for |
| --- | --- | --- |
| `--color-forest` | `#075B3C` | Primary actions, active team, links |
| `--color-deep` | `#06452F` | Gradient end, card/section headings |
| `--color-light` | `#E7F0D8` | Soft green backgrounds, ghost button background |
| `--color-cream` | `#F8F5E9` | Page background |
| `--color-card` | `#FFFDF6` | Card backgrounds |
| `--color-ink` | `#202522` | Main text |
| `--color-muted` | `#62645F` | Secondary text, meta labels |
| `--color-line` | `#D8DDD3` | Borders and dividers |
| `--shadow-card` | `0 4px 12px rgba(6, 69, 47, 0.08)` | Card shadow |
| `--font-sans` | system stack | Typography |

Legacy aliases (kept for compatibility with existing rules and inline styles in HTML): `--green`, `--line`, `--muted`, `--page-bg`, `--page-card`, `--page-green`, `--page-deep`, `--page-ink`, `--page-muted`, `--page-soft`, `--page-line`, `--page-shadow`, `--page-radius`, `--page-cream`.

## Shared appearance

- Modern, elegant, warm, clean; mobile-first.
- Rounded cards: radius 12px (the header bar uses 16px).
- Subtle shadows (see `--shadow-card`).
- Typography: system sans stack; headings in deep green; secondary text in muted.
- Spacing scale: gaps 8/12/16; card padding 16px 20px; app padding 20px (compact screens: 12px).

## Rules for new/modified screens and components

1. All visual styling must come from `css/style.css`. Do not add page-specific style blocks or inline styles (`style="..."`) in HTML.
2. Reuse the existing shared classes:
   - Layout: `.app`, `.header`, `.header-main`, `.brand-mark`, `.brand-text`, `.header-actions`, `.icon-btn`, `.icon`
   - Cards: `.match-summary-card`, `.players-card`, `.deals-table-card`, `.bottom-actions-card` (they share one grouped card rule), plus `.card` as the generic card base.
   - Buttons: `.btn`, `.btn-primary`, `.btn-ghost`, `.icon-btn`, `.action-btn`
   - Forms: `.input`, `.field-label`, `.choice`, selects using `.input`
   - Tables: `.deals-table-card table`, `.milton-page .milton-table`, `.milton-page .ref-table`
   - Status/badges: `.vul-badge`, `.vul-none`, `.vul-ns`, `.vul-ew`, `.vul-both`, `.badge-label`, `.match-badge`
   - Misc: `.qr-visual`, `.export-text`, `.modal-actions`
3. Do not hardcode colors, radii, or shadows; use the CSS custom properties listed above.
4. New screens must work in mobile portrait and remain usable on larger screens; use existing responsive patterns (flex-wrap, auto-fit grids, horizontal scroll for tables).
5. Do not change application logic, stored data (localStorage key `bridge-counter-v2`), QR/import/match functionality.
