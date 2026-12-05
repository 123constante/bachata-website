# Search C1 inventory (typing rows, flag searchExplore, phone)

Admin app and public page: n/a for this screen. Today = `body` in `SearchOverlay.tsx`; Mockup = `docs/design/search-c-mockup.html.md` state 1.

| # | Item | Today (SearchOverlay.tsx) | Mockup | Gap / C1 |
|---|------|------|--------|-----|
| 1 | Search-all row (Enter submits) | `body` first option, `submitSearch` | dark first row | restyle dark |
| 2 | Group headings Events/Venues/People/Organisers/Vendors/Places | `GROUPS`, `grouped` | `.eh` 16px bold + (n) | no count today; add |
| 3 | Row thumb (photo / icon, circle for people+organisers) | `KIND_ICON`, `CIRCLE_KINDS` | 44px | 36px today; 44px, letter fallback for people |
| 4 | NationalityFlag on people | `r.nationalityCode` | n/a | keep |
| 5 | Title with highlight | `highlight(r.title, term)` | gold match | gold via `[&_mark]` selector |
| 6 | Subtitle | `r.subtitle` truncate | 12px muted | restyle |
| 7 | Kind label (not for people) | `KIND_LABEL` | muted uppercase | restyle |
| 8 | Empty state | `Nothing found` / `No matches` | `.empty` | new dark copy |
| 9 | Loading | spinner in box, rows only when loaded | no skeleton | keep |
| 10 | Keyboard ArrowUp/Down/Enter, `activeIndex` | `onKeyDown` | n/a | unchanged |
| 11 | Listbox/option roles, `search-overlay-listbox` | `body` | n/a | keep |
| 12 | Keyboard stays open on pointer-down | Recent list only | n/a | add to wrapper |

Coverage: 12 of 12 items covered by the new block; 1-11 asserted in tests (12 is not testable in jsdom).
