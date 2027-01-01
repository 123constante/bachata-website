# Brief: Ask for a photo, or a new photo, at sign-in (release 2)
Brief-version: 2
Branch: claude/cream2-signin
Lane: careful, Opus. Repo 123constante/bachata-website. One PR.
Size: 14 files, 550 lines
Design: https://claude.ai/artifact/Cd8aP5tLxTAmE7rQ2SbJLB (repo copy: prototype/dancers-cream/ on origin/claude/dancers-cream-draw)

## Goal
At sign-in, a person with no profile photo must add one, and a person whose photo still has a background is asked once to take a new one. Behind a new switch, off by default.

## What main lacks
- No sign-in ask for a missing or background photo -- grep: my_photo_ask_v1

## Source of truth (owner approved, FROZEN)
- git fetch origin claude/dancers-cream-draw && git checkout origin/claude/dancers-cream-draw -- prototype/dancers-cream (do not commit it).
- main.tsx demo states needphoto, usedup, redo, all built from screens/parts.tsx Message. Spec cases: spec/journey/no-photo-required-at-next-sign-in, no-tries-left-can-carry-on, old-photo-ask-has-not-now (.json + .png). Exact words, sizes, colours come from there, not from this text.
- The screen files are show-only: release 1 copied them to src/modules/dancer-app/screens/cream/. Reuse them byte for byte; extra CSS in your own file.
- Inventory first: before code, write docs/design/cream2-signin/INVENTORY.md listing every element of the three cases with a coverage count, and finish at full coverage.

## Database contract (built by branch claude/cream2-db in the admin repo, applied before this merges; call with rpcLoose)
- my_photo_ask_v1() -> {ask: 'add' | 'redo' | null}
- decline_my_photo_redo_v1() -> {ok}
- note_my_photo_background_v1(p_url, p_background) -> {ok}; p_background 'removed' | 'as-is'

## What to build
1. Record on upload, NOT behind the switch. FaceUploader send(photo) also passes 'removed' or 'as-is' (as-is = two failed removals and the original taken). Every send implementation (find them all: AvatarUpload, dancer-app useFaceSend, OldPhotoSheet) calls note_my_photo_background_v1 with the uploaded url before the url is handed on to be saved. A failed or missing note never blocks or fails the upload.
2. Switch signinPhotoAsk (VITE_ENABLE_SIGNIN_PHOTO_ASK) in src/lib/featureFlags.ts and scripts/flag-expiry.json, remove by 2027-01-16. It must not depend on resumeOnSignIn, which has its own expiry. Off = today exactly.
3. At /auth/callback (the one place every sign-in door ends), once per sign-in, ask my_photo_ask_v1. Read src/lib/resumeOnSignIn.ts and AuthCallback.tsx first. Slow, failed or null = today's landing.
4. 'add': the "Add your photo" screen, no "Not now", then the existing photo screen, then on to where they were heading. "My tickets" link as drawn.
5. 'redo': the "Take a new photo" screen. "Upload photo" goes to the photo step; "Not now" calls decline_my_photo_redo_v1 and carries on, also when that call fails (no dead end).
6. Daily tries used up, or the upload cannot go through (offline, fails): "Carry on" as drawn for usedup. The person goes on and is asked again next sign-in.
7. Never asked: askSkips(target) true (tickets, checkout, raffle, organiser, teacher and DJ pages, admin, claim, invite) for BOTH kinds, including today's bug where a photo-only resume still opens the photo screen when askSkips is true; setup tasks; a teacher or DJ whose own journey is due asks there; no profile row. 'add' wins over today's photo resume, and a person never sees two photo screens in one sign-in.
8. Trap: "Carry on" and "Not now" must never land on a page that sends them straight back (sendsUnfinishedBack in src/lib/accountRouting.ts). Check the dancer gate for a dancer with no photo.
9. readResume returns nothing for finished profiles, so this ask has its own read. Test both a first sign-in and a later one; a brand new sign-up keeps today's flow and is not asked twice.
10. OldPhotoSheet (admin-flagged photos) stays as today, but does not pop up in the same visit after one of these screens was shown.
11. Open problems P987 (wrong pick option swapped on "Move the photo"), P988 (no fallback for a broken photo in CreamMusts), P989 (day-limit button label): check each on main and fix if real, say which in the PR body.

## Files
- src/lib/signinPhotoAsk.ts (new) and its test
- src/pages/AuthCallback.tsx, src/lib/resumeOnSignIn.ts
- src/lib/featureFlags.ts, scripts/flag-expiry.json
- src/modules/dancer-app/screens/photo/** and the route file it needs
- src/components/profile/FaceUploader.tsx, AvatarUpload.tsx, OldPhotoSheet.tsx
- tests beside each

## Do NOT touch
EventCalendar.tsx, calendar/*, useCalendarEvents.tsx, src/components/ui/dialog.tsx, supabase/**, workflows, src/modules/raffle-win/**, src/lib/photoCutout.ts, public/photo-cutout/**, .env*. Run node scripts/check-dancer-area-isolation.mjs early. No migrations here.

## Prototype checklist
- [ ] Add your photo, Upload photo
- [ ] Add your photo, My tickets
- [ ] Add your photo tomorrow, Carry on
- [ ] Add your photo tomorrow, My tickets
- [ ] Take a new photo, Upload photo
- [ ] Take a new photo, Not now
End the PR body with a tap table (button | destination | prototype/OLD); any OLD row = not done.

## Six situations (build and test each; the reviewer ticks each)
- Signed out: sign-in, then the same rules apply.
- No signal: ask read fails = today's landing; on the photo step, Carry on.
- Reload or Back: no loop, no second ask in the same sign-in, old photo untouched.
- Second save: buttons locked while saving.
- Account type: same for dancer, teacher, DJ, organiser person; skips as item 7.
- Off or not loaded: switch off = today exactly; functions missing = today's landing.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; each of the three screens compared with its spec case at 390x844; nothing spills sideways at 320; last commit subject ends with the [worker-done ...] marker.
