# P491 W3c: the "You're in" screen

Size: 4 files 400 lines (tests and docs not counted)
Branch: `claude/p491-setup-web` (all P491 website slices go on this ONE branch, one PR #3472; do not merge).
Design: https://claude.ai/artifact/E4rSfz7KBcBLn9HXvvektc (spec on the branch: `docs/design/setup-profile/SPEC.md`, screen "4. You're in": markup, text and CSS verbatim)
Never run `gh api`. Read this brief with `git fetch origin brief/p491-setup-web && git show FETCH_HEAD:docs/briefs/BRIEF-p491-w3c.md`.

## Files
`src/modules/setup-profile/YoureIn.tsx` (new), `setupProfile.css`, `src/pages/FinishProfile.tsx`,
`src/components/AppChrome.tsx`.

## Behaviour
- /finish-profile, marker set (`setupMarker.ts`) and profile COMPLETE: render `YoureIn` as a full page
  (no GlobalLayout). This covers both the last question saved and a restore with nothing missing.
  The poster questions must therefore not navigate away on done when the marker is set.
- Card: photo in `.ring` (first initial when none or it fails to load), first name, "City &middot; Role".
  Read the person's own row and city name with existing queries/helpers; no new RPC. While loading, or if a
  read fails, the screen and Carry on still show; leave out the missing part (no error, no dangling dot).
  A long name or city must not scroll sideways at 360px.
- "Carry on": clears the marker, then goes to `returnTo` (same `goBack` as today). One tap only.
  Browser Back from this screen must not return to a question.
- Reload or closed tab before Carry on: "You're in" again. After Carry on: today's `done` body.
- Without the marker nothing changes.
- Gated visits: the page they came from must open after Carry on without bouncing back (completion cache is
  fresh).
- `AppChrome`: no FocusHeader, no spacer and no flash on this screen too.

## Tests
Add to `src/pages/__tests__/FinishProfileNoProfile.test.tsx`: last save shows You're in; restore with nothing
missing shows it; Carry on clears the marker and navigates once; no marker = today's done body; failed row
read still shows Carry on.
Run the unit tests, `npx tsc`, knip and the lint chain; report any red with its output, and say whether each
red link is also red on `origin/main`.

Handover: `docs/handover/p491-w3c.md`, 15 lines max, with "Not verified".
