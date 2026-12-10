# INVENTORY: Organiser S2.13, close flush and sid (switch organiserDraftV2 stays OFF)

Brief: `brief/organiser-s2-13:docs/briefs/BRIEF-organiser-s2-13-v2-close-flush-and-sid.md`.
Branch `claude/organiser-s2-13-v2-close-flush-and-sid`, from `main` c93254b (S2.12 #2981 merged).

## Coverage: covered 3 of 3

| # | Item | Fix | Test (fails on unfixed code) |
|---|------|-----|------------------------------|
| 1 | Problem 1: text typed just before the page closes | keepalive send on pagehide / hidden tab | `pagehide (not kept) before the debounce ends...`, `tab hidden before the debounce ends...` |
| 2 | R1: Back to step 1, same kind again drops `sid` | `KindTilesStep.pick()` keeps the held draft and its `sid` | `R1 ... keeps sid; a reload keeps the name and there is one create in total` |
| 3 | R2: second phone back at step 2 has no `sid` | one effect in `CreateStepsV2.tsx`: put the held `sid` back, replace only | `R2 ... the link gets sid back by replace and a reload keeps the name` |

Switch OFF pins (pass on main and on the branch): pagehide sends nothing; re-tapping the kind gives a link with no `sid` and sends nothing; a different kind still starts blank (switch ON).

## Problem 1: the real cause (proved, not assumed)

The flush itself runs: on `pagehide` (persisted false) and on a hidden tab, `flush()` clears the sync timer and calls
`syncNow()` with the newest draft (the change IS in `syncLatest`; the 60 s timer after the create was the only thing
holding it, which is why the walk's text was still unsent 1.2 s later). The gap rules do not skip it (`lastHideSendAt` is 0).
What kills it is the send:

1. `runSeriesCommand` is `supabase.rpc(...)`. supabase-js 2.120 wraps every request in `fetchWithAuth`, which first
   awaits `_getSessionToken()` -> `auth.getSession()` (the auth lock and storage read; `node_modules/@supabase/supabase-js/dist/index.cjs` lines 328, 775, 947 to 951). That is real async work, not a microtask, so on a closing page the request never leaves (walk: "full page load away, no command sent").
2. When it does leave (hidden tab, then closed), it is a plain fetch with no `keepalive`, so the browser cancels it on unload (walk: "request started but never finished").

Proof: the new Problem 1 tests let only the microtasks of the event's own turn run (no later task, as on a closing page)
and require one `fetch(..., { keepalive: true })` carrying the new text. On unfixed code they fail (0 sends in that turn).

Fix, narrowest layer: a sixth file, `src/modules/organiser/shared/selfServeApi.ts`, gets `runSeriesCommandKeepalive(env, token)`
(the same RPC by direct `fetch` with `keepalive: true`, as `src/lib/eventLinkClicks.ts`; the same error shape). The hook holds
the signed-in token from `supabase.auth.onAuthStateChange` (no await at send time) and, on pagehide/hidden only, sends with it
using the city it already looked up (no lookup on a closing page; an unknown city is left out, never null). If no token is
held or it has under 60 s left (the normal send refreshes it), the venue's city was not looked up yet, or the version is unknown (`stale`, e.g. just after a reload), it falls back to the normal send as before. The S2.6 to
S2.10 rules are untouched: one write at a time, at most one timed sync a minute, the hide gap, Save waits for a sync.

Known limits (not in this job): a sync already in flight when the page closes queues the next one as before (that one is
a normal send). A name typed before the early create lands (the create still pending) is not covered by this fix.

## Problems 2 and 3

- `CreateStepsV2.parts.tsx` `pick()`: when the stored draft is created, is the same kind, the step-1 screen is that kind
  (`current`), and the link's `sid` is that draft's id, the draft is kept and `&sid=` goes on the new link. Anything else
  behaves as on main (a different kind starts blank).
- `CreateStepsV2.tsx`: one effect. While the switch is ON and the screen holds a created draft, a link with no `sid` or
  another one gets the held `sid` by `setParams(..., { replace: true })`. Never a push (the R2 test checks history length).

## Code review (one round, before commit)

Subagent review of the staged diff. Fixed: (1) hidden-tab send with an expired token would show a refusal: the held token is used only with over 60 s left, else the normal send (test added); (2) a closing send with a venue whose city was not looked up could be refused by city_follows_venue: it now takes the normal send; (3) the re-tap rule did not check the switch: `held` now requires `organiserDraftV2`. Not fixed (pre-existing, not made worse): a send already in flight at close queues the next one as a normal send.

## Files (6, about 340 lines)

`useCreateSave.ts`, `CreateStepsV2.tsx`, `CreateStepsV2.parts.tsx`, `selfServeApi.ts` (sixth file, see above),
`__tests__/createStepsV2.closeFlush.test.tsx`, this doc. No migration, no admin change.

## Handover

- Code commit dc2abc4 pushed. tsc run on dc2abc4: 0 errors in branch files (`npx tsc --noEmit -p .` exit 0; `tsconfig.app.json` 25 errors, same as main, none in branch files).
- PR NOT opened by the worker: the dispatch forbids `gh api`, and no other GitHub write path exists here. Open it from this branch with the body below.
- Preview URL not read: api.vercel.com is blocked by this session's network policy (proxy 403). Needs owner: read the preview of this branch from Vercel.
- PR checks on GitHub not read (no `gh api`).
- Next: open the PR, re-run the Dell flag-on walk scenario 4 on the preview (close 1.2 s after typing; hidden then close; full page load away).

### PR body

## What
S2.13: text typed just before the page closes now reaches the server (keepalive send on pagehide / hidden tab), and `sid` stays on the link when the same kind is tapped again at step 1 (R1) and on the second phone back at step 2 (R2). Switch `organiserDraftV2` stays OFF; with it OFF nothing changes (pinned by tests).

Cause of the lost text: `supabase.rpc` awaits the auth session before it fetches, and its fetch has no keepalive, so on a closing page the request never leaves or is cancelled. Details in `docs/INVENTORY-organiser-s2-13.md`.

## Verified on real data
- Shapes surveyed: none read; this changes no read path and no query (send transport and link state only). Prod-shaped envelopes come from the existing fixtures (`rawWorkspace`).
- Checks run: `npx vitest run src/modules/organiser/p3/new` (27 files, 651 tests pass); the 4 new fix tests fail on unfixed code; `npx tsc --noEmit -p .` exit 0; `tsc -p tsconfig.app.json`: 25 errors, same as main, 0 in touched files; `npm run check:mojibake` clean; eslint on touched files: same 2 errors and 12 warnings as main.
- NOT verified: a real phone or real browser closing a tab (keepalive behaviour is from the platform spec and the repo's existing use); the real token refresh path; no Supabase query was run.

## Phone QA
- Sizes checked: 390x844 not walked by the worker; jsdom tests only.
- Walked: none; the worker did not walk 390x844.
- Not verified: the Dell flag-on walk of scenario 4 (close 1.2 s after typing) must be re-run on the preview before the switch goes on.
