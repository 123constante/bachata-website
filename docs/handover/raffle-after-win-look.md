# Raffle after-win screens, drawn look: handover (2026-12-25)

Branch: claude/raffle-after-win-look. Code head: f7f6296. No PR yet: this worker was told plain git only, so it could not open one.

## Needs a decision before merge
`dancer-area-isolation` (unit-tests.yml) goes RED on this branch: 2 violations, rule (a), for
RaffleEntryDialog.tsx and its pool test. The brief puts them in the same PR as dancer-app files.
Either the orchestrator adds both paths as a seam, or the already_in fix moves to its own PR.

## Report
- CSS: raffleTimeline.css on main defines rtl-d, rtl-cc and rtl-pa and is identical to the drawing's.
- Fonts: CantCome loads Bricolage itself. PickAgainCard did not (nor in the drawing, whose pictures show a fallback font). It does now.
- At 320 the dashboard padding split "Wednesday" mid-word on the pick-again card. Its h1 size is now min(52px, 17vw - 15px).
- raffleNightCards.css is still imported but nothing uses its classes now. The drawing kept it; a later tidy can delete it.
- No test or spec outside the drawing's test file looked for the old words of these screens.

## Gates
- tsc --noEmit: 0 errors. eslint: 1 error, RaffleEntryDialog.tsx:174 (phaseRef during render), not a line this branch changed.
- test:unit (run on 80e2934): 17 failed, 43179 passed. The same 5 files fail 17 on a clean origin/main.
- vitest for dancer-app home re-run on the code head: 521 passed. knip and mojibake: pass.

## PR body (paste as is)

## Summary
- "I can't come" and "Pick again" screens in the approved Timeline look. A lost reply now says "We could not check if that saved."
- An already_in raffle join no longer forgets the entry remembered on the phone.
- dancer-area-isolation is red: the brief mixes a dialog fix outside the dancer app into this PR. Needs a seam entry or a split.

## Verified on real data
- Shapes surveyed: raffle_wins counts by state, night and pick-again link (read-only): contacted without night 205, cancelled 48, no_show 28, released 18, locked 16, attended 2.
- Checks run: vitest (new already_in test failed before the fix), tsc 0 errors, knip, mojibake; 17 unit failures also on main.
- NOT verified: no signed-in walk against production data; raffle_my_wins_v1 replies were mocked.

## Phone QA
- Sizes checked: 390x844 and 320x844, local dev server with a mocked backend.
- Walked: ask, no reply, server refusal, night passed, pick-again after cancel and after giving back; no sideways spill.
- Not verified: real phone, Vercel preview, checked-in and already-used screens in the browser, entry dialog in the browser.

Preview: not looked up (api.vercel.com is blocked in the worker sandbox).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiBykgjyt4eBPMe4pPf
