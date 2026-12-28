An organiser who changes a venue now sees how many people hold a place before anything is saved, and an old flyer is asked about right after. Draws S6 and S7 of the approved night-facts drawing.

`organiser_venue_change_check_v1` is live on prod (its definition was read there on 2026-12-28). If the check cannot answer, no venue change is saved: the sheet says "We could not check who has a place" and offers Try again.

## What changed
- **Before the save:** nobody holds a place, it saves as before. Otherwise the count sheet. Check failed, function missing, or a reply that cannot be read: nothing is saved, the pick is kept, Try again.
- **Every week:** dates with their own venue are counted. "Move those N dates too" sends the event and those dates in one all-or-nothing call (`event_command_batch_p5`), and Undo gives each date its venue back. The page counts those dates by the server's own rule (not cancelled, not started by the London clock, own venue other than the new one). If the numbers still differ, nothing is saved.
- **The email line:** the night page and the Every tab say Undo stops the email. The date sheet, Details and Edit night have no Undo after a venue save, so they only say when it goes.
- **After the save:** if the server says the flyer is hidden, the "Your flyer" sheet, then a card on the date with both answers. A failed upload keeps the venue change and says so.
- **One night's flyer stays on that night.** It no longer becomes the usual flyer when a repeating event has none. A repeating draft whose red Flyer chip blocks going live saves the event's flyer, and the sheet says every week.
- **Moving a date** counts and names raffle winners.
- `data-contracts.md`: retired table names replaced.

## Inventory
Cases built: **S6 6 of 6** (people, guest list, large, counting, failed, nobody). **S7 4 of 5** (flyer, upload failed, later, every week; "needs address" is the add-a-venue form, which another job holds).

Venue writers asked first: **7 of 8.**

| Writer | Asked |
| --- | --- |
| Night page, Venue | yes |
| Night page, Back to usual venue | yes |
| Night page, Undo your changes here | yes |
| Every tab, Venue | yes |
| All dates: change, use usual, reset to normal | yes |
| Edit night (R4), each scope | yes |
| Details screen, each scope (not in the brief's list, but it writes the same venue) | yes |
| Add a date | no: the date does not exist yet, so nobody can hold a place, and a series count would show the wrong people. Its page shows the flyer card if the server hides the flyer. |

Create flow: not counted, it makes a new event. The Undo on a toast is not asked again.

Flyer writers: the night page, the Every tab and the date sheet handle a hidden flyer. Edit night opens Details for it; Details stays on its picture field.

## Not as the brief says
- **Item 7 (dancer Home going card) is not in this PR.** `check:dancer-area-isolation` refuses dancer-app files beside organiser files. It has its own branch.
- **Every week with people but no own-venue dates** uses the count sheet ("Change the venue for every Friday?"), because the drawn every-week sheet would say "0 dates keep their own venue".
- **More files than briefed:** the hook sits in `VenueChange.tsx` beside the RPC file; `DetailsScreen`, `ScopeSheet`, `FlyerSheet`, `NightChanged` and `editorModel` (batch limit 2 to 100) needed small edits.

## Worth a look (drawing kept as is)
- Guests only reads "0 people have a place. We will email them."
- The every-week sheet does not mention the guest list.
- The "Your flyer" sheet covers the 8 second Undo toast until it is answered.
- A venue added seconds ago shows its city, not its street, until the venue list reloads.
- Edit night and Details have no Undo toast, so "Move those dates too" cannot be undone from there.

## Tests changed
- `flyer.test.tsx`: "the night flyer also sets the series cover" now expects the night only. The brief reverses that behaviour.
- Ten test files got a mocked "nobody holds a place" answer for the new check. No assertion was changed in them.
- New bug tests run against main first: 7 red there (1 flyer, 6 raffle winners), green here.

- `venueChange.test.tsx`, "box on": one date's own venue in the fixture was the new venue, which the server does not count. It is now another venue, and a new test covers the old case.

## Verified on real data
- Shapes surveyed: read-only counts on prod, 2026-12-28. Live weekly events 43 with 1,245 coming dates, at most 53 each; 34 coming dates have their own venue, 33 of them on one event. Also one-off, course and festival events in live, draft, paused, ended and archived states, with and without a venue or flyer. No coming date owns a city without a venue. `event_flyer_is_right_v1`, `event_command_batch_p5` (limit 100) and the date-move refusal were read on prod.
- Checks run: 31 new tests on the real night page, Every tab and date sheet, over signed out, function missing, no signal, refused, empty and unreadable replies, double tap, leaving mid-check, guests only and a hidden flyer missing from the date read.
- NOT verified: a real reply from `organiser_venue_change_check_v1` (only its definition was read), any real save, and the emails.

## Phone QA
- Sizes checked: 390x844 and 320x844, no sideways spill, every button in the new sheets and card 46px or taller.
- Walked: the app's own event test page with made-up data: pick a venue, then people, guest list, 126 people, counting, failed, nobody, every week with the box ticked, old flyer, Not now, the card.
- Not verified: a real phone, a signed-in account, Edit night, Details and All dates in a browser (tests only), the upload-failed sheet in a browser (tests only).

Screenshots: `docs/walk/night-facts-editor/built-beside-drawing-390.jpg` (the two flyer drawings on its bottom row did not draw cleanly) and `built-320.jpg`.

## Checks run by hand
| Check | Result |
| --- | --- |
| Unit tests, full run (after fix 1) | 45,820 passed; 17 failures in 5 `tests/` files, the same 17 on main in this sandbox (no database, typescript found in temp). |
| Organiser p3 tests | 14,079 passed; p3 v2, screens, r4 and shared run again on the final code: 8,138 passed, 1 red under load (`dancerFirst.refusal`, a claim screen this PR does not touch); 8 of 8 passed when run alone |
| tsc, build, knip, mojibake, dancer isolation, source integrity, images | pass |
| lint chain | 8 of 40 links red. The same 8 report failures on main; none comes from this change. |
| Git hooks | did not run: they are not executable in this sandbox. Their integrity and unit checks were run by hand. No review stamp. |
| `/code-review` round | not run |
| e2e smoke | not run |

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiBrMgZsJyU98w23DUm
