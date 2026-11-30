Branch: claude/gig-poster-s2-stubs
Size: 3 files, 360 lines
Brief-version: 2
Model: sonnet
Lane: normal

# WEBSITE: Gig Poster part 1, slice S2 -- ticket stubs (folded pile, fanned, refunded, used, ghost)

Owner said "build this" on 2026-11-30 for Gig Poster part 1. Design spec (CSS + markup VERBATIM from the approved mockup):
`docs/design/gig-poster-part1.md` on THIS brief branch. Read it with
`git fetch origin brief/gig-poster-s2-stubs && git show FETCH_HEAD:docs/design/gig-poster-part1.md`.
NEVER run `gh api` (it sits on a permission prompt forever in this repo). Read this brief the same way.

This slice is a pure component; nothing renders it yet (slice S3 wires it into Home behind the flag). So no flag here.

## What main lacks
- A tear-off ticket stub component for the dancer app (PosterStubs) -- grep: PosterStubs
- A folded "N tickets" pile that fans out to one stub per ticket -- grep: data-fanned

## Files
- `src/modules/dancer-app/screens/home/poster/PosterStubs.tsx` (new)
- `src/modules/dancer-app/screens/home/poster/posterStubs.css` (new)
- `src/modules/dancer-app/screens/home/poster/__tests__/PosterStubs.test.tsx` (new)

## Build
`PosterStubs({ tickets, ghost })` where `tickets: CardTicket[]` (from `../../tickets/model`, the type `useTicketCard` already produces) and `ghost?: boolean`.
- Port the spec's `stub()` markup, `.stubs`, `.pile`, `.fan`, `.fanbtn`, `.stub.void`, `.stub.used`, `.stubs.ghost` CSS. Every CSS rule scoped under `.dancer-app[data-look="poster"]` (S1 sets that attribute; nothing changes elsewhere).
- QR: reuse `src/modules/tickets/TicketQrCode.tsx` (`token`), never draw a fake QR. Door code: reuse `doorCodeText(t.shortCode, ticketDoorCode)` exactly as `screens/tickets/TicketCard.tsx` line ~62 does, and its "QR shown" rule for the ticket's status (copy the rule by importing the same helper, never a second copy). Lazy-load nothing new: S3 lazy-loads this whole file.
- 1 valid ticket: one stub "Admit one 1/1 for you", type name, door code.
- 2+ tickets: FOLDED by default = one stub reading "N tickets" + "This one is yours", showing ticket 1's QR and door code; a real `<button>` under it "Show all N tickets" (aria-expanded=false). Tap = FANNED (`data-fanned="true"`): one stub per ticket ("Admit one i/N", "for you" on 1, "for a friend" on the rest), each its own QR + code; button "Fold back to one stub" (aria-expanded=true). The pile itself is also tappable (role=button, tabindex 0, Enter/Space) with the spec's aria-label.
- Refunded ticket (`refunded === true` or `qrToken === null`): `.stub.void`, crossed through, red stamp "Refunded", "Not valid at the door", NO QR, NO door code. A pile with a refunded ticket is always shown FANNED (owner case F: the valid one must be visible).
- Used (`checkedIn === true` and every ticket used): `.stub.used` with ink stamp "Used &middot; checked in".
- `ghost`: the greyed outline stub with grey bars, `aria-hidden`, no data (payment confirming, case D).
- NO "Send to a friend" button (owner removed it). NO start time anywhere.
- Text lengths: type names up to 40 chars wrap, never overflow; 390px wide, no horizontal scroll. Tap targets min 44px, explicit px sizes (html font-size is ~13.5px on phones).
- Use HTML entities in JSX (&middot; &rsquo;), never raw Unicode punctuation.

## Prototype checklist
- [ ] Single stub = spec case A stub
- [ ] Folded pile = case B1 / C ("3 tickets", QR 1 of 3 visible)
- [ ] Fanned = case B2 (one stub each, own QR + code)
- [ ] Refunded = case F (crossed, stamped, no QR)
- [ ] Used = case G stub
- [ ] Ghost = case D stub

Tap table (button | destination | prototype/OLD) -- Any OLD row = not done:
| Show all N tickets | fans out in place | prototype |
| Fold back to one stub | folds in place | prototype |
| Pile (tap / Enter / Space) | fans out in place | prototype |

## INVENTORY.md / coverage
Coverage matrix test (table-driven, one row per shape): 1 valid; 2 valid folded; 3 valid fanned after click; 2 with 1 refunded (starts fanned, refunded has no QR img and no code); 1 used; ghost; 53-char-ish long type name renders; door codes off (`ticketDoorCode` false) shows no code line. Assert aria-expanded flips and the QR count (1 folded, N fanned).

## Do not touch
EventCalendar.tsx, calendar/*, useCalendarEvents.tsx, src/components/ui/dialog.tsx, TicketCard.tsx, TicketQrCode.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Done when
`npm run typecheck` green; PR opened on the Branch above, body from the PR template, "Not verified: vitest run, browser walk (planner runs them)".
