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

(see the PR; kept in sync there)
