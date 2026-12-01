# Handover: venue-add-top slice 1 (new-event sheet, flag off)

Done: flag `venueAddTop` (featureFlags.ts) + live helper `venueAddTopEnabled()` in `organiser/shared/AddVenueButton.tsx`; shared `AddVenueButton`/`addVenueLabel`; new-event `VenueSheet` puts the button under the search (flag on = both flags), one-line no-match, old bottom/in-card buttons only when flag off. Tests: `p3/new/__tests__/venueAddTop.test.tsx` (18) + whole p3/new folder 265 green. Inventory: `venue-add-top-INVENTORY.md` (10 of 10).

Slice 2 (other worker): v2 WhereSheet / EveryBody / NightCard. Import `AddVenueButton`, `venueAddTopEnabled` from `src/modules/organiser/shared/AddVenueButton`. Do not copy its words or style.

Extra (gap): with the flag on, the empty-list card body now says "Tap + Add a new venue above" (old copy named a button that no longer exists).

tsc (tsconfig.app.json) run on this branch: 0 errors in branch files (27 pre-existing elsewhere). check:mojibake clean. eslint: 0 errors, 3 react-refresh warnings.

Not verified: browser walk at 390x844, `npm run lint` full chain, `pre-ship`, real-data shape survey (Supabase not queried; tests use apostrophe and null-city rows), PR not opened (no gh allowed here: open it as DRAFT from `claude/venue-add-top`; PR body needs the exact "Verified on real data" / "Phone QA" labels). Flag stays OFF; no Vercel env set.
