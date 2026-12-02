# Handover: sign-in polish (dt_0c7afa742fef)

Branch `claude/signin-polish`, brief `docs/briefs/BRIEF-signin-polish.md` (branch `brief/signin-polish`).

## Done
- FIT: /auth top block tightened (pt-4, space-y-3, logo w-14 = 56px, gap-1). The focus bar (`FocusHeader`) hides its small logo on `/auth` only and keeps "Not now"; other focus pages keep the logo.
- COLOUR: role step uses no `--gold`/`--btn`. Selected card: 1px #ffa600 border, #121212 bg, neutral #212121 icon tile with white icon, #ffa600 tick box with black check. Unselected border #333. Focus outline #ffa600. Cards are min-h 56px, with a one-line (truncated) description. Primary buttons (Continue, Email me a link, the active tab) are amber #ffa600 with black text. The amber callback notice is unchanged.
- INPUTS: email and first-name inputs are 16px (`text-[16px] md:text-[16px]`), 48px tall, 10px radius; labels 14px; the CityPicker trigger is 48px/16px.
- KEEP DIGITS: a wrong code keeps the typed digits, red slots (#f26b6b), and the existing message; editing clears the error. Expiry, a landed resend and the raffle neon screen still clear the code.
- STILL SENDING: `useStillSending` (exported from MagicLinkConfirmation.tsx, 3000ms, timer cleared on change and unmount) drives "Still sending&hellip;" on Email me a sign-in link, Email me a link and Send a new code.
- PREFILL: `auth_last_email` fills the sign-in and sign-up email field once, deferred a tick so AuthFormProvider's own restore goes first. Never over a typed or restored value, never on the raffle neon screen, and a storage throw leaves the field empty.
- Tests: new file `tests/client/authSigninPolish.test.tsx` (12 tests; 9 fail on the unfixed code, and the 3 that pass there are guards). `AuthCodeStep.test.tsx`'s retype helper now clears the box first, because a wrong code stays in it.

## Browser walk (dev server, dummy Supabase env, 390x844 and 360x740)
- Sign-up step 1: Continue's bottom edge is at 702px (390x844) and 701px (360x740), so all content shows without scrolling.
- The document still scrolls by an EMPTY 60px. The cause is the shared GlobalLayout `min-h-screen` sitting under the 60px header spacer. It happens on every page and lies outside this brief's 5 files, so it is not changed here.
- Sign-in: the input computes to 16px and 48px tall.

## Left / next
- Optional follow-up: make GlobalLayout's focus-mode wrapper `min-h-[calc(100dvh-60px)]` to remove the empty 60px scroll. It is shared layout, so it needs its own PR.
- PR not opened from this worker: the routine forbids `gh api`. Open it from `claude/signin-polish` with the PR body below (both PR-body checks exit 0 on it).

## PR body (checked: check-pr-real-data-verified and check-pr-phone-qa both exit 0)

## Summary
Sign-in polish per `docs/briefs/BRIEF-signin-polish.md`. Sign-up step 1 now fits one phone screen. Role cards are calm amber (no `--gold`/`--btn`), and the primary buttons are amber with black text. Inputs are 16px and 48px tall. A wrong code keeps its digits. A send pending over 3s says "Still sending…". The email field starts with `auth_last_email`. No flag, no raffle neon change, the sign-up order is unchanged.

Files (5 code/test files, about 360 lines): `src/pages/Auth.tsx`, `src/components/MagicLinkConfirmation.tsx`, `src/components/layout/FocusHeader.tsx` (no logo on /auth only, "Not now" kept), `src/pages/__tests__/AuthCodeStep.test.tsx` (the retype helper clears the kept digits), `tests/client/authSigninPolish.test.tsx` (new). There is also a handover doc.

Preview: the Vercel preview for branch `claude/signin-polish` (the URL is in the Vercel check on this PR).

## Verified on real data
- Shapes surveyed: none needed. These screens read no rows (the email comes from the browser's localStorage, the roles are a fixed list of 4). Browser shapes tested: saved email present / absent / a typed value restored / storage throwing; codes wrong / right / run out / resent.
- Checks run: 12 new tests, 9 of which fail on the unfixed code (the other 3 are guards); 29 auth/neon/MagicLinkConfirmation test files (545 tests) pass; `tsc --noEmit` shows 0 errors; eslint on the touched files shows no new findings versus main; check:mojibake passes; check:dancer-area-isolation passes; auth.today regression passes.
- NOT verified: the full `npm run pre-ship` and the full unit suite (pre-ship stopped at a 580s local timeout while in the unit suite, after every guard self-test before it passed). CI checks on this PR were not watched. No Ricky phone test yet.

## Phone QA
- Sizes checked: 390x844 and 360x740 (Playwright Chromium, local dev server, dummy Supabase env)
- Walked: sign-up step 1 (Continue's bottom edge at 702px on 390x844 and 701px on 360x740, so all content shows without scrolling; no focus-bar logo; amber selected card), and sign-in (the email input computes to 16px and 48px tall).
- Not verified: the document still scrolls by an empty 60px from the shared GlobalLayout `min-h-screen` under the header spacer. That is on every page and outside this brief's files, so it is left for a follow-up. The details and email steps were not screenshotted. No real iOS Safari zoom test.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiD8JQzgMXTaQFS6PGn

## Gate lines
- tsc run on 3d1b60b: 0 errors in branch files.
- prepush-check.mjs does not exist here; the PR body labels were checked by hand and by both scripts. There are no migrations, Undo SQL or new entry-point scripts.
- No /code-review round: this is not a risky class (no saves, uploads, routing or cache changes).
