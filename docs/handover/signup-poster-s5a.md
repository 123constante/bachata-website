# Handover: signup-poster S5a (name, city, lead, done) [dt_2f73baebedee]

Branch: `claude/signup-poster-s5a` (from main 2604591). Brief: brief/signup-poster-s5a docs/briefs/signup-poster-s5a.md (sha 4fc91a58).

## Done
- `PosterSteps.tsx` (new): PosterName, PosterCity, PosterLead, PosterDone.
- `OnboardingV3.tsx`: poster steps swapped in for name/city/lead (flag OFF keeps NameCard/CityCard/RoleCard); `endFlow` shows the finished screen after bio (saved or skipped) unless `?step=bio`; no confetti when poster.
- `posterSignup.css`: spec styles, Continue pinned at y=756 at 390x844 (Roles too).
- `tests/client/onboardingPosterSteps.test.tsx` (14 tests, the whole failure list).
- tsc run on the code commit d60d38c: 0 errors in branch files.

## Left / next steps
- No PR was opened: the dispatch forbids `gh api` and `gh pr` is refused in this session. Owner/orchestrator: open a PR from `claude/signup-poster-s5a` with the body below (both body checks exit 0 on it).
- Preview URL not fetched: api.vercel.com is blocked by this session's network policy (VERCEL_TOKEN present).
- `npm run lint`: 6 links red on main already (onboarding-write-doors, no-social-word, lint:architecture, rpc-typing, wallclock-brand, journey-grid); none touch this diff.
- INVENTORY GAP: admin app and public dancer page not inventoried (admin repo not attached).

## PR body (ready to paste)

## Summary
Sign-up redesign S5a, behind `flags.dancerSignupPoster`: poster versions of steps 2-4 (name, city, lead) in a new `PosterSteps.tsx`, plus the finished screen after the bio step. Flag OFF = today's flow exactly (tested).

- **Name**: one first-name field, saves `first_name` only (trimmed); a stored `display_name` is never sent, so never cleared. Enter submits.
- **City**: inline search over `search_cities_any_v1` (`p_query`, `p_limit: 5`, 300 ms debounce), rows as drawn. Saves `based_city_id`. A saved or picked city stays visible and picked even when the results do not carry it; typing never clears the pick. A failed search says so with a retry button (never "No match"). "No match" / "Not listed?" keep the `ADD_CITY_MESSAGE` WhatsApp link.
- **Lead**: Leader / Follower / Both mapped to `ROLE_CHOICES`; saves `dance_role`.
- **Errors**: a failed save shows the message (spec `.err`) and keeps what was typed or picked; disabled Continue shows the spec reason line.
- **Done**: bio saved or skipped -> "You're in! 🎉 / Welcome to the bachata scene. / Next: make your profile shine."; button runs today's `finishSetup` (keeps `returnTo`). No timer. Not shown for `?step=bio`. Reload after it resumes as `done` and leaves like today.
- **No confetti** on any step with the flag ON.
- **CSS** (all under `.poster-signup`, explicit px): counter `#6b645b`, mid bottom padding 4px, back glyph Arial 26px, Continue pinned at y=756 at 390x844 on name, city, lead, done AND Roles (Roles was at 471 before).
- Deviation, named: the Done button reads "Go to my Home" only when it goes Home; with an onward `returnTo` it uses today's `onboardingEndLabel` (repo rule: copy never says Home when it does not go there).

INVENTORY coverage: 16 of 16 Website items (steps.tsx + neon/NeonAuthSteps.tsx + YoureIn) covered or deliberately dropped by the brief (display-name field, YoureIn 2s timer). GAP: the admin app and the public dancer page were not inventoried (admin repo is not in this session).

## Verified on real data
- Shapes surveyed: prod read-only counts of dancer_profiles (338): 68 with no first name, 11 with an untrimmed first name, 102 with a display_name (must survive the name save), 56 with no city, 164 with no dance_role, roles only Leader 58 / Follower 85 / Lead and Follow 31 (no off-list values), 320 cities with 4 names over 24 chars (rows wrap).
- Checks run: tests/client/onboardingPosterSteps.test.tsx (14 tests: name/city/lead saves, display_name kept, kept pick, search failure + retry, first_name_required, city_required, invalid_role, rate limit, offline save, Back after a failed save, Done after skip and after save, no confetti, ?step=bio, flag OFF) plus all onboarding suites (208 pass); npx tsc --noEmit -p . 0 errors; npm run typecheck 0 errors; dancer-area isolation OK; check:mojibake clean; knip lists nothing in the branch files; npm run lint: 6 links red, all pre-existing on main and outside this diff (onboarding-write-doors, no-social-word, lint:architecture, rpc-typing, wallclock-brand, journey-grid).
- NOT verified: PR checks on GitHub (no PR opened from this session, see hand-off); a real signed-in account on a preview deploy; the Vercel preview URL (api.vercel.com blocked by the session network policy).
## Phone QA
- Sizes checked: 390x844 (Chromium, local Vite harness on the fake dancer backend, poster flags on).
- Walked: roles -> Continue at y=756; name empty (reason line); city list, pick Leeds then type "man" (Leeds stays picked), no match row, search failure + retry; lead; bio -> Skip -> Done with "Go to my Home"; no horizontal scroll, page height 844 on every step.
- Not verified: a real phone; iOS Safari keyboard over the pinned Continue; a preview deploy.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiDmqsm4oWkXvyCwFdU
