# ev-shell W5b-night: night body tags, cancel order, two quiet links

DISPATCH AFTER W5b-hub is merged (uses its NightHub props).
Size: 5 files, 400 lines. Flag `organiserMatchEventPage` (off); flag off keeps today's DOM and words.
Never run `gh api`. Paths under `src/modules/organiser/p3/v2`.
Files: `NightBody.tsx`, `nightBody.css`, `ClassInvites.tsx` (export `listClassInvites` + query key only), `EditorV2.tsx`, one test.

1. Teacher tag sits INSIDE the white pill, after the name: 12px/700 #6b5f57. Words: "Invited" (open invite for that class), "Expired" (expired invite), "Not claimed". Invites come from `listClassInvites(occurrenceId)`, matched with `invitesForClass`.
2. Order on the night view: timeline, add button, chips, `NightHub` (pass it as children of `NightBody`), then the quiet lines, then the cancel line. Pass `onOpenSold={goTickets}` and `online` (the night has online tickets on sale or sold, same test `NightCard.tsx` uses for `nightOnSale`) to `NightHub`.
3. Cancel line: text button "Cancel Fri 11 Dec", full width, min-height 44px, 14px/600 #b3261e, margin-top 10px, no border. Same sheet and behaviour as `NightCancelArea` today; a cancelled or finished night can still be brought back.
4. Two quiet links above the cancel line (owner "Keep both"), same size, colour ink #1d0a03: this night's price (opens the same price sheet and save/undo as the price row in `NightCard.tsx`), and "No door this night" (same condition, `setNightNoDoor` call and words as `NightCard.tsx` about lines 114-130 and 210-216).
5. Class invite forward question: `canForwardItem` passed to `SessionSheetV2` must match what `WhenSheet.tsx` passes (flag `organiserTeachersForward`), not a fixed false.
6. Ignore a second Done while a programme save is in flight (ref guard in `NightBody`).

Test: tags for the three states; order hub before cancel; second Done sends one write; flag off unchanged.
Done: CI green. Commit, push, `[worker-done <ticket>]` in the last commit subject.
