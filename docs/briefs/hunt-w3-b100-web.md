# Brief: fix(dancers): hidden test dancers stay out of the list and the sitemap (B100)
Brief-version: 2
Branch: claude/hunt-w3-b100-web
Lane: careful, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 10 files, 250 lines
Design: no new screen. The /dancers list shows the same cards, minus the hidden test profiles.

## Goal
Visitors and Google no longer see the three hidden test dancers in lists.

## What main lacks
- The website never asks which dancers are hidden -- grep: dancer_directory_hidden_ids_v1 in src

## Database (already live on prod; do not write SQL)
- dancer_directory_hidden_ids_v1() returns uuid[] (never NULL; {} when none). anon may execute. Today it returns 3 ids.
- The RPC may be missing from generated types. Copy the single-cast pattern in src/lib/organiserDirectoryHiddenIds.ts.

## Files
- src/lib/dancerDirectoryHiddenIds.ts (new, copy of the organiser one for dancers)
- app/lib/peopleListRows.ts
- src/pages/Dancers.tsx
- app/routes/sitemap.tsx
- app/routes/dancers.tsx
- tests beside them and in tests/

## What to build
1. One helper: fetch the ids once per read (never per id) and drop those rows. An RPC error throws.
2. loadDancerRows (app/lib/peopleListRows.ts) and fetchDancers (src/pages/Dancers.tsx): subtract the hidden ids. A failed hidden-ids read takes the same path as a failed dancer query today. Never show the unfiltered list on a failed read.
3. Sitemap: subtract the hidden ids from the /dancers/:id URLs only. A failed read is a sitemap error, as for organisers. Do not change the /teachers URLs or their slug and lastmod data.
4. app/routes/dancers.tsx: a hidden dancer's page is noindex. No 404. A failed hidden-ids read must not break the page: render it and cache it briefly, as other degraded reads do. Check that nothing on the client removes the noindex after load.
5. Grep for other public lists or counts built from dancer_profiles. Do not change them; name any you find in the PR body.

## Tests (each red on unfixed code first)
- A hidden id is absent from the loader rows, the client page list and the sitemap.
- A failed hidden-ids read: list shows its failure state, sitemap errors, profile page still renders.
- A hidden profile page is noindex; an ordinary one with a photo is not.

## Rules
- Never run `gh api`. Read files with git.
- Run your own tests, typecheck and the CI checks that fail most before the last push.
- Put a "Verified on real data" block with an honest "Not verified" in the PR body, from the repo PR template.
- Use HTML entities for punctuation in JSX.

## Six situations
- Signed out: the RPC is callable signed out; same result for everyone.
- No signal: the page's existing failure box and retry; no typed input on this screen.
- Reload or Back: read again; nothing stored.
- Second save: nothing is saved.
- Account type: same for every account type, including the hidden dancer's own.
- Off or not loaded: while loading, show the existing loading state, never unfiltered rows.
