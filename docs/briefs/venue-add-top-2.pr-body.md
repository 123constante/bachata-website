## Summary
- Venue add button at the top of both Where sheets, behind `VITE_ENABLE_VENUE_ADD_TOP` (also needs `VITE_ENABLE_VENUE_ADD`). Flag stays OFF; no Vercel env set.
- Slice 1 (new-event sheet): shared `AddVenueButton` + `venueAddTopEnabled` in `src/modules/organiser/shared/AddVenueButton.tsx`; new-event `VenueSheet` puts the button under the search and shows a one-line no-match.
- Slice 2 (edit event, `p3/v2/WhereSheet.tsx`): flag on, the shared button (`where-add`) sits under the search and above the rows card; no match reads `No venue called <b>q</b>.`; the disabled "Adding venues: coming soon" row is gone; a tap renders `VenueAddSheet` (search kept when it closes). Listed pick = today's `pick(id)`; new or nearby pick = `onSave(id, { city_name })`.
- City bug avoided: a just-added venue is not in the cached venue list, so `venueOverridePatch` would have sent `city_id: null`. `venueListFor` (WhereSheet.tsx) feeds it the picked venue's own city in `EveryBody.saveVenue` and `NightCard.saveVenue`; listed picks keep today's path, NightCard keeps `id === default_venue_id ? null : id`.
- Slice 1 nit fixed: raw ellipsis in `AddVenueButton` is now `…`.
- Flag off: both sheets render exactly as on main (tests pin the disabled row and no `where-add`).

## Scope
- [x] Touches only the two Where sheets, the two v2 callers' `saveVenue`, the shared button, a flag entry, tests and brief docs.
- [x] No migration, no calendar density-exempt file, no `dialog.tsx`.

## Verified on real data
- Shapes surveyed: read-only SELECT on prod (`stsdtacfauprzrdebmzg`), counts only, same joins as `get_organiser_venue_options_v1`: 75 venues (the RPC itself returns 0 without auth), 5 names with an apostrophe, 0 with a null city today, 45 with a null neighbourhood, longest name 42 chars, 8 cities. The brief's "~100+ venues" did not hold (75); a null city is still covered by tests because a new venue can have one.
- Checks run: `p3/v2/__tests__/venueAddTopWhere.test.tsx` (32 table-driven: flag {off,on} x mode {night,usual} x {empty, matches, no match, venues error, save in flight}; add-sheet open/close keeps the search; new/nearby pick sends `onSave(id, {city_name})`; NightCard and EveryBody send the resolved city, not null; same-venue pick sends no command); slice 1 `p3/new/__tests__/venueAddTop.test.tsx`; p3/v2 + p3/new + shared: 135 files, 2335 tests green. `tsc -p tsconfig.app.json`: 0 errors in branch files (27 pre-existing elsewhere). `npm run check:mojibake` clean. `npm run lint`: 32 of 36 links green; the 4 red (check:onboarding-write-doors, check:no-social-word, lint:architecture, check:rpc-typing) name only files this branch does not touch. Browser walk at 390x844 with the OrganiserFake editor (flags on).
- NOT verified: pre-ship, e2e smoke gate, a real organiser session against prod, a real venue create through the edit sheet end to end (the add sheet itself is slice-0 code with its own tests), Vercel preview walk with the flag on (flag is off on previews).

## Phone QA
- Sizes checked: 390x844 (Playwright, chromium, local dev with OrganiserFake and the editor v2 + venue add flags on).
- Walked: event editor, This night, Where: button under the search above the rows (48px tall, no horizontal scroll); typed "Zed's Nowhere Bar": button reads "+ Add Zed's Nowhere Bar", line reads "No venue called Zed's Nowhere Bar."; tap opened Add a venue with the text prefilled; Escape returned to the Where sheet with the search kept.
- Not verified: 360x640, a real phone, the Every-night (usual) Where sheet in the browser (covered by unit tests only), the flag-off render in the browser (unit tests only).

## Preview
- Vercel builds a preview for every push to `claude/venue-add-top`; the flag is off there, so the preview shows today's sheets. Preview URL: needs owner: Vercel preview URL (VERCEL_TOKEN is set but api.vercel.com is unreachable through this session's proxy).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiETeHMFfz1NtMdzTku
