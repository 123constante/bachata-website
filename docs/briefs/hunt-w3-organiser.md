Branch: claude/hunt-w3-organiser
Size: 14 files, 700 lines
Brief-version: 2
Design: none (bug fixes; screens keep their current look)

# WEBSITE: hunt wave 3 organiser editor, team and claim dead ends (B79, B83, B86, B89, B90, B91, B97)

Fix every bug below at its cause. Each bug needs a test that fails before the fix and passes after it. One commit per bug.

Rules: reuse before new code. No layout or look change beyond what a bug names; if a fix needs a new screen, step or visible element that is not described, do not build it and say so in the PR body. No database change: where a fix says "admin repo", do the website half only and name the rest in the PR body. Typed input is never lost. HTML entities in JSX. Calendar files are off limits. You may add test files. If the file cap is not enough, fix the bug inside the listed files and name the rest in the PR body.

Inventory first: before editing, list every screen and save you will touch (INVENTORY.md section in the PR body) with a coverage count.

## What main lacks
- changed: B79 is fixed -- grep: hunt_w3_b79_fixed
- changed: B83 is fixed -- grep: hunt_w3_b83_fixed
- changed: B86 is fixed -- grep: hunt_w3_b86_fixed
- changed: B89 is fixed -- grep: hunt_w3_b89_fixed
- changed: B90 is fixed -- grep: hunt_w3_b90_fixed
- changed: B91 is fixed -- grep: hunt_w3_b91_fixed
- changed: B97 is fixed -- grep: hunt_w3_b97_fixed

## Files
- `src/modules/organiser/p3/v2/NightBody.tsx`
- `src/modules/organiser/p3/v2/EditorV2.tsx`
- `src/modules/organiser/p3/r4/PastSheets.tsx`
- `src/modules/organiser/p3/v2/WhenSheet.tsx`
- `src/modules/organiser/p3/v2/saveNow.ts`
- `src/modules/organiser/team/AddSomeoneR2.tsx`
- `src/modules/class-join/ClassJoinPage.tsx`
- `src/modules/teacher-claim/ClaimAnyonePage.tsx`
- `src/modules/teacher-claim/TeacherLinkClaimPage.tsx`
- `src/modules/organiser/claim-link/AboutYouScreen.tsx`
- `src/modules/organiser/p3/v2/ClassInvites.tsx`
- `src/modules/organiser/p3/v2/UnclaimedTeachers.tsx`

- tests beside the files above (new)

## Bugs
### B79 'No door on this night' switch carries over to the next night you look at
- Where: `src/modules/organiser/p3/v2/NightBody.tsx:195` (organiser-editor) - CONFIRMED
- What the person sees: The switch shows on for a night where it is off. The organiser believes door payment is skipped while dancers still see pay at the door, or turns it off on the wrong night.
- How it happens: Weekly event with door payment. On night A, turn on 'No door on this night'. Move to night B with the date picker. B shows the switch on and the line saying there is no door. Tapping it to correct A writes false to B.
- Proof: origin/main p3/v2/NightBody.tsx:195 holds noDoorOpt in component state, line 428 prefers it over the fetched value, and flipNoDoor never clears it after success. EditorV2.tsx:295 renders NightBody with no key, so switching dates keeps the previous date's switch value. waysInV2 is live. Read-only prod check: 0 upcoming nights have no_door set today, so little real harm yet. Read from code, not walked.
- Long-term fix: Render <NightBody key={picked.id}> in EditorV2; that also resets the other per-night state (noDoorErr, problem, backOnId, sheet, videoNote). Make sure nothing that must survive a date switch lives inside it. Also clear noDoorOpt once invalidateQueries resolves. Guard: test that toggles date A, switches to date B and checks each per-night control shows B's value.

