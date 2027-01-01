# Brief: Dancer sign-up questions in the cream look (release 1)
Brief-version: 2
Branch: claude/cream-signup
Lane: careful, Opus. Repo 123constante/bachata-website. One PR.
Size: 9 files, 900 lines
Design: https://claude.ai/artifact/Cd8aP5tLxTAmE7rQ2SbJLB (repo copy: prototype/dancers-cream/ on origin/claude/dancers-cream-draw)

## Goal
The live sign-up questions (v3 path, VITE_ENABLE_DANCER_ONBOARDING_V3), welcome back and load failure look and behave like the approved cream mockup.

## What main lacks
- The cream name-badge sign-up screens -- grep: screens/cream/Signup
- The badge that fills in per question on the v3 path -- grep: screens/cream/parts

## Files
- src/modules/dancer-app/screens/onboarding/OnboardingV3.tsx
- src/modules/dancer-app/screens/onboarding/PosterSteps.tsx
- src/modules/dancer-app/screens/onboarding/posterSignup.css
- src/modules/dancer-app/screens/onboarding/modelV3.ts
- src/modules/dancer-app/screens/onboarding/WelcomeBack.tsx
- src/modules/dancer-app/screens/onboarding/__tests__/onboardingV3.test.tsx
- src/modules/dancer-app/screens/cream/Signup.tsx (new)
- src/modules/dancer-app/screens/cream/parts.tsx (new)
- src/modules/dancer-app/screens/cream/cream.css (new)

## Source of truth (owner approved, FROZEN)
- Branch origin/claude/dancers-cream-draw holds prototype/dancers-cream/: screens/{Signup.tsx,Me.tsx,parts.tsx,cream.css}, main.tsx (wiring: order, reasons, demo states) and spec/journey/*.json + *.png (17 cases: exact text, boxes, fonts, colours at 390x844).
- Start with: git fetch origin claude/dancers-cream-draw && git checkout origin/claude/dancers-cream-draw -- prototype/dancers-cream
- The screen files are show-only. Copy the ones you need byte for byte into src/modules/dancer-app/screens/cream/. Do not rewrite them. Several jobs add the same files; identical content merges clean, so never edit them; extra CSS goes in your own css file. Do not commit the prototype folder.
- Real data and saves stay in the existing container files and are passed as props. Build from the spec, not from this text. The real site header and footer stay as today.
- States not drawn (loading, errors, offline) use the one standard design of the screen; no new test pages.
- Run node scripts/check-dancer-area-isolation.mjs early: it limits which files a dancer-area PR may touch.
- No new switch. Undo = revert the PR. HTML entities in JSX, px sizes. Nothing spills sideways at 320 wide. Typed input is never lost on any error.
- Where live code and mockup disagree on behaviour, keep live behaviour and say so in the PR body.

## What to build
1. Read main.tsx in the mockup, then the current v3 flow and the latest bodies of my_dancer_edit_v1 and save_my_dancer_profile_v2 (admin repo migrations, read only). Keep every RPC call, its delta and its error handling as they are.
2. Wire the question screens of Signup.tsx to existing data. Question order, counters ("1 of 7") and reasons under Continue follow main.tsx. No question removed. Only year answers say "years". Surname line: "You can hide it later in Edit my profile." The city "No match" message stays.
3. A top-left "Back" on every step after the first keeps the earlier answer; phone Back, reload and the side doors (?step=bio, ?r=, /finish-profile) keep working.
4. Photo step keeps the shared FaceUploader (another PR changes its insides; change only the frame and skin you pass). It stays a must: list in the PR body every path that lets a new dancer finish sign-up without a photo (open problem P945) and close those inside these files.
5. The You&rsquo;re-in screen and the extras belong to job cream-extras: keep handing over to them exactly as today. Other tests of these screens may be updated if they fail.

## Do NOT touch
EventCalendar.tsx, calendar/*, useCalendarEvents.tsx, src/components/ui/dialog.tsx, supabase/**, migrations, workflows, src/modules/raffle-win/**, .env*. Do not edit FaceUploader.tsx, src/modules/setup-profile/**, the me/ or photo/ screens (other jobs).

## Prototype checklist
- [ ] Badge with face, name and filling slot
- [ ] Top-left Back from step 2
- [ ] Count "n of 7"
- [ ] Continue and reason line
- [ ] City list, pick, Message us
- [ ] Lead/Follower/Both chips
- [ ] Country search with flags
- [ ] Year answers
- [ ] Partner and ideal partner
- [ ] Photo screen frame
- [ ] Welcome back: Carry on where I was
- [ ] Load failure: Try again, Back to the calendar
End the PR body with a tap table (button | destination | prototype/OLD); any OLD row = not done.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: sign-in, then back to the same step, as today.
- No signal: typed value stays, "Try again" and the WhatsApp help message.
- Reload or Back: one unsaved answer per step is kept (posterDraft); top-left Back goes one step back.
- Second save: button locked while saving.
- Account type: same look for all account types.
- Off or not loaded: v3 flag off shows the old cards unchanged; failed load shows the drawn retry screen.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; every changed screen compared with its spec case at 390x844; last commit subject ends with the [worker-done ...] marker.
