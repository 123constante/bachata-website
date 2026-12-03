# Brief: SEO round 1 (robots search bots, static lastmod, thin dancer profiles)

Owner "build this" 2026-12-03. Worker branch: claude/seo-thin-dancers-robots. One PR. Non-visual, no flag. Max 5 files changed plus tests, about 100 lines.
Read this brief with `git fetch origin brief/seo-thin-dancers-robots && git show FETCH_HEAD:docs/briefs/BRIEF-seo-robots-lastmod-thin-dancers.md`. NEVER run `gh api`.

Size: 5 files, 200 lines (source: robots.txt, sitemap.tsx, thinDancerProfile.ts, buildSeoForRoute.ts, dancers.tsx; tests are extra small files beside them)

## Change 1: robots.txt (public/robots.txt)
Remove the two groups `User-agent: OAI-SearchBot` and `User-agent: PerplexityBot` (each is `Disallow: /`). They then fall through to the `*` group. Keep every other group (GPTBot, ChatGPT-User, ClaudeBot, anthropic-ai, CCBot, Bytespider, AhrefsBot, SemrushBot, MJ12bot, DotBot) blocked. Update the header comment: say search bots (OAI-SearchBot, PerplexityBot) are allowed since 2026-12-03 (owner click) so the site can be cited in AI search answers; training bots stay blocked; the Vercel edge-request meter must be watched after deploy. Keep the existing note about the 2026-08-14 meter. If a test or script (grep `robots` in scripts/ and src/ tests) asserts those two groups exist, update it.

## Change 2: sitemap lastmod (app/routes/sitemap.tsx)
`staticRoutes.map` (around line 278) stamps `lastmod: today` on every static route, so Google sees the same date on home, /parties, /classes etc. even when nothing changed. Drop `lastmod` for static routes (urlEntry already omits it when undefined). Remove the now-unused `today` variable only if nothing else uses it. Event, venue, dancer and organiser rows keep their real `updated_at`. Add a unit test: static route entries have no `<lastmod>`; a dancer row with updated_at keeps its `<lastmod>`.

## Change 3: thin dancer profiles (shared rule)
New file `src/lib/seo/thinDancerProfile.ts`:
```ts
export function isThinDancerProfile(row: { avatar_url?: string | null }): boolean {
  return !row.avatar_url || row.avatar_url.trim() === "";
}
```
Comment in the file: one rule for sitemap and page so they never disagree ("Submitted URL marked noindex"). Prod 2026-12-03: of 190 active profiles, 64 have no photo and all 64 also have no bio or description, so "no photo" equals the owner's agreed "no photo and no bio". Bio is not in DANCER_PUBLIC_COLS and adding it would put a column in the cached page; revisit if a profile ever has bio but no photo.

- Sitemap: in `fetchDancerProfiles` add `avatar_url` to the select. Where `dancerUrls` is built (around line 244), skip rows where `isThinDancerProfile(d)`. Do NOT filter the `dancerRows` used for teacher URLs. Dancers stay in sitemap if they have a photo.
- Page: `src/lib/seo/buildSeoForRoute.ts` SeoContext gets `noindex?: boolean`; final `noindex: spec.noindex || noindex || !!ctx.noindex`. In `app/routes/dancers.tsx` the loader returns `noindex: isThinDancerProfile(dancer)` next to `entityName` (DANCER_PUBLIC_COLS already includes avatar_url) and `meta` passes `noindex: data?.noindex`. The page stays 200, title and body unchanged, only the robots meta changes.
- `scripts/check-seo.mjs` (~line 353) fails on an unexpected noindex. Make sure its sampled dancer is not a thin one; if it picks the first sitemap dancer, that is already safe because thin ones are no longer in the sitemap. Say which in the PR.

## Not in scope
No change to /teachers or the teachers canonical (it is correct: /teachers serves 200 and canonicals to /city/london-gb/teachers, which is the sitemap URL). No Event JSON-LD change (missing `offers` is deliberate in buildEventJsonLd.ts). No DB change. Do not touch calendar density files.

## Checks (run locally where possible, list what ran in the PR body)
- npm run test:unit for the new and touched tests; npm run lint.
- PR body from template, with "Verified on real data": prod count 190 active dancer profiles, 64 thin (no photo), 0 with bio/description among them. Say "Not verified": live robots.txt on prod (checked after deploy) and the Vercel request meter.
- Matrix test: thin (no avatar) = noindex true + not in sitemap; photo = noindex false + in sitemap; whitespace-only avatar counts as thin; nameless dancer still noindex via entityName.
- Encoding: use HTML entities in JSX, never raw unicode punctuation. Source files over 2 KB go through scripts/safe-edit.py (see root CLAUDE.md).

## After merge (me, not the worker)
Live check: curl robots.txt (the two groups gone), sitemap (no static lastmod, no thin dancer slugs), one thin profile has `noindex`, one photo profile does not.