### B83 Past events list silently stops at 12 dates
- Where: `src/modules/organiser/p3/r4/PastSheets.tsx:124` (organiser-editor) - CONFIRMED
- What the person sees: Older nights and their results cannot be reached from this list, and nothing says more exist.
- How it happens: A weekly event that has run for four months. Open See past events. Only the newest 12 nights show, grouped by month, with no 'Show more' and no note.
- Proof: PastSheets.tsx:123-124 builds pastNightsOf with .slice(0, 12), and no paging or 'more' path was seen for older nights. The production count of series with more than 12 past nights was not rechecked.
- Long-term fix: Show all past nights with progressive loading ('Show older'), or state 'Latest 12' with a way to reach the rest. Check other silent slices in the organiser lists. Guard: a test with 13 or more past dates asserting that the older ones can be reached.

### B86 Double tap on Save shows 'Not saved' while the first save is still going through
- Where: `src/modules/organiser/p3/v2/WhenSheet.tsx:124` (organiser-editor) - CONFIRMED
- What the person sees: The organiser sees a false failure for a date move or description that is in fact being saved, and may send it again.
- How it happens: On a slow phone connection, change a one-off's date and tap Save date twice. The second tap is refused as busy and the sheet shows 'Not saved. Try again.' while the first save is still running.
- Proof: SaveBar run() returns false while running; saveNow.ts then returns error 'Not saved. Try again.' and WhenSheet's save and saveDate put it in setProblem; their buttons are not disabled during a save. saveNow.test.ts:165 pins only that the second tap is ignored. It clears when the first save succeeds. AboutSheet does not show this message (NightBody sets no fail bar for a refused tap), so that part of the claim does not hold.
- Long-term fix: Root cause: 'ignored because already saving' is reported as a failure. In saveNow.ts return a distinct busy result (no error text) that callers ignore, and have the shared V2 sheet buttons take saveNow's busy flag to disable and show Saving. That fixes WhenSheet, SessionSheetV2 and every other onSave caller at once. Guard: extend the second-tap test to assert no error string, and a sheet test that the button is disabled mid-save.

### B89 The same one-person manager invite link is given to a second person
- Where: `src/modules/organiser/team/AddSomeoneR2.tsx:82` (organiser-team-classes) - CONFIRMED
- What the person sees: The second person invited gets a link that no longer works, and nothing told the organiser that a link works for one person only.
- How it happens: Organiser taps WhatsApp and sends the link to Ana, then taps WhatsApp or Copy again on the same screen for Ben. Both get the same token. Ana joins, the server sets used_at, and Ben sees 'link used'.
- Proof: AddSomeoneR2.tsx mints one link per screen visit and reuses url.current, and its copy (about lines 22-27) never says the link works for one person. redeem_organiser_invite_v1 sets used_at (about line 225) and answers 'used' afterwards (line 149). r4InvitedModel notes there is no revoke command for organisers. organiserTeamR2 is live. So sharing one link to two people fails for the second.
- Long-term fix: Say 'This link works for one person' next to Share, and mint a fresh link after each copy or share (respecting the 10-waiting cap, which then needs a revoke). Admin repo: add organiser-facing revoke for team invites (only admin revoke exists; classes already have organiser_class_invite_revoke_v1). Apply the same wording to every single-use invite screen (class invites, door join). Guard: one shared single-use invite copy constant with a test.

### B90 Opening your own already-used invite or claim link while signed out is a dead end
- Where: `src/modules/class-join/ClassJoinPage.tsx:67` (organiser-team-classes) - CONFIRMED
- What the person sees: A teacher who already joined and taps the WhatsApp link again on another phone, or after being signed out, is told the link no longer works and to ask for a new one. There is no sign-in button.
- How it happens: Claim the link on phone A. Open the same link in WhatsApp's browser or on phone B, signed out. The peek returns 'claimed' and the page goes straight to 'closed'. If signed in, the server accepts the owner's repeat and shows success.
- Proof: ClassJoinPage.tsx:64-72 sets 'closed' for a claimed link when signed out. ClaimAnyonePage.tsx:76 and :141-142 and TeacherLinkClaimPage.tsx:59 and :85-87 show 'Link not working' for peek 'used' when signed out, with no sign-in button. Those routes are behind organiserClassInvites (true in the live bundle), teacherAdminClaim and CLAIM_ANYONE (both released per FLAG-LOG). Note: ClaimAnyonePage.test.tsx:165 deliberately pins signed out + used as dead, because an anonymous peek cannot tell whose link it is.
- Long-term fix: Keep the privacy rule (do not reveal whose link it is) but never dead-end: for used/claimed + signed out show 'Already set this up? Sign in' with the return path, as inviteModel.ts:232 does; after sign-in the existing owner check decides. One shared linkState(status, auth) used by ClassJoinPage, TeacherClaimPage, TeacherLinkClaimPage, ClaimAnyonePage and the invite page. Update the pinning test. Guard: status by auth table with no signed-out used cell lacking a sign-in action.

