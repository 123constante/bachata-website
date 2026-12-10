# BRIEF S2.7: close the holes the S2.6 review found (organiserDraftV2 stays OFF, except item 3)

Size: 3 files, 200 lines.
Branch: `claude/organiser-s2-7-draft-sync-holes`. One PR, max 5 files, 250 lines. Saves logic only: no new screen, no new text. Inventory: write INVENTORY.md and a coverage line (covered N of N) before code.

Source: branch `claude/review-2974-r1`, file `docs/review/2974-r1.md` (items A1, A2, N1, N3). Use `git fetch origin claude/review-2974-r1` then `git show FETCH_HEAD:docs/review/2974-r1.md`. S2.6 (#2974) is merged; work on top of main.

## Do-not-start check
`src/modules/organiser/p3/new/useCreateSave.ts` on main has `draftCity`, `ensureCity`, `syncNow`, `rememberEarly`, `earlyCreate`. If not, STOP and say so.

## Fixes (all in `useCreateSave.ts` unless said)
1. **A1.** Right after `fieldsSent.current = null` on a network failure, call `rememberEarly()` so the stored copy no longer names the older value (a reload then still sends).
2. **A2.** In `earlyCreate`'s catch: when the create itself was not answered, set `fieldsSent.current = null` instead of recording the new payload as "what the server has" (`sentFields()`), so Save writes the name.
3. **N1 (this one is on the switch-OFF path; real organisers hit it: 17 refused creates on prod).** Save's own create step (`ensureCity`, used by the plan) sends the organiser page's city with no Venue, and prod refuses it (`city_follows_venue`). Use the same rule as `draftCity`: send a city only together with a Venue and only that Venue's city; otherwise leave the key out. This changes behaviour with the switch OFF on purpose: it only stops sending a value prod refuses. State this in the PR body.
4. **N3.** A hidden-tab or page-hide send waits at least 10 seconds after the last send (a changed payload still goes on leaving or Save).

## Failure list (test each, name each test in the PR body; run each new test against unfixed main first and say it failed there)
A1 lost reply then reload then value put back still sends; A2 lost create reply then changed name still writes the name on Save; N1 Save with page city and no Venue leaves the city out, with a Venue sends that Venue's city; N1 switch OFF same; N3 five hides in 10 s send once; Save inside 10 s still sends; typed input kept on every refusal.

## Files
`useCreateSave.ts`, a new test file `serverDraft.holes.test.tsx` under `src/modules/organiser/p3/new/__tests__/`, edits to any old test that asserts the page city on Save. Nothing else. More than 5 files or 250 lines: STOP and say so.

## Done
`npx tsc --noEmit -p .` 0 errors; `npm run test:unit -- src/modules/organiser/p3/new` green; `npm run check:mojibake` clean. PR body filled: `## Verified on real data` (read-only counts: refused `city_follows_venue` creates by non-admins, last 30 days), `## Not verified`. Docs/tests/logic only: delete the Phone QA section. Leave the filled body in your last commit message if you cannot open the PR.
