# Inventory: organiser S2.14 (G3 keys across a reload, N3 close-flush header)

Brief: `brief/organiser-s2-14-g3-keys-and-header` (v2). Sources: review 2978-r1 G3 (probes D, D2), review 2986-r1 N1, N2, N3.

| # | Item | Where | Test | State |
|---|------|-------|------|-------|
| 1 | G3: the keys a create carries are written to this tab's storage (`p3-create-draft:sent`, keyed by series id) BEFORE the create send, early path and Save path both | `useCreateSave.ts` `noteCreateKeys` | (a), (b) | covered |
| 2 | G3: read at boot into `createSentKeys` (only for the same series id), so the existing lost-reply branches clear an emptied field after a reload | `useCreateSave.ts` `createSentKeys` init | (a) switch ON, (b) switch OFF | covered |
| 3 | G3: cleared with the draft (`forgetStoredDraft`: success and Discard) | `forgetStoredDraft` | (a) asserts storage empty after Save lands | covered |
| 4 | G3: a create the server answered with a refusal (not offline, not a lost reply) and no row puts the stored entry back as it was before that send | `useCreateSave.ts` early catch + Save catch | (c) | covered |
| 5 | N3: the close-flush direct send carries `Content-Profile: public` (with `apikey`, `Authorization`, JSON type) | `selfServeApi.ts` `runSeriesCommandKeepalive` | (d) | covered |

Coverage: covered 5 of 5.

Option chosen: the review's first option (keys in tab storage, written before each create send, read at boot). The second (clear every optional key the form does not hold on a found row) was not taken: it would also clear keys no create ever carried.

Not equal yet (N3): `X-Client-Info`. supabase-js sets it from its own version constant (`supabase-js-web/<version>`), which this file cannot read without the client; the brief says add it only if it can. It is a telemetry header; the API does not route on it. With `Content-Profile: public` the schema is now the same as the normal send.

Left (line budget): review 2986-r1 N1 (pin "replace, never push" for the sid effect) and N2 (the switch guard in `pick()`). Both live in `CreateStepsV2.tsx` tests, outside this brief's file list. Left for a later slice.

Rules kept: one write wins, at most one sync a minute, the hide gap, close flush, R1, R2 (S2.6 to S2.13) are untouched; no line touches the form or the stored draft's fields; typed input is never dropped on any error path.

### PR body

Organiser create (S2.14): the keys a create carried now outlive a reload (review 2978-r1 G3), and the close-flush direct send carries `Content-Profile: public` like the normal send (review 2986-r1 N3). Brief: `brief/organiser-s2-14-g3-keys-and-header`. Inventory: `docs/INVENTORY-organiser-s2-14.md` (covered 5 of 5).

- G3: before each create send (early and Save), its keys go to tab storage `p3-create-draft:sent` (keyed by series id); read at boot into `createSentKeys`; cleared by `forgetStoredDraft` (success, Discard); a create the server answered with a refusal and no row puts the entry back as it was.
- N3: `'Content-Profile': 'public'` on `runSeriesCommandKeepalive`. `X-Client-Info` not added (supabase-js version not readable without the client).
- Left: review 2986-r1 N1, N2 pins (in `CreateStepsV2.tsx` tests, outside the file list).

| CI job | Local result |
|---|---|
| unit (`npx vitest run src/modules/organiser/p3/new`) | 28 files, 655 tests passed |
| tsc (`npx tsc --noEmit -p .`) | exit 0 |
| architecture-guard mojibake (`npm run check:mojibake`) | clean, 3528 files |
| lint chain (`npm run lint`) | exit 1: no-social-word, lint:architecture, rpc-typing, wallclock-brand fail on files and lines this PR does not touch; not compared against main |
| perf-budget (`npm run build`, budgets) | build exit 0; budget scripts could not measure here (manifest/prerender layout), unrelated to this .ts-only change |
| e2e-smoke, db-contract-check (live) | not run |

## Verified on real data
- Shapes surveyed: none read from prod this run; the shapes are the review's probes D, D2 (lost create reply plus failed read-back plus reload plus emptied description), rebuilt as hook tests with the RPC mocked.
- Checks run: new tests (a) D switch ON, (b) D2 switch OFF, (d) header: red on main, green here; (c) refused-with-no-row: green on main (main stores nothing) and red with the undo line removed; vitest p3/new 655 passed; tsc 0 errors; mojibake clean; build ok.
- NOT verified: a real reload in a browser against prod; that the API accepts the direct send with `Content-Profile: public` on prod (read from postgrest-js behaviour, not sent); e2e-smoke and live DB checks; the lint chain's four red links against main.

## Phone QA
- Sizes checked: 390x844 not walked; the worker did not walk 390x844 (no screen or style file changed; only hook logic, an API header and tests).
- Walked: nothing; no browser walk was done.
- Not verified: the reload path on a real phone (G2 phone walk still open from review 2978-r1).

PR: not opened by the worker (the dispatch forbids `gh api`; `gh pr` is refused here). Open it from branch `claude/organiser-s2-14-g3-keys-and-header` with this body. Preview URL: not read (Vercel API blocked by this session's network policy).

### Handover

- Done: G3 fix, N3 header, tests (a)-(d), inventory.
- Left: open the PR; review 2986-r1 N1/N2 pins; phone walk (G2); compare the four red lint links against main.
