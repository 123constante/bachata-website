# Handover: seo-festival-301

Done: `app/routes/festival.tsx` loader throws ONE 301 from www/apex `/festival/<slug|uuid>` to `https://<slug>.bachatacalendar.co.uk/` (query = occurrenceId + ref only, same helper as event.tsx D2a), after the hidden 404/410 check and before `redirectUuidToSlug`. Rides `EVENT_SUBDOMAIN_LINKS`; OFF, vercel.app, subdomain hosts, and non-label slugs (incl. any dash) are unchanged. `ref.slug` is always carried by `resolvePublicEventRef`, so no extra resolve was needed.
Tests: `tests/festivalLoaderSubdomain301.test.ts` (10 cases; 4 fail on unchanged code, verified). Existing festival loader tests pass.
Cache: the 301 is thrown like event.tsx's D2a (no extra headers); switch-on must purge the festival tag so no stale 200 stays cached.
In-app `/festival/<uuid>` links (cards.tsx, mapTypes.ts, useMapList.ts, searchRpc.ts, DiscoveryPanel, exploreFilters) left as is: they carry the uuid, not the slug, and the brief forbids new reads. Client navigation to a cross-origin 301 is NOT verified (needs switch-on).
tsc: tsconfig.app.json run, 0 errors in branch files. check:mojibake clean.
Not run: full pre-ship, check:seo against live (needs switch-on), phone walk (no UI).
Next: open PR (gh pr unavailable here), fill body from the block below.

## Verified on real data
- Shapes surveyed: not queried this run (brief cites 110 public festival slugs, all valid labels; unconfirmed here).
- Checks run: new loader tests (10), existing festival loader tests, mojibake, tsc app project.
- NOT verified: live behaviour, cache purge, client navigation after 301 (needs switch-on).
