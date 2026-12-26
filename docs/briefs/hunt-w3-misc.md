Branch: claude/hunt-w3-misc
Size: 14 files, 600 lines
Brief-version: 2
Design: none (bug fixes; screens keep their current look)

# WEBSITE: hunt wave 3 share, sign-up save race, page views and raffle wording (B30, B58, B65, B73, B74, B75)

Fix every bug below at its cause. Each bug needs a test that fails before the fix and passes after it. One commit per bug.

Rules: reuse before new code. No layout or look change beyond what a bug names; if a fix needs a new screen, step or visible element that is not described, do not build it and say so in the PR body. No database change: where a fix says "admin repo", do the website half only and name the rest in the PR body. Typed input is never lost. HTML entities in JSX. Calendar files are off limits. You may add test files. If the file cap is not enough, fix the bug inside the listed files and name the rest in the PR body.

Inventory first: before editing, list every screen and save you will touch (INVENTORY.md section in the PR body) with a coverage count.

## What main lacks
- changed: B30 is fixed -- grep: hunt_w3_b30_fixed
- changed: B58 is fixed -- grep: hunt_w3_b58_fixed
- changed: B65 is fixed -- grep: hunt_w3_b65_fixed
- changed: B73 is fixed -- grep: hunt_w3_b73_fixed
- changed: B74 is fixed -- grep: hunt_w3_b74_fixed
- changed: B75 is fixed -- grep: hunt_w3_b75_fixed

## Files
- `src/modules/event-page/bento/utils/eventActions.ts`
- `src/modules/organiser/p3/dash/shareLinks.ts`
- `src/modules/person-page/frame/share.ts`
- `src/modules/organiser/home/onboarding/dancer4/Dancer4Flow.tsx`
- `src/pages/TeacherProfile.tsx`
- `src/pages/DancerProfile.tsx`
- `src/pages/DJProfile.tsx`
- `src/pages/RaffleWin.tsx`
- `src/modules/raffle-win/screens/GateScreen.tsx`
- `src/lib/raffleBoard.ts`
- `src/lib/raffleWinnersWall.ts`
- `src/modules/event-page/bento/blocks/RaffleBlock.tsx`

- tests beside the files above (new)

## Bugs
### B30 Closing the share sheet still copies the link and says so
- Where: `src/modules/event-page/bento/utils/eventActions.ts:47` (event-going) - CONFIRMED
- What the person sees: A dancer who changes their mind has their clipboard overwritten and sees Link copied to clipboard. If the copy is refused, WhatsApp opens instead.
- How it happens: The dancer taps Share, then closes the phone's share sheet. navigator.share rejects with AbortError, the catch treats it as a failure, and the clipboard and WhatsApp fallbacks run. The cancelled share is also counted as a clipboard share.
- Proof: event-page/bento/utils/eventActions.ts:42-65: the catch after navigator.share is empty, so a cancel (AbortError) falls through to clipboard.writeText, the 'Link copied to clipboard' toast, a 'clipboard' record and then window.open to WhatsApp. organiser/p3/dash/shareLinks.ts:21-40 has the identical fall-through.
- Long-term fix: One share helper returning shared, closed, copied or failed and stopping on AbortError: person-page/frame/share.ts already has that shape. Move eventActions.ts and organiser/p3/dash/shareLinks.ts to it, plus teacher-claim/AdminPeopleWaitingPage.tsx:82-83 and AdminTeachersUnclaimedPage.tsx:36-37 (same 'cancel then copy'). Review the other direct callers for unhandled rejection: teacher-claim aside, TeamSheet.tsx:65, OrgSheet.tsx:32, TicketEditor.tsx:307, SelfSignupPage.tsx:38, OnboardingFlow.tsx:1141, homeRaffleWin.tsx:88. Guard: lint ban on navigator.share outside the helper and the raffle poster file share, with an outcome table test.

### B58 Pressing Back while a step is saving is undone when the slow save returns
- Where: `src/modules/organiser/home/onboarding/dancer4/Dancer4Flow.tsx:185` (profile-finish) - CONFIRMED
- What the person sees: On a slow connection a person taps Next, notices a typo and taps Back. When the save finishes the screen jumps forward again under their fingers.
- How it happens: On question 2 tap Next, and while the button says 'Saving' tap the back arrow. idx goes to 0, then the resolved save calls setIdx with the idx captured before the tap, so the person is thrown to question 3. In PosterQuestions the phone Back button does the same and the jump also pushes an extra history entry.
- Proof: modules/organiser/home/onboarding/dancer4/Dancer4Flow.tsx:185 does 'await persist(idx) then setIdx(idx + 1)' with the idx captured at tap time; its back button (:226) and modules/setup-profile/PosterQuestions.tsx popstate handler and back() are blocked only by photoBusy, not saving. Going back during a slow save steps back, then the save lands and jumps forward again. The answer is saved, nothing lost.
- Long-term fix: Fix once in the Dancer4 flow logic that both skins use (the Dancer4Gate hook): after persist resolves, advance only if the current step is still the one that was saved (ref compare), or treat saving like photoBusy and hold Back for both the arrow and popstate. Callers: Dancer4Flow.tsx and setup-profile/PosterQuestions.tsx. Guard: test with a deferred persist: Next, Back, resolve, expect the earlier question.

