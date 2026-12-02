# Tickets part C inventory (Who bought, Refund, sheet frame)

Switch `organiserLookTickets` (env `VITE_ENABLE_ORGANISER_LOOK_TICKETS`), OFF = all of this exactly as today. Skin: `src/modules/organiser/p3/tickets/look.css`, every rule under `.tix-look` (second class on `.p3-sheet`, set in `StackSheet.tsx`). No markup moves.

| Where | Class / style | Touches | New look sets |
|---|---|---|---|
| StackSheet.tsx (panel) | `p3-sheet`, `p3-sheet-full` | bg, radius, gap | white, 20px top radius |
| StackSheet.tsx (head) | `p3-sheet-head`, `h3`, `p3-link` | font size, colour, tap | 28px/700/1.15 #1d0a03; link #a8461a, 44px |
| StackSheet.tsx (foot) | `p3-sheet-foot` | bg, border | white, 1px #e4dbd2 |
| TicketsEntry.tsx orders view (349-368, 528) | `p3-card`, `p3-row`, `p3-row-t`, `p3-row-s`, `p3-note`, `p3-link` | radius, border, row height | 20px card, 56px rows, 1px #e4dbd2 separators, muted #5f5248 |
| TicketsEntry.tsx order row Refund (332-341) | `p3-btn p3-btn-line p3-btn-sm` | colour, size | white, red #9a1c1c text, 44px |
| TicketsEntry.tsx tags | `p3-tag-*` | colour | ok #e2f4ea/#17663f, warn #fde8dc/#8a3510 |
| RefundSheet.tsx R4 board (158-189) | `r4-card`, `r4-btn`, `r4-btn-quiet`, `r4-btn-danger`, `r4-pill-*`, `r4-linkbtn`, `r4-err`, `r4-hint` | all | orange primary, quiet white, accent link, light tags |
| RefundSheet.tsx P3 (193-250) | `p3-btn-danger`, `p3-btn-line`, `p3-chips`, `p3-field`, `p3-in`, `p3-warn`, `p3-danger-t` | all | primary 52px/15px/17px, quiet white, 52px fields |
| SalesReport.tsx (54-114) | `p3-card`, `p3-row*`, `p3-note`, `p3-btn-line` | as above | inherited from the sheet |
| Inline styles | `style={{ minHeight: 44 }}` (TicketsEntry 454, 495, 696, 700) | size | unchanged; none inside a sheet |

GAPs:
- The inline Tickets page (not a sheet) keeps today's look; the brief scopes the skin to sheets.
- The Refund button text is today's copy, not "Refund £X"; no markup moves, so copy stays. The headline is the sheet title as today.
- The chevron on buyer rows is not drawn (no markup moves).
- Danger button is orange primary in the confirm step (same command); only the per-row Refund is red-on-white.

Coverage: 10 of 10 listed surfaces skinned or deliberately inherited; 4 GAPs listed above.
