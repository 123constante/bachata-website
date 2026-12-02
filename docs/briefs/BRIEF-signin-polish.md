# BRIEF: sign-in polish (fit one screen, calm colours, small fixes)

Repo: Website. Branch: claude/signin-polish. One PR. No new switch.
Size: 5 files, 300 lines max (Auth.tsx, MagicLinkConfirmation.tsx, 2-3 test files).
Design: dark only, no light theme. Reference prototype https://claude.ai/artifact/AB7LxKk4xq9guXLKBizC11 (saved copy: C:/Users/ecual/.claude/projects/C--dev-Website/75057e29-9744-45cb-ac53-1d97b33c28d5/tool-results/artifact-4a4b9864-1796171453-8e60.html, 97 KB: grep it, read slices). Do NOT use the neon prototype F7fJaTA4XPVc98tVxfFnGs. Owner saw the live Create account step 1 on a phone and said: "Should all fit without scrolling and its wrong colour and ugly ux".
Tokens (dark): bg #000, card #121212, fg #fff, muted #ababab, secondary #212121, line #333, field #4d4d4d, primary amber #ffa600 with BLACK text, error #f26b6b. Inter font. Inputs 48px min-height, 16px font, 10px radius. Tabs pill 44px. Role card 64px min, 36px icon tile, 22px tick box. Buttons 48px pill.

## Problem
The normal /auth page (Auth.tsx from ~line 569, mode signup step 1 "What do you do?") does not fit 390x844: the header logo + "Not now" (FocusHeader), a 96px logo, title, sub line, tabs, progress and 3 tall role cards push Continue below the fold. The selected role card is orange (outline, icon, tick) and reads as loud, not calm. Small friction: inputs under 16px zoom on iOS, a wrong code clears the typed digits, a slow send shows no feedback, the email field starts empty although `auth_last_email` is already saved (Auth.tsx ~340).

## Change
1. FIT: step 1 (header, logo, title, sub, tabs, progress, 3 role cards, Continue button) fits 390x844 with NO page scroll, and also 360x740 if it can. Shrink the page logo to ~56-64px (prototype .brand.sm), drop the duplicate small header logo/name on /auth only (keep "Not now" if the flow already shows it via lib/focusMode; do not break other pages that use FocusHeader), tighten spacing (pt-4, space-y-3), role card min-height 56px with one-line description. Other steps (details, email, code, sign-in tab) keep their content but get the same tighter top block.
2. COLOUR: role step stops using the orange `--gold`/`--btn` tokens. Selected card: border #ffa600 at 1px, bg #121212, icon tile neutral (#212121, white icon), tick box filled #ffa600 with black check. Unselected: border #333. Same calm treatment for focus rings. Primary buttons amber with black text per the prototype. Amber warn note at ~line 649 stays amber-tinted.
3. INPUTS: every input/textarea/select on the /auth page is font-size 16px (use explicit px, the site shrinks rem on phones), min-height 48px, 10px radius, labels 14px.
4. KEEP DIGITS: in MagicLinkConfirmation.tsx a wrong code (~line 179 `setCode('')`) keeps the typed digits, shows the red error state on the slots and the existing message; typing or editing clears the error. Resend and expiry still clear the code as today.
5. STILL SENDING: when "Send my code" / "Resend" / "Send a new code" has been pending more than 3 seconds, the button text becomes "Still sending\u2026" (use the &hellip; entity in JSX) and stays disabled; under 3s it shows "Sending\u2026" as today. Clean up the timer on unmount.
6. PREFILL: the email field on the sign-in tab and the sign-up email step starts with localStorage `auth_last_email` when present (wrapped in try/catch, empty when unavailable). Never overwrite what the person already typed. Do not prefill on the raffle neon screen.
7. Do NOT touch: raffle neon screens, onboarding after sign-in, flag files, sign-up order (role, details, email), redirects.

## Tests (must fail on unfixed code first)
- Role step: selected card has no `--gold` class/border, tick uses amber with black check; data-testid="signup-roles-step" still present.
- Wrong code keeps digits (value length unchanged after the failed verify) and shows the error; success path unchanged; resend clears.
- "Still sending" appears after 3s with fake timers, "Sending" before; timer cleared on unmount.
- Prefill: auth_last_email shown on sign-in tab and email step; typed value not overwritten; localStorage throwing does not crash.
- Fit check: unit test cannot measure pixels, so assert structural facts (logo class w-14/w-16, no FocusHeader logo on /auth, role card min-h-[56px]) and say "layout not measured" in the PR body. Do not claim a browser walk you did not do.
- Run existing Auth*.test.tsx in src/pages/__tests__, tests/client/AuthNeonRaffleOnly.test.tsx, neonAuthScreens.test.tsx, MagicLinkConfirmation tests.
- New test files go under tests/client/ (dancer-area-isolation guard rejects src/pages/__tests__ additions; lesson from #2703).

## Rules
HTML entities in JSX, not raw unicode punctuation. Source files over 2 KB via scripts/safe-edit.py / safe-write.py. Run the CI steps that apply (npm run test:unit for these files, lint, pre-ship incl. dancer-area isolation). Size cap 5 files / 400 lines; if more is needed, stop and say so in the PR body. PR body from ~/.claude/docs/pr-body-template.md with a "Verified on real data" block (honest "Not verified": layout fit not measured in a browser unless you did). Do not merge.
