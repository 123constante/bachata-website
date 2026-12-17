# Handover: screen check, sign-in / ticket / Home cases (dt_dac208b8da89)

Branch `claude/screen-check-auth-tickets`. Brief: brief/screen-check-auth-tickets (v1).

## Per case (final run, both cases files, 390x844)

Tickets file (`scripts/screen-check.tickets.cases.mjs`):
- Ticket-option-3: match
- Ticket-option-3-big: match (QR placeholder excepted, fake data)
- Ticket-option-3-close: match (QR placeholder excepted)
- No-tickets: match
- Several-tickets: match (the first cold run showed 6 font-metric differences; every rerun matches)
- Night-over: match (owner-decision exceptions, unchanged)
- Refunded: match (owner-decision exceptions, unchanged)
- Ticket-loading: match. Cause of the 5 differences: the case's `mini` anchor found nothing on a loading screen, Playwright waited 30 s, so the slow line replaced the loading line before the compare. Anchors removed (also on Ticket-slow).
- Ticket-slow: match
- Ticket-offline: match
- Ticket-signed-out: NOW REACHED (signedOut case through /app/tickets -> /auth?returnTo=/app/tickets). App change: poster sign-in shows "Your tickets / Sign in with the email you bought with." for that returnTo. 2 differences left: the Terms line (see Needs owner).
- Home-error: match. The 3 icon-only `a.da-tap` extras excepted (owner 2026-12-17, tabs stay). The old exceptions named `a.da-tap "Home"` etc., which never matched the textless label. The existing `button.go "Try again"` y exception (follows the tabs) kept.
- Locked: NOW REACHED (signed out, code step stored with 3 wrong tries). Match.

Auth file (`scripts/screen-check.auth.cases.mjs`):
- Email-first, Code, Wrong-code, Too-many-sends, Sending, Invite-only: 2 differences each, the Terms line only (see Needs owner).
- Code-expired: match
- Signed-out: NOW REACHED (signed out on /app/welcome -> /auth?returnTo=/app/welcome); "Sign in again / Your saved answers are safe." added. 2 differences left: the Terms line.
- Bad-link: NOW REACHED (signed in, Home's "Add" path /app/welcome?step=bio, bad link, Finish). Excepted: typed bio text (fake data, never collected) and the owner-chosen back arrow. 1 difference left: error line margin `6px 0 12px` (spec) vs `0 0 12px` -- in the onboarding screens (PosterSteps/posterSignup.css), which another worker owns; not changed.

## Needs the owner
1. **Terms line (9 cases).** The mockup draws "By continuing you accept our Terms and Privacy." as plain text; the app links Terms and Privacy (target _blank). The comparer reads each element's own text, so linked words read as missing. Matching means removing the legal links from the consent line; not done without an owner decision. If kept, an owner-decision exception would close all 9.
2. **Bad-link error margin** (onboarding file, other worker).
3. "Sign in again" shows for ANY signed-out visit to /app/welcome, including someone who never started (the guard cannot tell them apart).

## Verified on real data
- Shapes surveyed: none in prod (brief forbids prod reads); fake-data cases only.
- Checks run: npm run typecheck (0), tsc on branch files 0 errors, check:mojibake clean, vitest src/pages + src/components/__tests__ + new posterSigninIntro test (1426 + 13 pass), both cases files run in full.
- NOT verified: real accounts; CI on the PR.

## Phone QA
- Sizes checked: 390x844 (screen-check screenshots).
- Walked: Ticket-signed-out, Signed-out, Locked, Bad-link, Ticket-loading, Home-error.
- Not verified: a real phone; Vercel preview.

tsc run on 8b8c5d5: 0 errors in branch files.
INVENTORY.md kept local (scratchpad), not committed. PR: not opened from this session (gh api / gh pr are forbidden by the dispatch); the branch is pushed for the orchestrator.
Minutes spent: ~30. Redos: 2 (Bad-link reach: in-flow mark attempt, then ?step=bio).
