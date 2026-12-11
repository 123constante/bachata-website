# BRIEF city-home-1b-links-fix (amend PR #3022, branch claude/city-home-1b-links)

Size: 2 files, 20 lines

Why: independent review of #3022 found that, with HOME_ON_ROOT on, the event-page city link
(`src/modules/event-page/bento/blocks/CityBlock.tsx`) renders href "/" on the server for event
subdomains (the server reads the env switch on any host) while the client reads the root loader's
answer, which is null on event hosts. That is a hydration attribute mismatch, and "/" on an event
host is the event page, not the London home.

Change (one file plus its note):
1. `src/modules/event-page/bento/blocks/CityBlock.tsx`: put the href back to the literal
   `"/city/london-gb"` exactly as on main (remove the buildCityPath import if it becomes unused).
   Add a one-line comment: event pages can render on event subdomains where "/" is not the London home; the later /city/london-gb 301 covers the extra hop.
2. Keep `src/lib/cityPath.ts`, `menuModel.ts` and all tests unchanged. If any test asserts the CityBlock href through buildCityPath, change it to expect "/city/london-gb" with the switch on and off.
3. Update `docs/briefs/HANDOVER-city-home-1b-links.md` with two lines: CityBlock deliberately not switched; the root ErrorBoundary edge (noteHomeOnRoot does not run there, so buildCityPath links on the error page can differ between server and client when the switch is on) is noted for the switch-ON walk.

Do not touch any other file. Run the unit tests for the files you changed and `npm run typecheck`. Push to the same branch claude/city-home-1b-links (no new PR).
