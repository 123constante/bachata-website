# Handover: /all-profiles -> /dancers redirect (PR 2a of 3)

Branch: `claude/all-profiles-redirect` (brief: `brief/all-profiles-redirect`, docs/briefs/BRIEF-remove-all-profiles-redirect.md).
Ticket dt_e513e3a0a244.

## Done
- `src/components/AnimatedRoutes.tsx`: `/all-profiles` -> `<Navigate to="/dancers" replace />`; unused lazy import dropped (typecheck clean).
- `app/routes/list.all-profiles.tsx`: loader-only, `throw redirect("/dancers", 302)`, query dropped; meta + page import removed; registration in `app/routes.ts` kept. Exports the shared `sameUrlNoRevalidate` (the app/lib/sameUrlRevalidate guard requires it on every loader route).
- `tests/siteStructureS4b3.test.ts`: all-profiles meta row removed, new loader-redirect test, routes.ts registration check kept.
- `tests/e2e-phone/helpers.ts` + `people-nationality-flag.phone.spec.ts`: `/all-profiles` dropped.
- `src/lib/__tests__/pageReachability.test.ts`: `src/pages/AllProfiles.tsx` added to KNOWN_UNREACHABLE (not in brief; forced by the guard). PR 2b must delete that row together with the page (the "list holds no page that is gone" test will fail otherwise).

## Left / next steps
- PR NOT opened: this worker was told never to run `gh api`, and `gh pr` is refused in this sandbox. Open it from the body below.
- Preview URL not obtained: api.vercel.com unreachable from this sandbox (HTTP 000) despite VERCEL_TOKEN.
- PR 2b (separate brief): delete page, hook, siteIa/seo entries, the KNOWN_UNREACHABLE row, nationalityFlag matrix import.

## PR body (validated with check-pr-real-data-verified + check-pr-phone-qa)

```markdown
## Summary
- PR 2a of 3 (owner pick 2026-12-03): `/all-profiles` now redirects to `/dancers`. SPA route uses `<Navigate replace>`; the SSR framework route (behind `VITE_ENABLE_PEOPLE_SSR`) is a loader-only `throw redirect("/dancers", 302)`, query string dropped. 302 not 301 until owner confirms. Rollback: plain revert.
- Page, hook and SEO entries stay for PR 2b. `AllProfiles.tsx` is listed in `pageReachability` KNOWN_UNREACHABLE until 2b deletes it.

## Verified on real data
- Shapes surveyed: none needed; redirect only, no data read or rendered by the changed route (the /dancers target is unchanged).
- Checks run: vitest siteStructureS4b3, seoBuilder, pageReachability, sameUrlRevalidate (green); npm run typecheck 28 errors, baseline 106, 0 in touched files; npm run lint and npm run pre-ship: remaining reds (onboarding-write-doors, no-social-word, lint:architecture, rpc-typing, integrityCouldNotRun, network contract tests, bundle-budget dancer-app entry, first-load-requests) fail identically on origin/main; check:mojibake green.
- NOT verified: Vercel preview walk (api.vercel.com unreachable from the worker sandbox); test:e2e skipped by pre-ship because of the pre-existing reds above.

## Phone QA
- Sizes checked: 390x844 (local react-router dev, Playwright chromium).
- Walked: /all-profiles?x=1 with VITE_ENABLE_PEOPLE_SSR off lands on /dancers (client redirect, page renders); with the flag on the server answers 302 Location /dancers and the browser lands on /dancers.
- Not verified: Vercel preview and a real phone.
```

## Verified / Not verified
- tsc run on f6e206e: 0 errors in branch files (npm run typecheck, 28 total vs baseline 106).
- Not verified: Vercel preview, e2e gate, PR CI checks (no PR exists yet).