### B65 Teacher and DJ page visits are never counted, so their view numbers are too low
- Where: `src/pages/TeacherProfile.tsx:178` (dancer-person) - CONFIRMED
- What the person sees: A teacher or DJ who looks at their view total sees only taps on cards elsewhere, never the people who opened their page from a shared link or Google.
- How it happens: A DJ shares /djs/<slug> on Instagram and 200 people open it. No view is recorded, because only the dancer page records a visit on open.
- Proof: emitProfileView(.., 'profile-page') appears only at DancerProfile.tsx:152. TeacherProfile.tsx and DJProfile.tsx render RestoreDancerPage through their restore branches with no emit. A read-only query of profile_view_events for 30 days shows 480 dancer profile-page rows and none for teacher or dj. Tracking is enabled by default.
- Long-term fix: Root cause is that the emit lives in one page component instead of the shared person page. Put a useProfilePageView(profileId, type) hook in the shared restore page and use it in every non-restore profile route, including organiser, vendor and videographer pages, which also lack it (VendorDetail emits only for linked persons). Guard: a test or script that walks the profile routes and fails when one does not call the hook.

### B73 Winner is told the night 'just filled' when it was removed for another reason
- Where: `src/pages/RaffleWin.tsx:182` (raffle) - CONFIRMED
- What the person sees: A wrong reason is shown after filling in the whole profile, so the dancer thinks they lost a race for the place.
- How it happens: Winner picks a night and completes the profile steps. The page re-reads the open nights, and the picked night is missing because the new details linked them to that organiser's past events, or the night closed or was cancelled. The page still says '<event> on <date> just filled. Pick another night.' Role rules would cause the same, but no open night has one today. When the lock itself refuses for having been before, the page says nothing on purpose (an owner decision), so the two paths disagree.
- Proof: Checked origin/main RaffleWin.tsx reloadAfterProfile: if the chosen night is missing from the re-read list it always shows '<title> on <date> just filled. Pick another night.'. The code's own comment says the re-read exists because onboarding can newly link 'been to' events, and the dance role saved in the profile can also remove a night, so the stated reason can be false.
- Long-term fix: Use neutral wording such as 'That night is not available for you any more. Pick another.' or reuse LOCK_LINES.night_not_open. Do not have the server name the 'been to' reason: model.ts records an owner decision that no sentence names it. If role is the cause, use LOCK_LINES.role_not_fit only when the client can prove it. Keep all refusal words in model.ts LOCK_LINES. Guard: test where the night vanishes for a non-capacity reason.

### B74 Sign-in page promises the prize link works until cancelled, but it ends after 60 days
- Where: `src/modules/raffle-win/screens/GateScreen.tsx:39` (raffle) - CONFIRMED
- What the person sees: A winner who believes the text and leaves it for later comes back to find the free place gone.
- How it happens: Winner opens the link signed out, reads 'Why sign in?', decides to wait, and returns after the link's end date. The claim answers link_expired. The live page then says 'This link can't be used', or 'This win has ended' where the expiry copy is on. In production raffle expiry is switched on and 16 wins already carry the note 'link expired'.
- Proof: raffle-win/screens/GateScreen.tsx:39 says 'This link works until an organiser cancels it'. The raffle_win_lock_v2 fixture answers link_expired when raffle_expiry_enabled = 1, and prod admin_app_settings has raffle_expiry_enabled = 1. StatusScreen has a 'This win has ended' screen for the 60 days.
- Long-term fix: Root cause: copy written before expiry was switched on and not tied to it. Say that the win runs out after 60 days (preferably the win's own end date if the gate can read it without signing in), using the same winExpiryOn source as model.ts, and search both repos, including WhatsApp templates, for the same promise. Guard: gate test with the expiry switch on that rejects 'until an organiser cancels'.

### B75 Fallback winners strip matches photos by first name, so it can show the wrong person's face
- Where: `src/lib/raffleBoard.ts:64` (raffle) - CONFIRMED
- What the person sees: A winner who shares a first name with another winner can appear with that other person's photo, and two different winners with the same name are merged into one.
- How it happens: A dancer who has entered opens an event page. The main winners strip is still loading or its read failed, so the older 'Recent winners' wall is used. Two recent winners are both called Maria, one with a night chip photo. The single 'Maria' shown takes the first photo found for that name, whichever Maria it belongs to. It only shows while the main strip is empty, loading or failed.
- Proof: src/lib/raffleBoard.ts:57-78 recentWinnersForWall takes photos from a separate map keyed by first name and dedupes by name. The RaffleWinner type now has avatarUrl, which the function ignores, and its comment saying top-level winners have no photo field is stale. So a winner's own photo can be missing, and two people with the same first name can collapse into one or swap photos. The wall shows only when joined and no latest-winners strip exists (RaffleBlock.tsx ~476).
- Long-term fix: Root cause: identity by first name. Build the wall from winners[] using each row's own avatarUrl and dedupe by profileSlug (fallback first name plus last initial), then delete the name-keyed photo map and stale comment. Check useWinnersStrip (raffleWinnersWall.ts) uses the same identity rule and share one mapping. Guard: unit test with two different 'Maria' winners and one winner who has only a top-level avatar.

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
