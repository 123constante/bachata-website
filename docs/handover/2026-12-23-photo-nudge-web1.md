# Handover: photo nudge, Website job 1 (PR #3572)

Done: all six build points of BRIEF-photo-web1. Left for jobs 2 and 3: the photo screen, J6 doors, counters, P580, stop page, privacy sentence.

## For job 2: the addresses the buttons send

| Door | Address |
|---|---|
| Home card, "Finish", "Finish profile" | `/app/me/photo?return=%2Fapp%2Fhome` |
| Tickets | `...?return=%2Fapp%2Fhome&back=%2Fapp%2Ftickets` |
| My tickets | `...?return=%2Fapp%2Fhome&back=%2Faccount%2Fmy-tickets` |
| Locked tab | `...?return=<tapped tab>&back=<screen the sheet opened on, query kept>` |
| Event card and pop-up | `...?return=<encoded /event-return?to=<encoded full event URL>>` |

`back` is absent when it equals `return`. PhotoScreen does not read `back` yet: until job 2, Back goes to `return`, which from a locked-tab sheet is the locked tab. Check `back` the way `returnPathFor` checks `return`.

## Facts
- tsc run on the final tree (`tsconfig.app.json`): 0 errors in branch files. `tsc -p .` also exits 0, but the root config lists no files, so it checks nothing.
- `check:bundle-budget`, `check:first-load-requests`, `check:chunk-cycles` and `check:lazy-route-css` fail or cannot measure on clean main too (their workflow is disabled). This branch adds one finding, `PhotoNudgeCard.css` lazy-only. First-load size was not measured.
- An event name with a hyphen in its address gets no card: `sanitizeEventReturnUrl` allows letters and digits only.
- PR body NOT updated: `gh pr` is refused in this session and the ticket forbids `gh api`. Paste the text below. The preview URL could not be read (api.vercel.com is blocked) and must be added.

## PR body

## Summary
Photo nudge, Website job 1 of 3: a dancer missing ONLY the photo sees one "Add your photo" card on Home, the event page, Tickets, the old My tickets page and the locked-tab sheet. Everyone else sees today's screens. No switch: undo = revert.

- One rule, `photoOnly`, in `src/lib/authRouting.ts`, with `photoScreenHref` and `photoDoorHref`.
- "Not now" = 3 days, one site-wide cookie `bc_photo_later` holding only the tap time, cleared at sign-out. On the locked-tab sheet it only closes the sheet.
- "I'm going" is kept 2 hours, tied to the account, only from the pop-up's "Add my photo". The card's button and "Continue browsing" clear it.
- No safe way back to the event = today's pop-up and no card.
- Outside the brief's file list, each needed by the brief: `goingIntent.ts` (the 2-hour tap), `personScopedStorage.ts` (cookie cleared at sign-out), `MyTicketsPage.tsx` (old box), the dancer-area allow-list. `HomeScreen.tsx` needed no change.

Address sent to the photo screen: `/app/me/photo?return=<after the save>[&back=<where Back goes>]`. `back` is left out when it equals `return`. **The photo screen ignores `back` until job 2**, so today its Back button goes to `return`.

## Verified on real data
- Shapes surveyed: production profiles, counts only. 52 lack only the photo, and the server's next step is `photo` for exactly those 52 and no others. 93 lack more including the photo; 77 lack something else; 158 are finished. `is_active` is empty on all 52: the server and the app both read that as active.
- Checks run: 2,984 related tests in 140 files; typecheck (app project) 0 errors in branch files; isolation, unused-code and mojibake checks pass. `check:images` fails with 30 findings, none in a file of this branch.
- NOT verified: a real event address with a real account; the preview; CI results; the full unit suite.
## Phone QA
- Sizes checked: 390x844 and 320x844, nothing spills sideways on the card, sheet or tabs
- Walked: local dev server, made-up backend, event-style host names. Home, Home with a ticket, Tickets, My tickets, locked-tab sheet, event card and pop-up. Pop-up door: back on the event, on the list, one save. Card door: back, no save. "Not now" on Home also hid the event card.
- Not verified: a real phone; saving a photo in the browser (the walk marked the photo as added)
