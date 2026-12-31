# Organiser app: job D (last build job), website PR #3950

Brief-version: 2
Size: 15 files, 900 lines

Branch `claude/organiser-app` (head db9b21f5). Merge `origin/main` first. No database change. No feature switch.

Read first: `docs/handover/organiser-app-c.md` (on the branch), the review `docs/review/3950-r1.md`
(`git fetch origin claude/review-3950-r1`), and the drawing spec in `specs/organiser-app/`.
Build looks from the spec, never from a description.

Typecheck with `npx tsc --noEmit -p tsconfig.app.json` (after `npx react-router typegen`). `-p .` checks no files.

## Files
- src/modules/organiser/p3/app/OrgEventScreen.tsx
- src/modules/organiser/p3/app/OrgEventsScreen.tsx
- src/modules/organiser/p3/app/orgApp.css
- src/modules/organiser/p3/app/OrgDraftScreen.tsx
- src/modules/organiser/p3/r4/R4NightRefund.tsx
- src/modules/organiser/p3/r4/R4Shell.tsx
- src/modules/organiser/p3/r4/r4.css
- src/modules/organiser/p3/tickets/TicketsEntry.tsx
- src/modules/organiser/p3/tickets/TicketList.tsx
- src/modules/organiser/p3/dash/pastNights.ts

## What main lacks
- the organiser app screens themselves -- PR #3950

## Deliverables
1. Review F1: every cancelled night that "N orders to refund" lists on Events can be refunded from where that row leads. One refund block per night (use `refundNightsOf`), including a later night while the next night is on, and the days after a cancelled night. Add a test that fails on db9b21f5.
2. Review F2 and F3: "No paid tickets to refund." never shows while a paid order exists (show it, as the older looks do); never ask for a button that is not on screen.
3. Review F4, F6, F7: last night's "People coming" is not listed under a CANCELLED next night; Tickets and prices shows an error with retry if the home read fails; the loading screen draws the new three-word bar.
4. Review F5: "Orders and all ticket settings" lets the owner see who bought on a live event.
5. Switch: the drawn in-page panel and the dot on the button, replacing the old "Your areas" sheet for this button only.
6. Messages in draft-live, events-first-live and event-cancelled-refunded show as the drawn dark strip at the bottom.
7. event-sun, event-roof, event-mine: rows the drawing leaves out for those events are left out. Read the drawing to find the rule that decides it. If a row would become unreachable anywhere, keep it and say so in the handover.
8. events-after and switch: the event's own next date is not listed a second time under COMING UP.
9. After a refund, and after a reload, the words are the drawn "Refunds started." wherever that is true; if some orders failed, say so.
10. Walk every changed case side by side with the drawing at 390x844, and check 320 wide for sideways spill.

Keep as they are (deliberate): first names only, money rows showing dates, the extra rows "Orders and all ticket settings", "Account", "Invites and recent changes".

## Six situations (build and test each; the reviewer ticks each)
- Signed out: organiser screens send to sign-in as today; no new public screen.
- No signal: each read shows an error with retry; a refund with a lost reply is reported as unsure.
- Reload or Back: refund blocks are rebuilt from the server list; nothing already refunded is offered again.
- Second save: a second tap on any refund button sends nothing twice (lock plus disabled button).
- Account type: owner sees refunds and money; manager and door helper see no money totals.
- Off or not loaded: loading shows the three-word bar; a failed home read shows retry, never a false "none".

## Done when
All ten above, unit tests for organiser folders green, build passes, and PR #3950's body is written from the handover (use `gh pr edit 3950`; if `gh` is not available, put the full body in `docs/handover/organiser-app-d.md`).

## Handover
`docs/handover/organiser-app-d.md`: done, left, differences still visible, Verified / Not verified.
