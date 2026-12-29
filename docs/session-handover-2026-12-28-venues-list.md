# Handover: venues page, part 1

Branch `claude/venues-draw`, draft PR #3862. Brief: `docs/briefs/BRIEF-venues-list-build.md` on `brief/venues-list`.

**Done:** the approved screen is live code in `src/modules/venues-list/`, on real rows through `venueFaces.ts`, with Back, reload, no-signal and Tell us working. Tests and results are in `docs/handover/2026-12-28-venues-page-pr-body.md`.

**Open**
- The PR description on GitHub was not updated: only `gh api` can write it, and this run was told not to use it. Paste the file above into #3862.
- PR checks on GitHub were not read, for the same reason.
- The admin change that adds `week_events` to `get_public_venues_list_v4` must be applied before this merges. Then check the page against real `week_events`.
- The organiser-area browser failures were not compared with main.

**Next:** part 2 on this branch: SEO, server render, London redirect. Reuse `venueFaces(rows, today)`; it needs no React and no clock. Bring back the breadcrumb data for search engines, which the drawn screen no longer sends.
