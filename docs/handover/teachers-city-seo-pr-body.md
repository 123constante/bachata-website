Teachers city titles and sitemap (brief teachers-city-seo).

- `/city/<slug>/teachers` for a switched-on city has its own title, description, self canonical and server heading. Other slugs stay noindex. London is always indexed.
- The sitemap takes `/teachers/<slug or id>` from the public list reads, not the empty `teacher_profiles` table. On today's data that adds 86 links.
- A failed or slow list read leaves teacher links out and still serves the sitemap.
- A failed city or city-list read is cached at the edge for 60s, not an hour.

Not changed: the social-bot preview card for this URL (`app/cityCanonical.ts`, outside the brief's files) keeps the old description.

Preview URL: not available (the session's network policy blocks api.vercel.com).

## CI steps run locally
| Job | Result |
| --- | --- |
| Source Integrity | pass, except p3-refusal-reasons, lint:architecture and check:images, which fail identically on main |
| Typecheck | rpc-typing and wallclock-brand fail identically on main; `tsc --noEmit` 0 errors in branch files |
| Knip, BOM, hook lint, dancer-area isolation | pass |
| Unit | 42519 pass, 17 fail in 5 files, same count on main (live-DB contract and integrity-helper files) |
| Perf budget | build passes; bundle-budget, first-load-requests, chunk-cycles, lazy-route-css fail on main too; doc-weight needs CI env |
| E2E smoke (`test:e2e`) | ambassador-queue and dancer-app photo specs fail, on main too |
| Not run | e2e P3 walk, lighthouse, phone-QA suite, live preview checks |

## Verified on real data
- Shapes surveyed: 86 listed teachers (53 switched-on cities, 33 other), all distinct, all with a slug, 49 with no surname, 0 UUID-like names; 2 switched-on cities; 380 dancer profiles (under the sitemap's 500 limit); teacher_profiles 0 rows.
- Checks run: read-only SELECTs on prod; all 86 ids return a row from get_public_teacher_detail_v1, so none is a noindex or missing page.
- NOT verified: the deployed sitemap and page head against the live database.

## Phone QA
- Sizes checked: 390x844 and 320x844, local dev server with a fake database.
- Walked: London, Manchester and an off city, with JavaScript off (title, description, canonical, robots, server heading, no sideways scroll) and on (head tags, no sideways scroll).
- Not verified: the client list with JavaScript on (it showed its load-error state in the harness), a real phone, the preview deployment.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiBDcq88Y9nTapNwGoE
