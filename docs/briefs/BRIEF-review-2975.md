# BRIEF: deep independent review of PR #2975 (Organiser S2.7, draft sync holes)

You are a read-only reviewer. You change no code. You write one review doc.

PR: 123constante/bachata-website #2975, branch `claude/organiser-s2-7-draft-sync-holes`. Review the head commit of that branch. Fetch it with `git fetch origin claude/organiser-s2-7-draft-sync-holes` and use `git rev-parse FETCH_HEAD` for the head sha. Compare against `origin/main`.
Spec: `brief/organiser-s2-7-draft-sync-holes`, file `docs/briefs/BRIEF-organiser-s2-7-draft-sync-holes.md`. Earlier review that raised the items: `origin/claude/review-2974-r1`, file `docs/review/2974-r1.md` (items A1, A2, N1, N3).

Deep tier: this changes saves logic, and one change (N1) alters behaviour with the switch OFF, on the Save path real organisers use today.

## Check
1. A1: after a lost reply the stored copy (`rememberEarly`) matches `fieldsSent = null`; a reload then still sends a put-back value. Try to break it.
2. A2: `earlyCreate` catch when the create was not answered; Save writes the name. Look for any other path where `fieldsSent` stays wrong.
3. N1: Save's create step now sends a city only with a Venue and only that Venue's city. Read `apply_aggregate_write_p5` and `_cmd_series_upsert_p5` on prod (read-only SELECT through `node ~/.claude/bin/prod-sql.mjs --read`, or the Supabase connector) and confirm the rule `city_follows_venue`. Check: a Venue whose city lookup fails; an event whose Venue changes; a contributor; the organiser-city fallback in `resolveCreateCityId` and `createCity.ts`. Does any event that used to save now fail, or lose its city, with the switch OFF? Is there any place that needs the city and now gets none (lists, filters, go-live rules)?
4. N3: the 10 s gap on hide. Leaving the screen, `pagehide` with `persisted === false`, and Save always send. Check `pagehide` with `persisted === true`, repeated hides, and the 60 s timer.
5. Switch OFF: list every behaviour difference from main. Only N1 is meant to differ.
6. Tests: run `npx vitest run src/modules/organiser/p3/new`; run the new tests against main's `useCreateSave.ts` and confirm the PR's claim of which fail; run 5 or more mutations of the new code and name those that survive. Typed input must never be lost on any error.
7. Scope: 5 files, 250 lines, no migration, no admin change. `npx tsc --noEmit -p .` and `npm run check:mojibake`.

## Output
Branch `claude/review-2975-r1`, file `docs/review/2975-r1.md`. First line: `# Review PR #2975 r1, head <40-hex sha>`. Then `## Verdict: PASS` or `PASS WITH NITS` or `BLOCK`, then `## Hard-tier: PASS` or `FAIL`. Then: Blocking, Fix before switch-on, Nits, Checks (numbered as above, with what you ran), Not reviewed. Plain words, no secrets. Push the branch, end your last commit subject with the done marker the dispatch gives you.
