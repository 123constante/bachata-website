Branch: claude/seo-sitemap
Size: 7 files, 60 lines
Brief-version: 2

# Review fix for PR #3694: 14 old sitemap tests fail

The branch already exists with open PR #3694. Start from its head (db7fd6d75) and push one commit to it. Do not open a new PR.

## What main lacks
- changes: seven older specs mock the dancer read without paging -- grep: db7fd6d75-range-mock

The sitemap loader now calls `.range()` on the dancer read. These mocks lack it, so the loader returns 500 (`...order(...).range is not a function`).

## Files
- `src/lib/__tests__/organiserDirectoryHiddenIds.test.ts`
- `tests/cityTeachersMetaSitemap.test.ts`
- `tests/sitemapTeachersCities.test.ts`
- `tests/sitemapOrganiserLifecycle.test.ts`
- `tests/sitemapHomeOnRoot.test.ts`
- `tests/seoThinDancersSitemap.test.ts`
- `app/lib/eventSubdomain.test.ts`

## Change
- Add `range(from, to)` to each mock and make it slice the mocked rows. A no-op `range` returns the same rows forever and the read-until-empty loop never ends.
- Some specs may also need the DJ RPC (`list_public_djs_v1`) mocked or the new `/city/<slug>` URLs allowed for.
- Do not delete, skip or loosen any assertion. Do not change app code. If an assertion can only pass with an app change, stop and say so.
- Mark one changed mock with the comment `// db7fd6d75-range-mock`.

## Six situations
- Signed out: n/a because only tests change.
- No signal: n/a because only tests change.
- Reload or Back: n/a because only tests change.
- Second save: n/a because only tests change.
- Account type: n/a because only tests change.
- Off or not loaded: n/a because only tests change.

## Checklist
Done when:
- `npm run test:unit` passes in full.
- Push once. Never merge, approve or deploy.
