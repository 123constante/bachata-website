# Handover: venues page, part 2

Branch `claude/venues-draw`, PR #3862 (still a draft). Brief: `docs/briefs/BRIEF-venues-list-seo.md` on `brief/venues-list`.

**Done:** server-rendered `/venues` and `/city/:slug/venues`, breadcrumb and venue-list data, 301 from `/city/london-gb/venues` with the query kept, London links to `/venues`. PR text with all results: `docs/handover/2026-12-29-venues-page-part2-pr-body.md`.

**Open**
- The PR text and the draft state on GitHub were not changed, and PR checks were not read: only `gh api` can do that, and this run was told not to use it.
- `/venues` is now always London, also for a visitor who saved another city. The "Venues" chip on Dancers and DJs, and Back on a venue page, link there. Owner to confirm.
- The 301 was not tried on the real Vercel or Cloudflare edge. Try it on the preview, once as a normal browser and once as WhatsApp.
- Page weight was not measured: `check:bundle-budget` cannot read `vite.config.ts` in the sandbox. Read the Perf Budget check on the PR.
- `auth-consent.build.spec.ts:40` (sign-in code box) failed 2 of 3 runs on this branch and not in one run on main. No sign-in code is touched; cause not found.

**Next:** put the PR text on #3862, take it out of draft, read its checks, walk the preview on a phone.
