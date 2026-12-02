# HANDOVER — signin-fit (dt_8755c3628c8c)

Branch `claude/signin-fit` (from main 1379e38). Brief: `brief/signin-fit:docs/briefs/BRIEF-signin-polish-fit.md`. Inventory: `docs/briefs/INVENTORY-signin-fit.md`.

**PR NOT OPENED by the worker**: the dispatch forbids `gh api` and the harness refuses `gh pr`; the GitHub MCP connector failed to connect. Needs orchestrator/owner: open a PR from `claude/signin-fit` into `main` with the body below.
**Preview URL**: needs owner: Vercel API (api.vercel.com) is refused by this session's egress proxy, so the preview URL could not be read. It is on the branch's Vercel check.

## PR title
fix(auth): sign-up step 1 fits 390x640 - one-line role list, 40px logo, no step-1 subtitle

## PR body
Follow-up to #2707 (brief BRIEF-signin-polish-fit). Step 1 "What do you do?" now fits a 390x640 viewport with Continue visible, no scrolling to reach it.

- Role cards: one line (icon 32px, title, tick), `min-h-[48px]`, gap 8px; the description line is removed and kept as the button's `title` + `aria-description`. 4 roles in SIGNUP_ROLE_OPTIONS, so a one-column list (grid rule is for 5+).
- Logo on /auth: `w-[40px] h-[40px]` (explicit px; `w-10` rendered 34px under the 13.57px phone root font).
- "Three quick steps, then we email you a code." hidden on step 1 only; steps 2/3 and sign-in keep their subtitle.
- Page vertical padding `pt-[12px] pb-[12px]`; card padding already 12px. Continue stays non-sticky, 48px, directly under the roles.
- No colour changes. FocusHeader untouched.

Arithmetic at 390x640 (measured in Chromium): header 60 + pad 12 + logo 40 + 3.4 + title 23.75 + 10.2 + tabs 50.8 + 10.2 + progress 25.4 + 10.2 + card edge 13 + card title 50.4 + 12 + roles (4x48 + 3x8 = 216) + 12 + Continue 48 => Continue bottom 597.3, card bottom 610.3 <= 640.

Tests: new `tests/client/authSigninFit.test.tsx`; `authSigninPolish.test.tsx` assertions updated for the 48px card and 40px logo; `tests/regression/today` auth snapshot updated (role names without descriptions, no step-1 subtitle; the "link sent" entries were already stale on main since #2707 added the logo there).

## Verified on real data
- Shapes surveyed: SIGNUP_ROLE_OPTIONS is a code constant (4 roles: dancer, organiser, teacher, dj); step 1 reads no database rows, so no Supabase survey applies.
- Checks run: vitest auth suites + regression snapshot (7 files, 87 tests pass); npx tsc --noEmit -p . (0 errors); npm run check:mojibake (clean); npm run lint chain 32/36 green, 4 red links (check:onboarding-write-doors, check:no-social-word, lint:architecture, check:rpc-typing) all in files this PR does not touch, pre-existing on main.
- NOT verified: owner Android phone; Vercel preview (API blocked here); PR checks on GitHub (PR not opened by the worker).

## Phone QA
- Sizes checked: 390x844 and 390x700 and 390x640 in Chromium against react-router dev; Continue bottom at 597px on all three.
- Walked: /auth?mode=signup step 1 (all 4 roles one line, Continue above the fold), Continue to step 2 (layout unchanged apart from the 40px logo and 12px top padding).
- Not verified: step 3 code screen in a browser (no live Supabase in the sandbox); real Android Chrome with address bar.

Head SHA, tsc line and PR status are in the final worker report.

tsc run on 6a808ec: 0 errors in branch files (whole project 0).
