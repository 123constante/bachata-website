# ev-sessions match: close the gaps between the session sheet, the night timeline and their pictures (PR website#3193, branch claude/ev-sessions-fixtures-a)

Size: 5 files, 200 lines
Design: `docs/briefs/ev-sessions-fixtures-a-frames.md` on branch `brief/ev-sessions-fixtures-a` (the 15 pictured cases).

Never run `gh api`. Read briefs with `git fetch origin <brief-branch> && git show FETCH_HEAD:<path>`.
Start from the head of `claude/ev-sessions-fixtures-a` (e52e0b14143e or later). Push to that branch, not a new one.

## INVENTORY.md step (do this first)
Write `INVENTORY.md` (scratch, not committed): each of items 1-8 below, the file:line that draws it now, and whether the flag-off screen is touched (it must not be). End with a coverage count "N of 8".

## Changes (all behind flag `organiserMatchEventPage`; flag off must render exactly as before)
All paths under `src/modules/organiser/p3/`.

1. `v2/SessionSheetV2.tsx` name field placeholder: "Social" for a party, "Beginners class" for every other type (not "For example ...").
2. Same file: a NEW session starts with Starts 20:00 and Ends 21:00 already filled. A stored session is untouched.
3. Same file (and `v2/PeopleGroup.tsx` only if needed, counted in the 5): in the matched look an empty people group shows no "None yet" line. For Performance with no people there is no "Dancers" label either: only the line "The team adds performers." (`V2.session.teamAdds`). If a performance already has dancers, list them as now.
4. Same file: the sheet title of a stored session is its TYPE ("Class", "Party") on the Every tab too, as on a night.
5. Same file, styles in `v2/sessionSheet.css`: in the teacher rows of this sheet the chip ("Invite on WhatsApp", "Send again", "Resend") has `max-width:104px; flex:none; line-height:1.2; white-space:normal`, so "Invite on WhatsApp" wraps to two lines and "Profile not claimed yet" stays on one line. Do not change `.pm-chip` anywhere else.
6. `v2/NightBody.tsx` night timeline (and the Every tab if it shares it):
   a. a block that is "Not on this week" has its title struck through and shows NO people pills;
   b. a teacher with an open or expired invite on that class, who is not already in the class's people, still shows as a pill (name + "Invited" / "Expired"). Real data: invited teachers are not in the programme until they join, so today they are invisible. The invite list is already read by `useInviteTags`; match by item (`invitesForClass`), dedupe by name, one renderer (`nightPerson`).
7. `v2/EveryBody.tsx`:
   a. after a session save or remove succeeds on the Every tab, show the same saved banner the night page shows, with the words "Live now for every <weekday>." (live series only; reuse the night page's `SavedNote`);
   b. the session sheet on the Every tab shows the pending invites of the next coming date (the date `useInviteTags` already asks about), only invites with `forward` true, with Resend and Remove as on a night. It must NOT offer creating an invite from the Every tab (no picker "Invite on WhatsApp" there).
8. `r4/__fixtures__/eventSessionFixture.ts`: make the data real. In the cases whose picture shows Marco as "Invited" on a class, Marco is NOT in the class's stored people; only the invite exists. The sheet must then show Ana's row and ONE Marco row (the invite row). For `ev-s-edit-every` that invite has `forward: true`. Cases outside `ev-s-*` must not change.

## Out of scope (do NOT change; the owner decides these)
The disabled state of the sheet for a session not running that date; room choice fixed for one date; removing the last session.

## Tests
One test per item 1-7, written so it fails on the old code (run them against the old code first). The existing `eventSessionFixture.test.tsx` must still pass; change its expected words only where an item above changes them.

Done when `npm run typecheck` has 0 errors in your files and `npx vitest run src/modules/organiser` and `npm run lint` pass. Commit, push, `[worker-done <ticket>]` in the last commit subject.