### B91 'Save and finish later' on About you saves nothing
- Where: `src/modules/organiser/claim-link/AboutYouScreen.tsx:139` (organiser-team-classes) - CONFIRMED
- What the person sees: The new organiser types name, photo, phone and email, taps the button that says Save, and loses all of it.
- How it happens: Open an organiser claim link, reach About you, fill in the form, tap 'Save and finish later'. The app moves to the organiser home with no save call. In the claim door, Back also goes forward to the payment step and drops the input.
- Proof: claim-link/AboutYouScreen.tsx: 'Save and finish later' is a plain Link to ORGANISER_AREA_HOME_PATH and never calls save, so typed name, phone, email, contact tick and a newly uploaded photo are dropped. doors/ClaimDoor.tsx:157 passes onBack={on}, the same handler as Save and Skip, so Back goes forward to get-paid. organiserDoor is true in the live bundle. ClaimLinkPage and SelfSignupPage use the same screen.
- Long-term fix: Make the button save what is valid (same save path, with a 'then leave' continuation), stay on the screen with the message if it fails, or relabel it honestly and keep the typed values as a person-scoped draft. Give ClaimDoor a real back target or hide Back there by making onBack optional. All three hosts (ClaimLinkPage, ClaimDoor, SelfSignupPage) then behave the same; use the existing useLeaveGuard for dirty forms. Guard: test that typing then tapping 'finish later' persists or keeps the values.

### B97 Making a class invite offline hangs on 'Making the link...' with no message
- Where: `src/modules/organiser/p3/v2/ClassInvites.tsx:170` (organiser-team-classes) - CONFIRMED
- What the person sees: The organiser on a venue's weak signal waits on a button that never finishes and gets no error.
- How it happens: Offline or on a dead connection, open the invite sheet, type a name and tap to make the link. React Query parks the mutation until the signal returns, and a stalled call has no time limit. Resend on the same screen fails properly.
- Proof: p3/v2/ClassInvites.tsx: the resend mutation has networkMode 'always' and withTimeout, but create does not; both make mutations in UnclaimedTeachers.tsx (rows and TeacherRow) do not either. Offline they pause with the button disabled and fire on reconnect. Reached from SessionSheetV2. P531 (fixed) covered only Resend.
- Long-term fix: Same root as 25: default 'online' networkMode. Build one useInviteLinkMutation (networkMode 'always', withTimeout(SAVE_TIMEOUT_MS), shared 'no reply' words, late-reply handling already written for resend) and use it for create, both UnclaimedTeachers mutations, revoke and the R4Home resend; or set the mutation default in createQueryClient. Guard: offline test asserting each invite button becomes tappable again and nothing fires on reconnect.

## Six situations
- Signed out: each fixed screen behaves as before unless the bug is about signing in.
- No signal: a failed read or send says so with a retry, never shown as empty, saved or the person&rsquo;s mistake.
- Reload or Back: no saved or typed state is lost; pending sign-in work runs once.
- Second save: a second tap while sending is ignored and is not reported as a failure.
- Account type: unchanged unless the bug names one.
- Off or not loaded: a part that fails to load shows the failed state with a retry.

## Done when
- A new test per bug fails before the fix and passes after it.
- `npm run test:unit`, `npm run lint` and typecheck (tests included) pass.
- The PR body says for each bug: fixed, or what is left and why.
- Push once. Never merge, approve or deploy. Never run `gh api`.
