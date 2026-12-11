# BRIEF city-home 1b-fix (push onto the existing branch claude/city-home-1b, PR #3016)

Size: 2 files, about 40 lines (app/cloudflarePurge.ts, app/cloudflarePurge.test.ts).
Independent review r1 of #3016 head 3fe0a6d = BLOCK. Full text: docs/review/3016-r1.md on branch claude/review-3016-r1 (`git fetch origin claude/review-3016-r1` then `git show FETCH_HEAD:docs/review/3016-r1.md`). Fix only this.

F1 (BLOCK): addCity adds "/" to `pages` for london-gb. The final loop then pushes the prefix `${CF_SITE_HOST}/` = `www.bachatacalendar.co.uk/`, a prefix that matches EVERY URL on www, so most event writes would purge the whole www cache (and if Cloudflare rejects a bare-root prefix, the whole prefix request fails). The extra purge is NOT harmless.
Fix: keep "/" OUT of `pages`. Track it in a separate set (e.g. `rootPaths`); in the final loop add to `urls` only the exact URLs `${CF_SITE_ORIGIN}/` and `${CF_SITE_ORIGIN}/_root.data` (React Router's root single-fetch URL; the old `/.data` is dead), and NEVER a prefix for it. Keep it in `warm` (warm `/` only). Other cities: unchanged.
F2 (nit): covered by the `/_root.data` above.
Tests (app/cloudflarePurge.test.ts): london purge -> urls contain `https://www.bachatacalendar.co.uk/` and `/_root.data`, prefixes NEVER contain the bare host root (assert no prefix equals `${CF_SITE_HOST}/` and none is a prefix of another city path by being the root); other cities do not add "/"; warm has "/" for London. Prove the new prefix assertion FAILS on head 3fe0a6d first (run it before the fix) and say so in the PR body. Also fix the code comment that calls the purge "harmless" and the PR body line (purge runs with the switch off too; say what it purges).
Run: `npx vitest run app/cloudflarePurge.test.ts app/routes/api.revalidate.stateChange.test.ts app/cityCanonical.test.ts`, `npx tsc --noEmit -p .`. Do NOT touch anything else. Update PR body "Verified on real data" honestly.
