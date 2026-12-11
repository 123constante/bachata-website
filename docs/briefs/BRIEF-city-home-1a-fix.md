# BRIEF city-home 1a-fix (push onto the existing branch claude/city-home-1a, PR #3014)

Size: 3 files, 120 lines
Independent review of #3014 head 9f187db found two small gaps. Fix only these, max 3 files, no look change. Plan: plans/FEATURE-city-home.md is not in the repo; the context is below.

1. TEST the root loader wiring. app/root.tsx (about line 226) returns the HOME_ON_ROOT flag only when `homeOnRootEnabled() && parseEventHost(host).kind === "none"`, and passes `homeOnRoot` to `CityProvider`. Add a test that calls the real root loader (or the smallest exported unit holding that line) and pins: flag on + www host = true; flag on + event/organiser sub-address host = false; flag off = false. Prove each test fails when you delete the event-host check and when you drop the root loader return (run it against the mutated code first, say so in the PR body).
2. QUERY STRING. With the switch OFF, app/routes/index.tsx (about line 346) still redirects `/` to `/city/london-gb` with a 307; the deleted vercel.json rule kept the query string, this one drops it. Keep it: `/?utm_source=x` must go to `/city/london-gb?utm_source=x`. Add a test.

Do NOT touch: cloudflarePurge.ts, canonical, middleware, sitemap (slice 1b). Do not turn the switch on. Do not merge. Push to claude/city-home-1a, update the PR body "Verified on real data" block with an honest "Not verified" (no live run; Cloudflare rule "Root to London (307)" answers www `/` today, so the switch changes nothing on www until that rule is off).
