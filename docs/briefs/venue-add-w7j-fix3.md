# Brief W7j-fix3 (website): venue add: photo retry reuses a late upload, photo note on nearby card, plain copy for uncertain errors

Repo 123constante/bachata-website. New branch `feat/venue-add-photo-retry` from main; open ONE PR. Everything stays behind `VITE_ENABLE_VENUE_ADD` (default OFF).

Size: 3 files, 120 lines (`src/modules/organiser/shared/venueAdd.ts`, `src/modules/organiser/shared/VenueAddSheet.tsx`, `src/modules/organiser/shared/__tests__/venueAdd.test.tsx`).

Owner approved ("build this", 2026-11-28; mockup v2 https://claude.ai/artifact/JUNjaPaSYWgPq5rCEjsxmJ). Sources: open problem P243 (review r1 of #2543 findings 3+4, `docs/review/2543-r1.md` on branch `claude/review-2543-r1`) and review r3 nits (`docs/review/2543-r3.md` on branch `claude/review-2543-r3`). Read both first.

## Fix
1. `venueAdd.ts` ~line 176 (`createVenue`): when the error is `uncertain` (status 0 / undefined / >= 502), do NOT run `saveErrorCopy(res.error.message)` on the raw body (a gateway HTML page containing "limit" today shows "You've added 10 venues today"). Use `saveErrorCopy('')` (the plain failed copy). Clear errors (4xx, 500) keep `saveErrorCopy(res.error.message)`.
2. `VenueAddSheet.tsx` nearby card (~line 186): when a photo is picked (`photo` not null), show one line under the heading: `<p data-testid="venue-add-nearby-photo-note">Your photo is only added to a new venue.</p>`. No photo = no line. The "Yes, use that one" behaviour is unchanged (the existing venue keeps its own photo).
3. `VenueAddSheet.tsx` `attachPhoto` (~line 124): no orphan upload after a photo timeout. Keep the in-flight `uploadVenuePhoto(v.id, enc)` promise in a ref (keyed by venue id). If it times out and later resolves, store the url (`setUploadedUrl` only when `closed.current` is false; the ref always). On "Try again", if an upload for that venue is still in flight, await THAT promise (with `PHOTO_TIMEOUT_MS`) instead of starting a new upload; if it already resolved, reuse its url. A rejected upload clears the ref so the retry uploads again. The organiser still sees the same copy.
4. Tests (`venueAdd.test.tsx`):
   a. RPC resolves `{ data: null, error: { message: '<html>rate limit gateway</html>' }, status: 502 }` -> shown copy is the plain failed copy, NOT the 10-venues copy.
   b. Boundary: `status: 500` -> a second "No, it's a different place" tap still sends `confirm_new: true`; `status: 502` -> it does not. (Pins `>= 502`: changing it to `>= 500` must fail this test.)
   c. Nearby card with a photo picked shows `venue-add-nearby-photo-note`; without a photo it is absent.
   d. Saved venue, `uploadVenuePhoto` hangs past the timeout -> photo-failed card -> the hung upload then resolves -> tap "Try again" -> `uploadVenuePhoto` was called exactly ONCE and `setVenuePhoto` gets the late url.
   Run a, b(502 half), c, d against main first (must fail) and say so in the PR body.

## Rules
- Run locally `npm run test:unit` (full), `npm run lint`, `npx tsc --noEmit -p .`, `npm run build`; report each result honestly in the PR body. Known unrelated failures on main: say which files and that they fail on main too.
- PR body from the template, with the "Verified on real data" block and an honest "Not verified".
- Max 5 files / 400 lines. Touch no other file. HTML entities in JSX text, no raw Unicode punctuation.
