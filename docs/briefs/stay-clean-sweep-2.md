# Stay clean, sweep 2: delete two old switches (teachersDirectory, personHub)

Repo `123constante/bachata-website`. Branch `claude/stay-clean-sweep-2` from `origin/main`, one PR.
Size: 45 files, 900 lines
Over the 5-file cap on purpose: the owner-picked stay-clean plan says one switch group is one worker, one pass (mostly deletions).
Design: none. No screen may change: both switches have been ON in production for 47 days or more.

Read this brief with `git fetch origin brief/stay-clean-sweep-2 && git show FETCH_HEAD:docs/briefs/stay-clean-sweep-2.md`.

## Do
For `flags.teachersDirectory` (`VITE_ENABLE_TEACHERS_DIRECTORY`) first, then `flags.personHub` (`VITE_ENABLE_PERSON_HUB`). Commit and push after each switch.
- Keep the ON behaviour, delete the OFF behaviour and the switch itself. Read every condition carefully: `!flags.x`, `a ? b : c`, `flags.x || other`.
- These switches are also read outside React: `middleware.ts`, `app/cityCanonical.ts`, `app/routes/sitemap.tsx`, `app/cloudflarePurge.ts`, the Playwright configs. The server paths must keep the ON output exactly.
- Delete code, components, styles and exports that only the OFF path used. Prove each has no other importer before deleting.
- Remove the names from `src/lib/featureFlags.ts`, `.env.example`, comments, test mocks, and every script, workflow or walk list that names them (grep the whole repo, `docs/` excluded).
- Tests: delete the flag-OFF cases and their snapshots; keep the ON cases and keep them green.

## Do not
- Do not touch `src/modules/organiser/p3/**`, any other switch, any database object, `package.json` or the lockfile.
- Do not rewrite code that works. Only delete and simplify the conditions.
- Do not change Vercel environment values.
- If a switch cannot be removed without editing `src/modules/organiser/p3/**`, leave that switch and say why.

## Done
- `git grep -E "teachersDirectory|TEACHERS_DIRECTORY|personHub|PERSON_HUB" -- . ':!docs'` finds no switch use.
- `npx tsc --noEmit -p .`, unit tests, `npm run lint`, the build and `node scripts/check-knip.mjs` are green. Do not add to `scripts/knip-baseline.json`; delete the code Knip reports. An export left used only inside its own file loses the `export` word.
- Walk at 390x844 on the preview with the same environment values: the teachers directory, one teacher page, one DJ page, one dancer page, `/sitemap.xml`. Say exactly what was and was not seen.
- PR body lists every deleted file and each condition that was simplified.
