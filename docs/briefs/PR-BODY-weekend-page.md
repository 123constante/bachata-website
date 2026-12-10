Adds /bachata-this-weekend-london (day blocks Fri/Sat/Sun, 7-day guide window, SSR+ISR like the weekday pages, in sitemap). Inbound links are a separate follow-up PR.

Preview: the Vercel preview URL for branch weekend-page (posted by the Vercel bot on this PR).

## Verified on real data
- Shapes surveyed: prod survey 2026-12-10 from the brief (next 4 days london-gb: 12 rows, 0 null venue/time, 0 cancelled); not re-queried by this worker.
- Checks run: vitest BachataWeekend (15 tests: every weekday, dedupe, cap 30, no venue, empty day/weekend, BST time), sitemap + seo landing tests, check:mojibake, eslint on new files (warnings only), tsc: 0 errors in branch files.
- NOT verified: full npm run lint chain and pre-ship not run; no live-data render.
## Phone QA
- Sizes checked: none by this worker (390x844 walk to be done by lead on Dell).
- Walked: nothing walked by this worker; lead walks it on Dell.
- Not verified: browser walk at 390x844, preview rendering, JSON-LD in served HTML.
