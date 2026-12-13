# Handover: extra date S3c web-a (change venue, flyer, description before adding)

Branch `claude/extra-date-s3c-web`. No PR opened by the worker (`gh pr` is refused here): open it from this branch and paste the body below.

## PR body

Extra date S3c web-a: on the "Add a date" form the venue, flyer (and photos) and description boxes are buttons that open the existing night-mode `WhereSheet`, `FlyerSheet`, `AboutSheet`. Flag `organiserExtraDate` stays off. Preview URL: from the Vercel check on this branch.

Inventory (AddDateForm.tsx): venue box + WhereSheet (current, onSave, onBack, changed), flyer box + FlyerSheet (onFlyer, onGallery, onBoth, onBackToUsual), description box + AboutSheet (onSave, onBack, usual); override keys venue_id, city_id, cover_image_url, gallery, description; sessionStorage `addDateOv:<series>`; key signature date+override; sheet history entry. Coverage: 12/12 items covered by tests. No sheet, shared/addDate.ts or other file edited.

## Verified on real data
- Shapes surveyed: none read from prod (no DB read this run); test shapes: series with and without usual flyer or description, venue in and out of the cached list, venue equal to usual.
- Checks run: vitest addDateForm (44 pass, 14 new); tsc -p tsconfig.app.json: 0 errors in p3/v2 files; eslint 0 errors; check:mojibake clean.
- NOT verified: real production data, knip, full CI, lint chain.

## Phone QA
- Sizes checked: 390x844 not walked
- Walked: nothing in a browser; behaviour covered by jsdom tests only
- Not verified: the visual "changed" look, sheets above the form, phone Back button in a real browser

## Notes
- Untouched form sends exactly what main sends (override null).
- Overrides stored beside the stored date; cleared on success, Close, Open that date, Bring back.
- Idempotency key is per date + override signature.
- A newly added venue not in the cached list shows "Venue changed" as its name.
