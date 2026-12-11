# BRIEF city-home 1b-fix2 (push onto the existing branch claude/city-home-1b, PR #3017)

Size: 2 files, about 20 lines (app/cloudflarePurge.ts, app/cloudflarePurge.test.ts). Fix only this.
Independent review r2 of #3017 head 46aa05998 = BLOCK on ONE finding.
F1: the root data URL fetched by a browser on a client-side visit to "/" is `/_root.data?_routes=routes/index` (react-router 7.18.7: route `routes/index.tsx` has a loader AND a clientLoader that calls serverLoader(); root has shouldRevalidate false; Cloudflare keys the cache on the query string). The plain `/_root.data` purge at app/cloudflarePurge.ts:316 never matches it.
Fix, in the `if (purgeRoot)` block: push to `urls` the exact `${CF_SITE_ORIGIN}/`, `${CF_SITE_ORIGIN}/_root.data` and `${CF_SITE_ORIGIN}/_root.data?_routes=routes/index`; push to `prefixes` ONLY `${CF_SITE_HOST}/_root.data` (matches /_root.data* only). NEVER a prefix equal to `${CF_SITE_HOST}/` or the bare host.
F3 (nit, do it): warm "/" only when `process.env.HOME_ON_ROOT === 'true'` (with the switch off the warm follows the 307 and double-requests /city/london-gb). Keep purging the exact "/" URL either way.
Tests (app/cloudflarePurge.test.ts): london purge -> urls contain all three exact URLs; prefixes contain `www.bachatacalendar.co.uk/_root.data`; NO prefix equals `${CF_SITE_HOST}/`; warm has "/" only with the switch on; other cities unchanged. Prove the new URL assertions FAIL on head 46aa05998 first and say so in the PR body.
Run: `npx vitest run app/cloudflarePurge.test.ts app/routes/api.revalidate.stateChange.test.ts app/cityCanonical.test.ts`, `npx tsc --noEmit -p .`. Update the PR body "Verified on real data" honestly (add: not verified the live Cloudflare cache key). Do NOT touch anything else.
