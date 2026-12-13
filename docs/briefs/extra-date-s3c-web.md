# Brief: extra date S3c web-a: change venue, flyer and description before adding (flag organiserExtraDate, off)
Brief-version: 1
Branch: claude/extra-date-s3c-web
Lane: careful, Sonnet. Repo 123constante/bachata-website. Base main (S3a + S3b are merged, #3163). Open ONE PR.
Size: 4 files, 390 lines
Design: docs/design/extra-date/ on branch brief/extra-date-s3b (02-form-pre-filled, 03-price-change for the "changed" look). Copy sizes, colours and texts exactly (px, not rem). Write &middot; and &lsaquo; as HTML entities in JSX.

Never run `gh api` (it hangs on a permission prompt here). Read files with `git fetch origin <branch> && git show FETCH_HEAD:<path>`.

## Goal
On the "Add a date" form the organiser can change the venue, the flyer (and photos) and the description for that one date before tapping Add.

## What main lacks
- the Venue, Flyer and Description boxes on the form are read only -- grep: adf-venue

## Files
- src/modules/organiser/p3/v2/AddDateForm.tsx
- src/modules/organiser/p3/v2/addDate.css
- src/modules/organiser/p3/v2/__tests__/addDateForm.test.tsx
- one new small file beside them, only if AddDateForm would grow past a readable size

## What to build
0. First write the inventory INTO THE PR BODY (no extra file): every field, state and option of these three boxes and their sheets, each with file:line; report coverage (items covered / total) at the end.
1. The three boxes become buttons (at least 44px). Price box and session blocks stay read only (next slice).
2. Each opens the EXISTING sheet in night mode: `WhereSheet`, `FlyerSheet`, `AboutSheet` (p3/v2), `mode="night"`, `dateWords` = the form&rsquo;s chosen date. Do not copy or fork them. NightBody.tsx shows how each is wired and which override keys it writes (`venueOverridePatch`, cover image, gallery, description); use the same keys and shapes.
3. A sheet save changes ONLY the form&rsquo;s local override (nothing is sent; the event is not touched). Send it through the existing `addDateRequest({ override })`. Only changed keys go in; a value equal to the usual one sends nothing for that key.
4. A changed box shows the "changed" look from the mockup: primary-colour border and small label "Venue &middot; changed" (same for Flyer, Description). "Back to usual" inside each sheet (the `changed` / `onBack` props) removes that override.
5. The new date is pre-filled from the series usual values, as today. An untouched form sends exactly what main sends.
6. Typed input is never lost: the overrides survive every error state and the sign-in trip (sessionStorage beside the stored date, keyed by series; cleared on success and on Close). A changed date keeps the overrides.
7. Idempotency key: same key only while date AND overrides are unchanged; any change makes a new key.
8. Sheets open above the full-screen form. Phone back button closes the open sheet first, then the form, never the page. Closing a sheet must not close the form (the form pushes its own history entry: check V2Sheet and the inner sheets).

## Tests
Table-driven: each box untouched / changed / back to usual and the exact `addDateRequest` arguments; override survives a failed send and a remount from sessionStorage; new key after an override change; sheet close keeps the form open; flag off renders nothing.

## Do NOT touch
shared/addDate.ts rules (a small signature fix is allowed, say so), the three sheets (a small prop addition is allowed only if unavoidable, say so), the density-exempt calendar files, src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*.

## Done when
`npx tsc --noEmit -p tsconfig.app.json` shows no error in the branch files (the merge gate type-checks; CI does not). Walk at 390x844 with mocked or prod-shaped data; PR body keeps "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and gets "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); every CI step that applies is green, knip included; last commit subject ends with the [worker-done ...] marker.
