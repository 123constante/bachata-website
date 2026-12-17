# P491 W4a: "Set up my profile" card on the /app screens

Size: 5 files 250 lines
Branch: `claude/p491-setup-web` (all P491 website slices go on this ONE branch, one PR #3472; do not merge).
Design: https://claude.ai/artifact/E4rSfz7KBcBLn9HXvvektc
Build from: `docs/design/setup-profile/SPEC.md` (on the branch): screen "App home" (first card), `.card`, `.kick`, `.go`.
Never run `gh api`. Read this brief with `git fetch origin brief/p491-setup-web && git show FETCH_HEAD:docs/briefs/BRIEF-p491-w4a.md`.

## New shared card
`src/modules/setup-profile/SetupPromptCard.tsx` (styles under its own class in the module CSS, verbatim from SPEC,
explicit px): kicker "Your profile", title "Get your dancer card", button "Set up my profile". The button is a
plain link to `/finish-profile` using the existing `finishProfileHref` helper, returning to the current /app path.
Poster fonts load the same way the other `.spf` screens load them.

## Where (only error code `no_profile`; `profile_mismatch` keeps today's "Message us" unchanged)
All in `src/modules/dancer-app/screens/`:
1. `me/ui.tsx` `QueryGate`: the card replaces the message, art and Message us. Keep "Back to the Bachata Calendar website".
2. `home/HomeScreen.tsx`: card first, then the existing `ClaimCard` and `NoProfileWayOut`, unchanged.
3. `options/OptionsScreen.tsx`: card replaces message, art and Message us; keep `NoProfileWayOut`.
4. `page/PageScreen.tsx`: same as Options.
Never trap: every one of these still has its way out. No other state changes.
`rpc.ts` around line 254 already creates a missing profile silently when `VITE_ENABLE_BUYER_ONBOARDING` is on:
leave it, and test with it on.

## Tests
Update the screens' existing tests and add one table test: per screen, `no_profile` shows the card with the right
href; `profile_mismatch` and other errors are unchanged.
Run unit tests, `npx tsc`, `npx knip` and the lint chain; report any red with its output, and say for each red
lint link whether it is also red on origin/main. Onboarding screens are NOT in this slice.

Handover: `docs/handover/p491-w4a.md`, 15 lines max, with "Not verified".
