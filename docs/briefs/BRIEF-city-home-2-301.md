# BRIEF city-home-2-301 (301 /city/london-gb -> "/" on www, behind its own switch, default OFF)

Size: 5 files, about 150 lines. Branch claude/city-home-2. Base origin/main (has #3021 #3022 #3023).
Owner decision: Pro (2026-12-11). HOME_ON_ROOT is LIVE (www "/" = 200, canonical "/"). This is PR2.

Why own switch: a browser caches a 301 for ever. If the 301 hangs on HOME_ON_ROOT and someone rolls
HOME_ON_ROOT back, "/" goes back to 307 -> /city/london-gb and a cached 301 sends the browser back to "/":
LOOP. So the 301 gets its own env switch LONDON_301 (default OFF). Rollback = LONDON_301=false ONLY;
"/" keeps rendering. Never roll HOME_ON_ROOT off while the 301 has ever been live (put this in a comment
at homeOnRootEnabled and in the HANDOVER).

Change:
1. `src/lib/homeOnRoot.ts`: add `london301Enabled(env = process.env)` = `env.LONDON_301 === "true"`, same
   style as homeOnRootEnabled. Add `homeServedOnRoot(env)` = homeOnRootEnabled(env) || london301Enabled(env)
   and use it ONLY in `app/routes/index.tsx` loader (instead of homeOnRootEnabled()), so "/" can never 307
   back while the 301 switch is on, even if HOME_ON_ROOT is later flipped. The root loader's homeOnRoot
   answer (client side) must use the same function so clientLoader agrees.
2. `app/routes/home.tsx` loader (loaderImpl, before any fetch): when ALL hold
   - request path, lowercased, trailing slash stripped, is exactly `/city/london-gb` (NOT `/city/london-gb/parties`, `/map`, etc.);
   - `parseEventHost(host).kind === "none"` (www, apex, *.vercel.app; same host read as index.tsx loader);
   - `london301Enabled()` AND `homeOnRootEnabled()`;
   then `throw redirect("/" + url.search, 301)`. Query string kept (utm_*, occurrenceId).
   The "/" route calls this same loader with params.slug london-gb: its request path is "/", so it never
   matches. Verify with a test that the "/"-via-index call does not redirect. Check what request.url
   holds for a client `.data` fetch in this React Router version (it may be the stripped path); the
   redirect must work for SPA links to /city/london-gb too (no blank page, no loop).
3. `vercel.json` /cities rule (about line 154): destination "/city/london-gb" -> "/". Stays permanent. Safe in
   both states ("/" never redirects to /cities). Do NOT touch the other /city/:slug rules.
4. Leave `CityBlock.tsx` as is (event hosts: "/" is the event page, so its hardcoded /city/london-gb is
   right; on www the 301 covers it). Leave check-doc-weight, check-lighthouse, perf-ab, preview-shots on
   /city/london-gb: they follow redirects; confirm they still pass with the 301 (they hit "/" after the hop).
5. Cache: the 301 response must carry cache headers like other redirects here (look at how
   festival/event 301s set them) and must not be tagged home-feed. Purge: no new URL; the old
   /city/london-gb purge entries in cloudflarePurge.ts stay (they clear a cached 301 too). Do not
   change cloudflarePurge.ts unless a test proves a gap.
6. `app/cityCanonical.ts`: no change expected (london bare already canonicals to "/" when on); add a
   test line only if the 301-on state is not already pinned.

Tests (vitest, table style, in app/ next to home loader tests):
- both off: /city/london-gb -> 200 path (no redirect), "/" -> 307 /city/london-gb (old behaviour).
- HOME_ON_ROOT on, LONDON_301 off: /city/london-gb 200, "/" 200 (the live state today: byte-identical).
- both on: /city/london-gb -> 301 "/"; with ?utm_source=x&occurrenceId=1 -> 301 "/?utm_source=x&occurrenceId=1";
  /City/London-GB/ -> 301 "/"; /city/london-gb/parties and /city/london-gb/map untouched; /city/bristol-gb untouched;
  event host (kind event) untouched.
- LONDON_301 on, HOME_ON_ROOT off: no 301 (needs both) AND "/" renders home, never 307 (the rollback case).
- loop test: follow redirects over the loader chain for each switch combination, max 2 hops, ends 200 on "/"
  or (both off) on /city/london-gb. No cycle.
Run `npm run typecheck`, `npm run test:unit`, `npm run lint`.

Do NOT turn either switch on. Do not touch Cloudflare. Do not add the switch to CI probes.

Push to claude/city-home-2, open one PR. Add `docs/briefs/HANDOVER-city-home-2.md` (max 6 lines): the new
switch, the rollback rule (LONDON_301=false only, never HOME_ON_ROOT=false after 301 was live), the
unchecked client `.data` finding, and that the live curl -IL check is the owner-visible step after switch ON.
