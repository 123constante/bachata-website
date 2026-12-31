# Organiser app, job D: handover

Branch `claude/organiser-app`, PR #3950. Brief: `docs/briefs/BRIEF-organiser-app-d.md` on `brief/organiser-app`. The drawing is in `prototype/organiser-app/` (the brief says `specs/organiser-app/`, which does not exist).

## Done (brief numbers)
1. One refund block per cancelled night on the event screen: the card's own night, every one Events lists, and up to 3 from `refundNightsOf` (28 days back). A block about another night says which: "CANCELLED, FRI 22 JAN".
2. "No paid tickets to refund." is gone from this look. Orders on several nights or with no Stripe record show with their own Refund. "Tap Refund everyone to try again" is said only while that button is drawn.
3. People coming under a CANCELLED next night is that night's. Tickets and prices: error with Try again when the home read fails. Loading screen: Events, Money, More.
4. "Orders and all ticket settings": the owner gets See who bought on a live event.
5. Switch: drawn panel in the page, one of bell or Switch open at a time. The dot shows for answers left or missing page details.
6. Messages show as the dark strip above the bar.
7. Rows, see the rule below.
8. The day after, the event's own next date is not listed again.
9. "Refunds started." after a refund and after a reload. If some failed: how many started and who was not refunded.
10. Walked, see below.

## The rule behind the rows (item 7)
The drawing gives Guest list, Raffle and Past events only to the event that has run before.
- Guest list: only for an event with a past night. For the others that screen has no link; the same tickets are under People coming, and who is in or not is at the door. **Owner may want to check this one.**
- Raffle: only where a night has it on, or has entries. It is turned on in Edit.
- See who is in: hidden while nobody is in.
- First event with nobody coming: People coming and Cancel are left out. Cancel is in Edit.
- With the new editor off (`organiserEditorV2`), Raffle, People coming and Cancel stay, because Edit would not offer them. If the past could not be read, nothing is hidden.

## Left
- Independent review of job D, deep: it touches the refund block.
- Paste the PR body below into #3950: this worker could not edit the PR.
- Deleting the unrouted files (job B handover, item 4).
- Shared cause, not fixed: the older refund looks still say "No paid tickets to refund." above a paid order and "Tap Refund all again later" with no button (`r4RefundModel.ts`). A test pins the first one.
- Job C "Open" items 5 and 6 still stand.

## Differences still visible
- The bar sits about 6px higher than drawn, and chevrons are slightly larger, on every screen (from job A).
- Switch: the dancer line says "2 things left" (the words used in other areas), drawn "2 answers left". "See all your areas" is not in the panel, as drawn; it is still in the other areas' sheets.
- After creating an event the strip says "It is live. Dancers can find it now.", drawn "Your event is live."
- A manager sees Money in the bar while the page is loading; its screen says it is the owner's.
- Two panels of refunds for past cancelled nights are not in the drawing.

## Walk
Chromium, 390x844, then 320 (no sideways spill). Fake data in production shapes. Text of all 15 read; pictures compared for the first 6.
events-after, switch, draft-live, event-cancelled-refunded, event-roof, event-mine, events-first-live (looked at, chip still loading in the picture; its placeholder size is now fixed, not re-shot), event-sun, event-fri-day, event-fri-after, event-cancelled, event-cancelled-manager, a later cancelled night, Tickets with a failed home read, See who bought.

## Tests changed, and why
- orgAppRefund: "2 orders refunded." and "Nothing left to refund." are now "Refunds started."; the "some failed" words changed (brief item 9).
- profileLoading: four tabs are now three (item 3).
- matchStates.partC: its mock of `tickets/data` keeps the real other functions, because the list now uses one more of them.

tsc run on the final code (`-p tsconfig.app.json`): 0 errors.

## PR body, ready to paste

Organiser app: jobs A, B, C and D on one branch. The new bar (Events / Money / More) and its screens replace today's Home, Events, Tickets and You tabs. No feature switch: undo = revert this PR. No database change.

Wired, tap table: `docs/handover/organiser-app-b.md`. Job D (review fixes, last build job) and the differences left: `docs/handover/organiser-app-d.md`.

## Job D
- Review F1: one refund block per cancelled night, so every night Events lists as "N orders to refund" can be refunded where its row leads.
- F2, F3: a paid order is always shown; no message asks for a button that is not on screen. F4, F6, F7 and F5 fixed.
- Switch is a panel in the page; messages are the dark strip; rows and COMING UP follow the drawing; "Refunds started." after a refund and after a reload.

## Six situations
- Signed out: sign-in guard as before; no new public screen.
- No signal: every read shows an error with Try again; a refund with a lost reply says we could not confirm it.
- Reload or Back: refund blocks come from the server list; nothing refunded is offered again.
- Second save: one lock and disabled buttons per refund block; the test sees one call.
- Account type: the owner sees refunds and money; a manager sees neither, and no refund read is sent.
- Off or not loaded: three-word bar while loading; a failed home read shows Try again.

## Build rules
1. Saves: `orgAppRefund` "asks first, sends once however often it is tapped". 2. n/a, nothing merged or deleted. 3. Errors: `orgAppD` "a failed home read", `orgAppRefund` "sent, but the list cannot be read again". 4. Shapes: `orgAppD` F1 and row tables. 5. Changed words: "2 orders refunded." and "Nothing left to refund." changed in the app look only; the older looks keep theirs. 6. n/a, no typed input. 7. n/a, no guard.

## Verified on real data
- Shapes surveyed: production, read only. Job D read the live refund function (which orders are left out of "refund everyone": several nights, no Stripe record). Counts from the review: 95 cancelled nights in the window, 86 of them not the event's next night, over 16 live events; 12 paid orders with no Stripe record.
- Checks run: tsc on the app config 0 errors; build passes; knip, dancer-area isolation and mojibake pass. Full unit run: 49080 passed, 18 failed; 17 are in the 5 files that also fail on clean main (4 need the live database, and integrityCouldNotRun); the other was a test mock missing a function, fixed and re-run. 27 of the new cases fail on db9b21f5. Three e2e specs near the change (dashboard switch, landing, go live): 25 passed.
- NOT verified: signed in against live data; a real refund; the full e2e suites and lint after job D; independent review of job D.

## Phone QA
- Sizes checked: 390x844 and 320 wide, in Chromium with faked data in production shapes.
- Walked: 15 cases for job D (12 drawn, 3 not drawn), 6 of them picture by picture against the drawing; no sideways spill. Job C opened all 51 drawn cases.
- Not verified: a real phone; Safari; the differences listed in the handover.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiEkLs6K5L8H3to9jRi
