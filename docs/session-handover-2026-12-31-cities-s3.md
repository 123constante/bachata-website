# Cities S3 handover (dt_5086e5a60157, P920)
Branch `claude/cities-s3-web`, base `main` (81cd394). **No PR is open**: this worker may not use `gh api`, and plain git cannot open one.

- Done: everything in the brief except the sitemap line; tests, phone walk, review fixes.
- Open: open the PR with `docs/handover/cities-s3-pr-body.md` (title in its first line), add the preview URL, let CI run.
- Open: `city_nearby_v1` is not on production (admin issue 3907). Nothing new shows until it is. Then check the real answer against the type in `src/lib/cityValidity.ts`.
- Decide: `app/routes/sitemap.tsx` still lists the 10 listed cities with nothing on; it was outside the brief's files.
- Decide: the listing pages of an empty town (`/city/madrid-es/parties`) now open and are not noindex.
- Next: after both are live, open "/" on a real iPhone away from London with no saved city.
