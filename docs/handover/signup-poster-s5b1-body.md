Sign-up poster S5b1: with `flags.dancerSignupPoster` ON, steps 5-7 (styles, years, partner and the partner sheet) match the frozen mockup and save exactly what today's cards save. Flag OFF = today's flow (tests prove it).

- Styles: pill chips from `FAVORITE_STYLE_OPTIONS`, saves `favorite_styles`; disabled Continue shows "Pick at least one style to continue."
- Years: full-width rows from `@/lib/yearsDancing` (`ladderRows`, same stored start year as `YearsLadder`); saves `dance_started_year` only; untouched or unchanged sends nothing; a stored year starts selected and scrolled into view; rows scroll above Continue at y=756.
- Partner: "Yes, I am" only selects; Continue with Yes opens the sheet; No saves `partnerDelta`.
- Sheet: Close keeps the draft and saves nothing; Save disabled with the spec reason until kind, role and years; Save sends `partnerDelta` and moves on; a failed save shows on the partner screen, Continue reopens the sheet filled in.
- Leftovers: Roles disabled Continue has `box-shadow: none`; city search Enter ignores IME composition.

Files: `OnboardingV3.tsx`, `PosterSteps.tsx`, `posterSignup.css`, `tests/client/onboardingPosterPicks.test.tsx` (+ handover docs).

Preview URL: not available from this session (needs owner: Vercel token); Vercel posts it on the PR.

## Verified on real data
- Shapes surveyed: prod read-only counts of dancing_role_details (337 rows): 275 with no styles, 8 with a style off the current list (shown and kept, as today's card), 275 with no start year, 0 years outside 1950..now, 9 started over 10 years ago (row scrolled into view), looking_for_partner 9 yes / 328 no / 0 null, 0 partner year ranges off the four presets, 1 yes-profile with a practice goal off the sheet list (kept in the draft and re-sent, as today), 0 off-list partner roles, 0 messages over 300 chars.
- Checks run: tests/client/onboardingPosterPicks.test.tsx (14 tests) and every onboarding suite (tests/client/onboarding* + screens/onboarding, all pass); npm run typecheck 0 errors; eslint on the touched files: no new findings (the remaining ones are on lines main already has); dancer-area isolation OK; check:mojibake clean; npm run lint: 6 links red, the same 6 red on main and none naming a branch file (onboarding-write-doors, no-social-word, lint:architecture, rpc-typing, wallclock-brand, journey-grid).
- NOT verified: PR checks on GitHub (no PR opened from this session); a real signed-in account on a preview deploy; the full unit suite (only onboarding suites run); knip (not run).
## Phone QA
- Sizes checked: 390x844 (Chromium, local Vite harness on the fake dancer backend, poster + gig-poster flags on).
- Walked: styles empty (reason line) then pick Zouk, Continue at y=756; years empty ("Pick one to continue."), list scrolled with Continue fixed at y=756, pick 12 years ago; partner Yes selects only, Continue opens the sheet (top y=60, Close at y=72, Save at y=756, reason line), fill Classes / Either / 2-5 / message, Save -> photo with the right partnerDelta; stored year reopened selected and in view; no horizontal scroll, page height 844 on every step.
- Not verified: a real phone; iOS Safari keyboard over the sheet's message field; a preview deploy.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiDXdrR8HDbwqWPion3
