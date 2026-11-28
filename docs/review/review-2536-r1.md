# Review PR #2536 r1 (head e5fbf0509e735a3597d8eb99fb1a77aed97bd0c2), Opus

## Verdict: PASS WITH NITS

VERDICT: PASS WITH NITS (flag off; no blocker). Fix S1+S2 before the flag goes on.

Checked OK: order create -> upload -> RPC; venue never re-created on retry; typed input + photo kept when create fails; path `<lowercased uuid>/<32 hex>.<webp|jpg>` matches W8 regex exactly; upsert false; RPC arg shape `(p_venue_id, p:{photo_url:[url]})` matches admin `organiser_update_venue_facts_v1` (returns ok:false on not_found/not_yours, handled); re-encode always (strips EXIF, output <= 2 MB so under the 5 MB bucket cap; input cap 10 MB; MIME + byte sniff); HEIC via FLYER_ACCEPT on iPhone, refused with copy elsewhere; busy guards pick/remove/save/retry (double tap safe); object URL revoked on change/unmount; JSX copy uses &rsquo;; tap targets 48px explicit; only mounted from p3/new/sheets.tsx behind existing flag.
vitest src/modules/organiser/shared: 53 files, 1273 passed. eslint (Dell) VenueAddSheet.tsx main 9 err/3 warn -> branch 8 err/3 warn; venuePhotoApi.ts + venuePhoto.test.tsx clean. P199 fixed (line-46 setState gone).

SHOULD-FIX (before flag on)
S1 src/modules/organiser/shared/VenueAddSheet.tsx:112-118: failed Try again changes nothing on screen (busy flicker only); until W8 lands every retry fails and looks dead. Show a line under the alert ("Still didn&rsquo;t upload. Try again later or skip.") and/or the FLYER_PROBLEM_COPY reason (permission/too_big) from the thrown FlyerError.
S2 src/modules/organiser/shared/VenueAddSheet.tsx:109-111: retry after "upload ok, RPC failed" uploads a NEW object every tap (organisers have no delete policy: orphans in public bucket). Keep the uploaded URL in state; retry only setVenuePhoto when it exists.

NITS
N1 src/modules/organiser/shared/VenueAddSheet.tsx:193: class `is-disabled` exists in no CSS file; label looks tappable while busy. Use the p3 disabled style or opacity inline.
N2 src/modules/organiser/shared/VenueAddSheet.tsx:195: input display:none inside label = not keyboard-focusable. Use the sr-only input + ref.click() button pattern from events/PhotoOrderBody.tsx:69.
N3 src/modules/organiser/shared/VenueAddSheet.tsx:126-127: on create-ok-but-photo-failed the draft is not cleared; closing the sheet there and reopening restores the draft and a second Save hits create again (nearby check likely catches it). clearDraft() when setting savedVenue.
N4 src/modules/organiser/shared/VenueAddSheet.tsx:152: "Yes, use that one" silently drops a picked photo. Acceptable; note it or say so in copy later.
N5 src/modules/organiser/shared/venuePhotoApi.ts:13-15: venuePhotoPath duplicates flyerObjectPath (flyerModel.ts) minus its uuid/token validation. Call flyerObjectPath(venueId, ext).
N6 src/modules/organiser/shared/VenueAddSheet.tsx:38: createObjectURL inside useMemo is a side effect (breaks under StrictMode double-invoke; app has none today). Prefer useEffect -> state.
N7 src/modules/organiser/shared/__tests__/venuePhoto.test.tsx:49: "in order" asserts RPC order only, not upload before update. Compare mock.invocationCallOrder.
N8 src/modules/organiser/shared/__tests__/venuePhoto.test.tsx:81: title says "Skip picks the venue" but body tests retry; :101 title says "Remove clears" but only tests busy. Rename or add the asserts.
N9 __tests__/venuePhoto.test.tsx: missing cases: bad file -> FLYER_PROBLEM_COPY shown (checkFlyerBytes is mocked to null for all); create fails -> photo preview still there; P199 test not run against unfixed main (handover admits). Add the first two.
Not verified: browser walk 390x844, real upload (W8 not applied), mockup photo-row parity.
