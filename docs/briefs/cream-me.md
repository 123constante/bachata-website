# Brief: Dancer Me screen in the cream look (release 1)
Brief-version: 2
Branch: claude/cream-me
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 7 files, 500 lines
Design: https://claude.ai/artifact/Cd8aP5tLxTAmE7rQ2SbJLB (repo copy: prototype/dancers-cream/ on origin/claude/dancers-cream-draw)

## Goal
The Me screen, its Settings page, linked accounts, feedback and install screens look like the approved cream mockup.

## What main lacks
- One Settings row on Me, a Settings page and the Look-then-send public page block -- grep: screens/cream/me.css

## Files
- src/modules/dancer-app/screens/me/MeScreen.tsx
- src/modules/dancer-app/screens/me/model.ts
- src/modules/dancer-app/screens/me/ui.tsx
- src/modules/dancer-app/screens/me/posterMe.css
- src/modules/dancer-app/screens/me/__tests__/posterMe.test.tsx
- src/modules/dancer-app/screens/cream/Me.tsx (new)
- src/modules/dancer-app/screens/cream/me.css (new)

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
1. Take Me.tsx, parts.tsx and cream.css from the draw branch into src/modules/dancer-app/screens/cream/ byte for byte (other jobs add parts.tsx and cream.css too).
2. Wire to existing data: card, strength percent and next line from the server numbers as today, no visit numbers; the action button keeps asking for the next extra; hidden profile, no profile and account mismatch keep their live way out.
3. Settings rows keep the list and order of meSettingsRows. Feedback, linked accounts and share (no share support = copy link) keep their calls, limits and wording; feedback text is kept on every failure; unlink asks first.
4. Do not change the shell tab bar; the mockup tabs stand for the real one.

## Do NOT touch
EventCalendar.tsx, calendar/*, useCalendarEvents.tsx, src/components/ui/dialog.tsx, supabase/**, migrations, workflows, src/modules/raffle-win/**, .env*. Do not edit the onboarding/, photo/ or setup-profile files.

## Prototype checklist
- [ ] Me badge, strength, next line, main button
- [ ] See my public page
- [ ] Share my page
- [ ] Edit my profile
- [ ] Linked accounts: send, check, unlink
- [ ] One Settings row, Settings page with Back
- [ ] Feedback sheet and send
- [ ] Install page
- [ ] Hidden profile: Open account settings
End the PR body with a tap table (button | destination | prototype/OLD); any OLD row = not done.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: the sign-in way of today, back to Me.
- No signal: standard error with retry; feedback and email text stay in the boxes.
- Reload or Back: Back from Settings and sub-pages returns to Me; reload shows Me again.
- Second save: Send and Unlink locked while in flight.
- Account type: same look; other-role rows come from meSettingsRows as today.
- Off or not loaded: existing flags keep hiding what they hide; loading and failed read use the standard states.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; every changed screen compared with its spec case at 390x844; last commit subject ends with the [worker-done ...] marker.
