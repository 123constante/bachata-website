# Brief: London home served on "/" (slice 1a, server core, behind switch HOME_ON_ROOT, default off)

Size: 7 files, 380 lines (4 source + 3 test files; owner-approved slice, tests are small)

Read first: ~/.claude/plans/FEATURE-city-home.md is NOT readable by you; the facts you need are below. Owner click 2026-12-11: "Build this: Pro".

## Goal
With env HOME_ON_ROOT === 'true' on www (and *.vercel.app) hosts, GET "/" answers 200 with the London home page (the same output as /city/london-gb today) instead of the 307 to /city/london-gb. Switch off or unset = exactly today's behaviour (307). /city/london-gb keeps working unchanged (200). No look change.

## Files (max 5 + tests, 400 lines)
1. app/routes/index.tsx: loader: when host is not an event/organiser subdomain and the switch is on, `return homeLoader({...args, params: { slug: 'london-gb' }})` (import from ./home). Event/organiser subdomain branches stay byte-for-byte. clientLoader: on www with switch on, call serverLoader instead of throwing redirect (no blank page, no loop); off = today. `headers` and `meta` must pick home's versions when the data is home data (mark it, e.g. data.citySlug present and no organiserLabel / not event data), event versions otherwise. Default export renders home component for home data (reuse app/routes/home.tsx HomeRoute body; it reads params.slug: pass it from loader data instead).
2. app/routes/home.tsx: meta must take the slug from loader data (`data.citySlug`; add it to the loader payload if missing), falling back to params.slug. Do not change /city/:slug output.
3. src/contexts/CityContext.tsx getCityFromPath: on pathname "/" on a non-event host with the switch on, the first render (server and client) must use 'london-gb' (not null / localStorage) so the server HTML has events and hydration matches. The switch must reach the client: read it from the root loader/window data the repo already uses for runtime flags (look how other runtime flags such as EVENT_SEO_TITLES or EVENT_SUBDOMAIN_LINKS reach the client); do not invent a new channel if one exists. src/pages/Index.tsx:65 reads useCity(): confirm it gets london-gb.
4. vercel.json: delete the first redirect (source "/" -> /city/london-gb with host has). The loader already redirects when the switch is off. Do NOT touch line ~163 (/cities).
5. Tests: update app/lib/eventSubdomain.test.ts lines ~476 and ~504 (they expect the 307 location) to keep the off-state; add a vitest for switch ON ("/" on www returns home data with citySlug london-gb, no redirect; event subdomain "/" unchanged; organiser subdomain unchanged) and a CityContext test for "/" first render.

## Hard rules
- Switch default OFF. Nothing else changes for users with it off.
- Do NOT add 301/redirect for /city/london-gb (that is PR2). Do NOT edit canonical, sitemap, links, middleware, purge, CI probes (slices 1b/1c).
- Home cache: "/" must carry the same cache tags as the city page (`home-feed,city-london-gb`) and the same "never edge-cache an empty result" gate.
- Use HTML entities for punctuation in JSX. Source files over 2 KB go through scripts/safe-edit.py / safe-write.py (repo CLAUDE.md).
- No hydration mismatch: run the unit tests, `npm run lint`, and build; paste results.

## Check before done
Run `npm run test:unit` for touched specs, and a local SSR request: with HOME_ON_ROOT=true `curl -s localhost:<port>/ | grep -c` shows event cards (not an empty shell); with it unset `curl -sI /` shows 307 to /city/london-gb. Paste the outputs. PR body from the template, "Verified on real data" block with an honest "Not verified".
