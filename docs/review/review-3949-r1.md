# Review 3949-r1: city picker (PR #3949, head d5cc941f6173eef7f628c281d5bcfc23cb4c4f59)

## Verdict: BLOCK

One independent round, code reading plus one run command. No browser walk. Unit tests not run by the reviewer (no node_modules in the worktree); the PR's unit shards were still running.

## Blocking

1. `src/modules/city-switch/openSavedCity.tsx:28`: the inline script has no CSP nonce, so the browser refuses to run it and "/" never opens the saved city.
   - `app/csp.ts` sends `script-src 'self' 'nonce-...' 'wasm-unsafe-eval' https://static.cloudflareinsights.com`, with no `'unsafe-inline'`. The live "/" (200 today) returns that header.
   - React does not add the render nonce to a component's own script. Run on react-dom 18.3.1, `renderToPipeableStream(..., { nonce: 'ABC' })` gives `<script>withoutProp()</script><script nonce="ABC">withProp()</script>`. Nothing in `app/entry.server.tsx` stamps it later. `app/root.tsx:95` passes `nonce={nonce}` by hand for this reason.
   - Only that script sets `data-city-wait`, and the effect returns at line 15 without it. So everyone stays on London.
   - The tests miss it: they set `data-city-wait` themselves and never run the script or check the nonce.
   - Fix: pass `useNonce()` (app/nonce.ts) to the script, with `suppressHydrationWarning` as in root.tsx. Add a test that the server HTML's script carries the nonce, and one that runs the script text. Then check a real "/" load with a saved city.

## Not blocking

- `src/contexts/CityContext.tsx:93` with `src/modules/city-switch/CityButton.tsx:40`: if `localStorage.setItem` throws (storage full), `pick` stops before `navigate`, so tapping a city does nothing. Wrap the write in try/catch. Worth doing in the same fix.
- `src/contexts/CityContext.tsx:50`: `getItem` is unguarded, so blocked storage breaks the whole app. Same on main, not new.
- `openSavedCity.tsx:10`: `redirectCount` is 0 when a redirect chain crosses origins, so a London link opened through a mail tracker would open the saved city once the script runs.
- `cityList.ts:70`: "/" reads the list a second time beside CityProvider's own read. One extra request.

## Checked, no problem found

- Redirect loops: London never leaves "/"; the move uses `location.replace` to a non-London city, which LONDON_301 does not touch. Back, same-origin referrer and same-origin redirects are excluded by the script.
- Cache and crawlers: "/" stays one London document; no storage means London. The 8 s timeout un-hides the page.
- RPC: names, columns and null handling match `list_city_picker_v1`; it has a stable order (`name, slug`), so paging is safe. If it is missing, the picker shows its error state and London works.
- Parties, Classes: London on the server and first render, then the saved city; a /city/:slug address wins. Dancers uses the saved city first.
- Sitemap and purge resolver: ordered by slug, paged by 100, errors thrown.
- `london-ca` is no longer treated as London.
