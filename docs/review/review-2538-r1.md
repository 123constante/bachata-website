# Review PR #2538 r1 (website, feat/venue-add-photo-fixes), Opus

Head: d7995fa64c5ba58c760544372d5580408bf73ce1

## Verdict: PASS WITH NITS

Flag VITE_ENABLE_VENUE_ADD off. No blocker, no should-fix.

## Brief items (from review-2536-r1)
- S1 fixed: `retryPhoto` sets `retryProblem` (VenueAddSheet.tsx:124-130, shown :156). Upload FlyerError -> FLYER_PROBLEM_COPY reason; RPC false -> STILL_FAILED. `’` is a TS string escape, not raw Unicode.
- S2 fixed: `attachPhoto(v, enc, have)` (:117-123) skips upload when `uploadedUrl` is set; `setUploadedUrl` only after a successful upload. Test S2 asserts 1 upload, 2 updates.
- N1 fixed: label replaced by `<button class="p3-btn p3-btn-line" disabled>`; `.p3-btn:disabled` styled in p3.css:195.
- N2 fixed: sr-only input + `fileRef.current?.click()` (:207-208), same as PhotoOrderBody.tsx:69. Input still gets `disabled={busy}`.
- N3 fixed: `clearDraft()` on create-ok/photo-fail (:140). The draft effect (:54) does not re-save: q/place do not change after that.
- N4: code comment only (:166). Accepted per brief.
- N5 fixed: venuePhotoApi.ts:13-15 calls `flyerObjectPath`; throws on non-uuid id are inside the upload try -> STILL_FAILED.
- N6: object URL made in `setPicked`, revoked by effect cleanup on change/unmount; Remove (`setPicked(null)`) revokes. OK.
- N7-N9: invocationCallOrder assert, renamed tests, bad-file and create-fails cases added.

## Failure branches checked
- Create fails / nearby: photo, preview and typed fields kept; no upload (test N9).
- Create ok, upload fails: alert shown, venue never re-created (create called once), draft cleared.
- Create ok, upload ok, RPC fails: URL kept, retry calls RPC only, no orphan.
- `setVenuePhoto` catches all throws -> returns false, so `busy` can never stick true.
- Stale URL for wrong file: impossible. The card (and the picker) is not rendered while `savedVenue` is set, and `setPicked` resets `uploadedUrl` anyway. Close/reopen unmounts and resets all state.
- Double tap: `busy` guard in `save` and `retryPhoto`; buttons disabled while busy.
- Tap targets: TAP style (explicit px) on new buttons.

## Findings
1. nit - src/modules/organiser/shared/VenueAddSheet.tsx:137-140: the reason from the FIRST failed attempt (`why`) is dropped; only a retry shows it. Scenario: upload gets 403 on Save; the organiser sees only "The photo didn't upload." and learns "no permission" only after tapping Try again. Fix: `setRetryProblem(why)` next to `setSavedVenue` (copy "Still didn't..." would then need a first-time variant).
2. nit - VenueAddSheet.tsx:152 (pre-existing, not in brief): closing the sheet on the "Venue saved" alert never calls `onPickNew`, so the event is left without the venue the organiser just made. It is in the refreshed list, so recoverable. Consider Close = Skip on that state.

## Verified
- Dell: `npx vitest run src/modules/organiser/shared` at head: 53 files, 1279 passed.
- Tests-fail-on-unfixed by inspection: S1 (no retry-problem testid on main), S2 (main uploads twice), N3 (main keeps draft), N2 (no pick button on main) each fail on main code.

## Not verified
- New tests not actually run against unfixed main code (inspection only).
- No browser walk at 390x844; no real upload (W8 not applied); eslint not run; local vitest blocked by pc-heavy-gate (ran on Dell instead).
