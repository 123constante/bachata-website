# Handover: new-night-d (part D sheets)

Done: sheetsD.tsx/css, three cases in newNightSheets.tsx, additive videoUrls in model.ts, 13 tests (all 710 in p3/new pass), tsc 0 errors in branch files, mojibake clean.
Left: PR NOT opened (gh pr create and gh api are blocked in this session; the task forbids gh api). Open it from branch claude/new-night-d with the body below. No browser walk at 390x844. NewNightPage needs one line to pass heldCover() to useCreateSave (outside brief).

## PR body (both check scripts exit 0)

New event page part D: Tickets, Flyer and Video sheets (flag `organiserMatchCreate`, stays off).

Preview: the push builds a Vercel preview for `claude/new-night-d` (URL appears on the PR checks; not retrievable from this worker).

## INVENTORY (brief asked for it here)
- Tickets: hero + rows, sell view (price, words line), web link (https only, `src/modules/organiser/p3/new/model.ts:208`), door/free via `togglePay` (`model.ts:330`), existing `prices`/`pay`/`ticketUrl` draft fields (`model.ts:79-81`), payload keys `model.ts:367-369`.
- Flyer: `checkFlyerFile` + `FLYER_PROBLEM_COPY` (`shared/flyerModel.ts:38,51`); cover held, uploaded by the save hook (`useCreateSave.ts:380-389`).
- Video: `MAX_VIDEO_BYTES` and `uploadToR2` (`lib/uploadToR2.ts:7,63`); payload `default_video_urls` (`model.ts` createPayload).
- GAPs: (1) NewNightPage `cover` state is never set and the page is outside this brief's file list, so the held flyer (`heldCover()` in sheetsD.tsx) needs one line in NewNightPage to reach `useCreateSave`. (2) The mockup's quantity, early bird, dates and promo code have no field in `CreateDraft` or the create payload, so they are not built. (3) No Stripe or "payments connected" state is built (no new money code). (4) Gallery photos beyond the main flyer are not built.
- Coverage: 3 sheets, 6 ticket views/states built, 4 GAPs listed.

## Verified on real data
- Shapes surveyed: none read from the database; this change adds no query. Draft shapes covered in tests: empty draft, price set, link set, door, free, free plus link, videoUrls absent/present/over 50 MB.
- Checks run: vitest src/modules/organiser/p3/new (34 files, 710 tests pass, incl. 13 new), tsc --noEmit (0 errors), check:mojibake, eslint on the changed files (test helper copies part B's pattern, one react-compiler error, non-gating).
- NOT verified: other CI jobs (pre-ship, e2e), real upload of a flyer or video to R2.

## Phone QA
- Sizes checked: none; 390x844 not run.
- Walked: nothing in a browser; the sheets sit behind the flag and a login, and no browser walk was done.
- Not verified: 390x844 layout against the sheet-*.json specs, tap targets on a phone.

## Fix 2

Merged origin/main (part C sessions and place sheets kept alongside D tickets, flyer, video in `newNightSheets.tsx`). Typed `TicketsSheet` `save` as `PaymentMethod[]` (no cast) and gave `setHeldCover(null, seriesId)` its second argument in the D test. No behaviour change. Typecheck 0 errors.
