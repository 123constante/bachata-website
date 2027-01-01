# Brief: Dancer extra questions and the You are in screen in the cream look (release 1)
Brief-version: 2
Branch: claude/cream-extras
Lane: careful, Opus. Repo 123constante/bachata-website. One PR.
Size: 6 files, 700 lines
Design: https://claude.ai/artifact/Cd8aP5tLxTAmE7rQ2SbJLB (repo copy: prototype/dancers-cream/ on origin/claude/dancers-cream-draw)

## Goal
The You&rsquo;re-in screen comes before the skippable extra questions, both in the approved cream look.

## What main lacks
- The cream extra question screens with outlined Skip left of Next -- grep: ExtraScreen

## Files
- src/modules/setup-profile/MoreQuestionsFlow.tsx
- src/modules/setup-profile/MoreQuestions.tsx
- src/modules/setup-profile/YoureIn.tsx
- src/modules/setup-profile/questionOrder.ts
- src/modules/setup-profile/setupProfile.css
- src/modules/setup-profile/__tests__/MoreQuestionsFlow.test.tsx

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
1. Take parts.tsx, cream.css and Signup.tsx from the draw branch into src/modules/dancer-app/screens/cream/ byte for byte (job cream-signup adds the same files).
2. Wire the You&rsquo;re-in part and ExtraScreen to existing data: confetti, "Your dancer profile", "Add more", quiet "Not now, go to Home" or "back to the event", organiser/teacher/DJ link. Find the live You&rsquo;re-in screen first (setup-profile or onboarding/neon) and name it in the PR body.
3. Extras come after You&rsquo;re-in, each skippable; a must skipped earlier is asked before You&rsquo;re-in. Keep the return path (event, checkout, claim, invite, teacher way in), country search, flags, all 183 languages and every save call.

## Do NOT touch
EventCalendar.tsx, calendar/*, useCalendarEvents.tsx, src/components/ui/dialog.tsx, supabase/**, migrations, workflows, src/modules/raffle-win/**, .env*. Do not edit the onboarding/ files, FaceUploader.tsx, the me/ or photo/ screens (other jobs).

## Prototype checklist
- [ ] Confetti and badge "Your dancer profile"
- [ ] Add more
- [ ] Not now, go to Home / back to the event
- [ ] Do you teach, DJ or run events?
- [ ] Extra screen: badge slot, Skip left of Next, Back, count
- [ ] Chips, search list, add/remove rows, text boxes
- [ ] Failed save: Try again and Skip
End the PR body with a tap table (button | destination | prototype/OLD); any OLD row = not done.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: sign-in, then back here, as today.
- No signal: typed value and ticks stay, "Try again" and Skip.
- Reload or Back: Back goes one question; check and report whether unsaved ticks survive reload.
- Second save: Next locked while saving.
- Account type: only the next step on the You are in screen differs.
- Off or not loaded: existing flags keep deciding; a failed read uses the standard state.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; every changed screen compared with its spec case at 390x844; last commit subject ends with the [worker-done ...] marker.
