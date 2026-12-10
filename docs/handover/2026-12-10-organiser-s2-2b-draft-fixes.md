# Handover: S2.2b organiser draft fixes (website), 2026-12-10

Branch `claude/organiser-s2-2b-draft-fixes`, brief `docs/briefs/BRIEF-organiser-s2-2b-draft-fixes.md` (sha 38fc7a4). Switch `organiserDraftV2` stays OFF.

- **Done:** B1 and B2 from review 2963-r1, plus 5 findings from one code-review round; 395 tests green; tsc 0 errors in branch files.
- **PR:** NOT opened by the worker (the task forbids `gh api`; plain git only). Open it from the branch and paste the body below. Then check per-job CI and add the Vercel preview URL (api.vercel.com was blocked here).
- **Before switch ON:** walk 390x844 on a flagged preview: type a name, fill fields, reload (the form must stay), switch off the network during a sync (No signal, text kept), then Save.

---

## Summary
S2.2b: fixes the two switch-on blockers from review 2963-r1 (B1, B2). Switch `organiserDraftV2` stays OFF.
- B1: a key the early create carried and the form has since emptied is sent from one table, `EMPTIED_VALUE` (useCreateSave.ts): `default_passes: []`, null for the rest.
- B2: on boot with `created` + matching `sid` + this tab's early marker, the form keeps the stored draft and syncs what was typed since (same upsert path, `fieldsSent`). After the early create, every change syncs about 800 ms later.
- Code review round (1, saves = risky): fixed 5 findings in the new sync (one key per send so an undone value is written again; emptied later-added keys are cleared; a change during a send is sent after; Save taking over stops the sync and the marker; an onboarding refusal stops auto sync).

Deviation: the brief named a new `__tests__/serverDraft.fixes.test.tsx`. The debounced sync changes two expectations in `serverDraft.flagOff.test.tsx` (reply lost now = create + 1 sync; reload after create now keeps the form), so the new tests went into that file instead, to keep within 4 files. Lines: 275 added in code + tests (cap 300). The handover doc is extra because it carries this PR body (the worker may not run gh api, so it could not open the PR).

## Scope
3 source/test files + 1 handover doc. No admin/DB change, no dependency, no styling. CreateStepsV2 (organiserLookCreate) never runs the early create and is unchanged.

## Inventory
| Item | Where (file:line on main 5f62d6d) | Null / empty / absent on the server | How verified |
|---|---|---|---|
| name, format, timezone | model.ts:363 (createDraftPayload, seriesCommands.ts:314) | always present, never emptied (blank name = draftBlock, nothing sent) | code read |
| default_start_date | model.ts:364 | null clears (dispatcher skips JSON null, handler NULLIF) | review 2963-r1 B1 (prod body read there); prod survey: column nullable |
| default_venue_id | model.ts:365 | null clears | review B1; survey: 602+11 rows hold null |
| default_city_id | model.ts:366 | null clears | review B1 (only emptied if the resolver returns null) |
| payment_methods | model.ts:367 | null clears (_payment_methods_problem_v1('null') = no problem) | review B1; survey: null in 768 rows |
| default_passes | model.ts:368 | null REFUSED ("must be an array of prices"); [] clears | review B1; survey: 0 of 781 rows null, 769 hold [] |
| default_ticket_url | model.ts:369 | null clears | review B1 |
| default_description | model.ts:370 | null clears | review B1; survey: null in 631 rows |
| reader of `created` | CreateFlow.tsx:72, 141, 183, 385, 547; CreateStepsV2.tsx:40, 327; CreateStepsV2.parts.tsx:87; model.ts:124, 477; serverDraft.ts:31 | - | grep |
| reader of `?sid=` / LANDED_PARAM | useCreateSave.ts:57, 134; CreateFlow.tsx:166; CreateStepsV2.tsx:54 | - | grep |
| boot path bootDraft | CreateFlow.tsx:139-146 (changed); CreateStepsV2.tsx:37-44 (copy, never early: no earlyOn passed, unchanged) | - | code read |
| leave guard | CreateFlow.tsx:242-270 (`leaveSheetNeeded` = !created, so off after create; unchanged) | - | code read |

covered 12 of 12, GAP 0 for keys (server behaviour for 6 keys rests on the review's prod read, not re-read here: the brief says prod function bodies are not available to this worker).

## Failure list (tests, all in serverDraft.flagOff.test.tsx, describe "S2.2b draft fixes")
- Emptied each carried key then Save: "B1 emptied %s is sent as %j; keys never carried stay out" (7 keys)
- Free ticked after prices: "B1 Free ticked after prices: default_passes goes as [] (never null)"
- Reload mid-typing after create: "B2 reload mid-typing after create: the form stays, typed fields go once at the read version"
- Reload after the sync landed: "B2 reload after the sync landed: no second send"
- Two tabs: "two tabs: a tab without this storage opening the link starts blank and sends nothing"
- Offline during sync / version clash during sync: "sync refused (offline|version clash): typing kept, message shows, Try again reads the version and resends"
- Sync while Save is pressed: "sync while Save is pressed: one fields write, then the save goes on"
- sid not matching / Save-path draft: "sid that does not match: blank form as on main; a Save-path draft (no marker) still opens its page" (note: on main a mismatched sid starts blank, not the event page; kept as main)
- Switch OFF: "switch OFF: the same reload opens the event page, nothing sent (main)"
- Review fixes: "review: a value undone and typed again is written again", "review: a field sent after the create and emptied later (after a reload) is cleared"
- Mutation: reverting B1 (null for passes) fails 2 tests; disabling the B2 resume fails 3; removing the Save-waits-for-sync line fails 1.

## Verified
- `npx vitest run src/modules/organiser/p3/new`: 19 files, 395 tests passed.
- `tsc -p tsconfig.app.json --noEmit` on 727eb60: 0 errors in branch files.
- eslint on the 3 touched files: 0 problems. `npm run check:mojibake`: clean.

## Not verified
- Browser walk at 390x844 with the switch ON (needs an organiser login on a preview with VITE_ENABLE_ORGANISER_DRAFT_V2=true).
- A real create/upsert against prod (connector is read-only); `default_passes: []` accepted is the review's prod read, not exercised.
- Whether the server caches a refused reply under its idempotency key (a new key is used after any answered send, so it does not matter here).
- PR checks per job and the Vercel preview URL (api.vercel.com blocked by the network policy).
- Pre-existing, named not fixed: the city is resolved once (early create or Save) and not again when a venue in another city is picked later.

## Verified on real data
- Shapes surveyed: event_series_p5 by lifecycle (781 rows, counts only, read-only): default_passes is never NULL (769 hold [], 12 hold prices), payment_methods/venue/description are NULL in many rows, so [] for passes and null for the rest match the stored shapes.
- Checks run: vitest p3/new (395 pass), tsc app config (0 errors in branch files), eslint touched files, check:mojibake, mutation runs listed above.
- NOT verified: a real write on prod; the browser walk with the switch ON.

## Phone QA
- Sizes checked: 390x844 not walked (switch OFF at merge; switch ON needs an organiser login and a flagged preview). Switch OFF is unchanged on screen.
- Walked: none in a browser; the form, the refused card and the No signal banner are covered by jsdom tests only.
- Not verified: the reload-keeps-form path and the "Your draft is saved, but not all of it" card on a phone.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiDfE1pmzHjgaMyDGe5
