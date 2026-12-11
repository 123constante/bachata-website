# BRIEF city-home 1b-edge (new branch claude/city-home-1b, one PR)

Size: 5 files, about 150 lines (cloudflarePurge.ts + test, api.revalidate.stateChange.test.ts, cityCanonical.ts + test). Everything you need is here.
Context: website#3014 is merged. `src/lib/homeOnRoot.ts` has `homeOnRootEnabled(env)` (server env HOME_ON_ROOT === "true", default OFF). With the switch ON, "/" on www serves the London home. This slice makes the edge, SEO and cache pieces agree with that. EVERY change here is dead code while HOME_ON_ROOT is off: with the switch off, behaviour must be byte-identical to today (pin each with a test of both states). Do not turn the switch on. Do not touch links (slice 1b-links), CI probes (1c), vercel.json, or the /city/london-gb forward (PR2).

Do exactly these, both switch states in every test:

1. app/cloudflarePurge.ts (addCity, about line 236): where it purges `/city/<slug>` for slug `london-gb`, ALSO purge and warm the www root `/` (same host rules as the city URL). Switch-independent is fine (an extra purge is harmless). Extend app/cloudflarePurge.test.ts (about lines 174-203) and app/routes/api.revalidate.stateChange.test.ts (about line 227) so the London case expects `/` and other cities do not.
2. app/cityCanonical.ts (bare `/city/:slug` branch, about line 210): with the switch ON, the bare London page `/city/london-gb` canonical is `https://www.bachatacalendar.co.uk/`. Switch OFF: unchanged (itself). Other cities and subpages unchanged. The Edge bundle cannot import from src/: pass the switch as a parameter or read `process.env.HOME_ON_ROOT` locally; keep the file a dependency-free leaf; say which in a comment. Extend app/cityCanonical.test.ts.
Items for middleware.ts, sitemap.tsx and buildSeoForRoute.ts are the NEXT slice (1b-seo): leave them alone.

Rules: existing comments stay. Run before pushing: `npx vitest run` on every test file you touched plus app/cityCanonical.test.ts app/cloudflarePurge.test.ts, `npx tsc --noEmit -p .` exit 0, `npm run lint`. Prove each new test fails against the unchanged code first and say so in the PR body. PR body: fill "Verified on real data" honestly (NOT verified: switch-ON live render; Cloudflare rule "Root to London (307)" id f9752d436e13498792b7a4def71c8f8f still redirects `/` on www; live bot response) and the Phone QA block (no UI change: say so).
