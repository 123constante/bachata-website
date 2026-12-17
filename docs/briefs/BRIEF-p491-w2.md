# P491 W2: "Set up my profile" first screens on /finish-profile

Size: 5 files 400 lines
Branch: `claude/p491-setup-web` (all P491 website slices go on this ONE branch, one PR #3472; do not merge).
Design: https://claude.ai/artifact/E4rSfz7KBcBLn9HXvvektc
Build from: `docs/design/setup-profile/SPEC.md` (already on the branch). CSS, markup and text verbatim.
Never run `gh api`. Read this brief with `git fetch origin brief/p491-setup-web && git show FETCH_HEAD:docs/briefs/BRIEF-p491-w2.md`.

## Inventory first
Before code, write `docs/design/setup-profile/INVENTORY.md`: every element and text of the SPEC.md
screens listed below, one row each, with where you built it. End with a coverage count (built / total).

## Screens in this slice
Welcome back (restore), Never had a profile (create), Sent here by a locked page, After the tap,
The tap failed, We need to check it with them (contact), Account set to be deleted, Checking, Check failed.
NOT in this slice: the question screens, You're in, prompt cards (W3 to W5).

## When they show
- Only on `/finish-profile`, only when `finishScreenMode(completion)` is `no_profile`. Every other status
  keeps today's screen, unchanged (including a half-done profile).
- Then call `checkSetupProfile()` (`src/modules/setup-profile/setupProfileApi.ts`, read only):
  - loading: Checking. Error: Check failed ("Try again" re-runs the check).
  - `restore`: Welcome back. `create`: Never had a profile.
  - `contact`: the contact screen (button = `NO_PROFILE_CONTACT_URL`, new tab).
  - `self_delete`: the delete screen (button links to `ACCOUNT_SETTINGS_PATH`).
  - `ready`: the client cache is stale. Invalidate (`invalidateMyPersonaCaches`), refetch completion, let
    today's screen take over. No loop if completion still says `no_profile`: show Check failed.
- No feature switch.

## The tap
"Set up my profile" calls `runSetupProfile(queryClient)`. One tap only: busy button "Setting up&hellip;",
disabled; links stay. Error: the "tap failed" screen, button works again. Answer `contact` or `self_delete`:
show that screen. Answer `restore`, `create` or `ready`: set `sessionStorage['setup-profile:started'] = '1'`
(wrapped in try/catch), refetch completion and let today's flow continue. W3 will read that marker to show the
poster question screens and resume at the first missing question, so keep the hand-over in one place.

## Words that depend on data
- Restore lead: "Your old details are still here. N quick questions." N = `missing.length`;
  1 = "1 quick question."; 0 = only the first sentence. "Your profile will show on the site again." (restore only).
- Create lead: "4 quick questions: name, city, dance role and a photo." built from `missing`
  (count and names follow the list).
- Name and photo (restore): read the own `dancer_profiles` row by the answer's `profileId`
  (`first_name, avatar_url`); fall back to the auth user metadata; else no name: headline "Good to see you",
  ring shows the wave emoji. A failed name read never blocks the screen.
- "{email} &middot; Not you? Sign out": use `useSignOutToHome`; on 'failed' show `SIGN_OUT_FAILED`.
  A long email truncates, never wraps the page sideways at 360px.

## Leaving
- Not gated: "Not now" = today's `skip` (`skipFinishProfileForSession`, then go to returnTo).
- Gated (`isDancerGatedTarget(returnTo)`): no "Not now" on any of these screens; "Back to the calendar" (to `/`)
  instead. Lead on Welcome: for `/account/o...` or `claim=1` "Set up your profile first, then your organiser page.",
  other account pages "Set up your profile first, then your account page."
- "Account settings" = `ACCOUNT_SETTINGS_PATH` (not on the delete screen, its button is that).

## Chrome
These screens draw NO top nav, NO logo bar, NO focus header, NO header spacer, NO footer and no card around
them: full-height poster page (SPEC `.ph` without the rounded corners, shadow or fixed 780px height).
`src/components/AppChrome.tsx` draws FocusHeader + spacer for `/finish-profile`: skip both only when these
screens are the ones showing (the profile gate value is `loading` or `no_profile`; the other states keep it).
Do not let the header flash before the gate answers on the no-profile path. Today's screens keep their chrome.

## Code
- New: `src/modules/setup-profile/SetupProfileScreens.tsx` + `setupProfile.css` (scoped under one root class).
  Lazy-load from FinishProfile so the page's first-load chunk does not grow.
- Do not use the dancer-app `PosterFrame` (its CSS is scoped to `.dancer-app` and its counter is fixed at 9).
  Fonts: reuse `posterFonts.css` as `src/pages/authPoster.css` does.
- Explicit px sizes (the site root font is about 13.5px on phones). HTML entities in JSX.
- `FinishProfile.tsx` renders the new screens for `no_profile`; delete the old WhatsApp-only branch there.
  Other places that use `NO_PROFILE_TEXT` stay as they are.

## Tests
One table test: each dry-run outcome x gated/not gated, plus check error, tap error, double tap, contact
answer from the tap, restore with no name. Existing tests that assert the old no-profile block on
`/finish-profile` are updated to the new screens (those edits do not count against the file cap).
Run the lint chain, unit tests, the e2e specs that touch `/finish-profile`, and every step of the CI jobs
that apply. If the dancer-area isolation check or a perf budget fails, say so in the handover with the output.

Handover: `docs/handover/p491-w2.md`, 15 lines max, with "Not verified".
