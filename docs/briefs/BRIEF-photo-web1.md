# BRIEF: photo nudge, Website job 1 of 3: the card and the five places it shows (J1 to J5)

Branch: `claude/photo-nudge` (exists; it already holds the prototype and the spec). Work on it and push to it. PR website#3572.
Model: opus. Never merge or approve. Stop after the push and report.
Size: 15 files, 1500 lines
Design: prototype/photo-nudge/spec/ (json per case: exact CSS, sizes and text at 390x844; build from these, match every visible detail; nothing may spill sideways at 320 wide)
Brief-version: 2

## What main lacks
- changes: the photo card -- grep: PhotoNudgeCard
- changes: the photo-only rule -- grep: photoDoorHref

## Read first
- `docs/briefs/FEATURE-photo-nudge.md` on branch `brief/photo-web`: journeys, screen x situation grid, decisions (owner approved), done sentences, failure list.
- `prototype/photo-nudge/INVENTORY.md`: what was drawn and the build notes for parts 2 and 3. Follow those notes.
- The files in `prototype/photo-nudge/` are today's files plus small edits. Merge `origin/main` first, then port the edits into the real files; do not overwrite newer code with the prototype copy. Never import from `prototype/`.

## Build (no switch; undo = revert)
1. One shared rule "profile incomplete and the only thing missing is the photo" in `src/lib/authRouting.ts`.
2. `photoNudge.ts` and `PhotoNudgeCard` (with its CSS and font) as real source files. "Not now" = 3 days on that phone, one site-wide cookie, cleared at sign-out.
3. Home: the card; today's thin line hidden while the card shows.
4. Event page: card under the going box, "I'm going" pop-up words, way back through `eventReturnBridgeHref` (none = today's pop-up, no card), "I'm going" remembered for 2 hours and only from the pop-up tap.
5. Tickets screen and the old /account/my-tickets box: the same card, no "Not now".
6. Locked tabs: the sheet with the card, padlocks on every /app screen, then the tapped tab opens after the save.

## Not in this job (jobs 2 and 3, same branch, later)
The photo screen's save and return behaviour, the other doors (J6), the counters, P580, the stop-emails page, the privacy sentence.
Write in your report exactly which address shape your buttons send to the photo screen, so job 2 can honour it.

## Rules
- Six situations for every screen touched (signed out, no signal, reload or back, second save, account type, not loaded) and the matching lines of the failure list: a test each.
- Do not edit `src/pages/AuthCallback.tsx` or `auth-otp-routing.ts` (another job owns them).
- Run only your own tests plus typecheck.

## Files
src/lib/authRouting.ts
src/modules/dancer-app/screens/photo/photoNudge.ts
src/modules/dancer-app/screens/photo/PhotoNudgeCard.tsx
src/modules/dancer-app/screens/photo/photoNudgeCard.css
src/modules/dancer-app/screens/home/HomeScreen.tsx
src/modules/dancer-app/screens/home/poster/PosterHome.tsx
src/modules/dancer-app/screens/home/poster/PosterHomePlain.tsx
src/modules/dancer-app/screens/tickets/TicketsScreen.tsx
src/modules/dancer-app/shell/DancerAppShell.tsx
src/modules/dancer-app/shell/profileSheet.tsx
src/modules/event-page/bento/blocks/RsvpBlock.tsx
src/modules/event-page/bento/blocks/GoingProfilePrompt.tsx
tests for the above

## Six situations
- Signed out: no card, no padlock change; the event page keeps today's sign-in pop-up.
- No signal: the card reads only the profile the screen already loads; a failed load shows today's screen, no card.
- Reload or Back: "Not now" stays hidden 3 days after reload; Back from the photo screen returns to the screen the door was on, never a locked tab.
- Second save: a second "I'm going" tap or double tap on "Add my photo" adds one going entry and one navigation, never two.
- Account type: only a dancer profile missing just the photo sees the card; organiser-only, archived, view-only or no profile see today's screens.
- Off or not loaded: while the profile or the person's state is loading there is no card and no flash of other asks.
