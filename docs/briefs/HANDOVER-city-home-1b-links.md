# HANDOVER city-home 1b-links

Done: buildCityPath('london-gb') with no segment returns '/' when HOME_ON_ROOT is on (read at call time; server env / client noteHomeOnRoot). menuModel cities row and CityBlock now use it. Tests: src/lib/cityPath.test.ts (server), cityPath.client.test.ts (client), menu href both states in homePolish.matrix.test.ts. New cityPath assertions and the menu ON case fail on unchanged code (verified by stashing the source changes).
Left: nothing in brief. Switch stays OFF. Not verified: switch-ON live render, hydration at 390x844.
tsc (npm run typecheck): 0 errors in branch files.
Amend (links-fix): CityBlock deliberately NOT switched; href is the literal "/city/london-gb" again (event subdomains render it, where "/" is not the London home; avoids a hydration mismatch).
Note for the switch-ON walk: root ErrorBoundary edge -- noteHomeOnRoot does not run there, so buildCityPath links on the error page can differ between server and client when the switch is on.
