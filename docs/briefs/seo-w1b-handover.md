# SEO W1b handover (PR body ready to paste; PR not opened by the worker, gh is not allowed)

Wires buildEventSeoHead (eventSeoText.ts) into the /event loader behind server env EVENT_SEO_TITLES (default off, not turned on anywhere). meta() uses seoTitle/seoDescription for `<title>` and description only. The builders are server-only: they must not be called from client code (regex lookbehind, Safari < 16.4).

## Verified on real data
- Shapes surveyed: from the 3006-r1 review (prod, counts only): event types party 421, standard 295, class 27, course 20, festival 16, workshop 2; venues with a neighbourhood 58; 0 area equal to a city; 0 cities with a country name but no code; longest name 53 chars.
- Checks run: vitest app/lib/eventSeoText.test.ts + app/routes/event.seoTitle.test.ts (57 pass; the nit tests fail on the old builders); npm run check:mojibake (clean); tsc --noEmit: 0 errors in files touched.
- NOT verified: no live preview or loader run against the real database with the switch on; the Supabase read was only unit-tested with a mock; full-suite CI not run locally.

## Notes
- Loader reads snap.locationDefault.venue.id / city.id (the brief's venueId/cityId live there on the snapshot).
- Failed or timed-out geo read (1500 ms): title without area, `X-Seo-Title: degraded` loader header, headers() returns Cache-Control no-store.
- Off: loader data has no seo keys, meta identical to before.
