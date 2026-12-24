# N+1 sweep 2, website half: handover

Branch `claude/n1s2-web-batch`. Ticket dt_c73af4693099. PR #3607 (opened by the bot); its body must be pasted from "PR body" below (this session could not edit PRs: gh porcelain is refused and gh api is barred by the task).

## Done
Items 0 to 9 and 13. See the table in the PR body.

## Left
1. Items 12, 32, 33 (held ratings, DancerBell, RateNudge). `check:dancer-area-isolation` refuses a PR that mixes src/modules/dancer-app with shared files, so they need their own PR after this one merges.
   - Decision for the orchestrator: that PR also changes src/hooks/useSeriesLevelRating.ts. The check accepts that only if the hook is a seam in scripts/dancer-area-isolation-allowlist.json (its own test, src/hooks/__tests__/seriesLevelBatch.test.tsx, too). It also uses src/lib/batchRpc.ts, which this PR already adds.
   - Apply: save the block under "Dancer patch" as a file, then `git apply --ignore-whitespace <file>`. Its tests passed together with this branch's code before the split.
2. Paste the PR body.
3. eslint: TicketsEntry.tsx now shows 5 findings (set-state-in-effect, refs) that eslint did not show for main's version of the file. They sit on lines this change did not write. The trailing eslint link does not gate, but the pre-ship ratchet may count them. pre-ship was not run.

## Verified / not verified
- tsc run on the final code: 0 errors in branch files.
- full unit suite on the branch: 42,808 passed, 19 failed. 17 of those fail the same way on main in this sandbox (live database contract tests with no network, and integrityCouldNotRun). The other 2 are resolved: a temporary walk spec, now deleted, and one count assertion, fixed and re-run green. App typecheck: 0 errors. Knip, dancer isolation, mojibake and integrity pass. Lint chain: 7 links are red on main too, with the same output. check:onboarding-write-doors was red on this branch only and is fixed here (three wrapper functions listed with their reason). check:images is red the same way on main.
- Browser: Cancel the event at 390x844 on a fake backend sent one organiser_date_commands_batch_v1 call.
- Not verified: a real save on production, the other changed screens in a browser, 320 px, a real phone, the e2e gate lists (test:e2e, test:e2e:p3), CI results.

## Good to know
- An all-or-nothing refusal means nothing in that call was saved; `batchIndex` on the thrown error is the refused item.
- A single item still uses the single function, so older fakes keep working. tests/helpers/batchRpcFake.ts and src/lib/__tests__/helpers/fakeBatch.ts answer the batch saves.

## PR body

## Summary
The website now sends one batch call where it sent one request per item (N+1 sweep 2, website half). The database functions are already live (admin PR 3705). No visible change, no new switch.

| Item | What | Requests before | After |
|---|---|---|---|
| 0 | Teachers on this and later nights | 1 per night (max 53) | 1 per 60 nights |
| 1 | Cancel the event | 1 per night (max 53) | 1 per 100 |
| 2 | Bring back events, and Undo | 1 per night (max 36) | 1 per 100 |
| 3 | Level summary on past nights | 1 per series | 1 |
| 4 | Extra dates on a new event | 1 per date (max 30) | 1 |
| 5 | DJ list | 1 per 20 people | 1 per 100 (PostgREST answers 100 rows at most) |
| 6 | Promo code on a basket | 1 per line | 1 |
| 7 | Night prices, and Undo | 1 per ticket, plus put-backs | 1 |
| 8 | Switch how people pay | 1 per ticket, plus put-backs | 1 per status |
| 9 | Put all on sale | 1 per ticket | 1, each ticket still stands alone |
| 13 | Sitemap teacher lists | 1 per city | 1 per 100 cities |

One item alone still uses the single function. Signed-out visitors are never sent to the level batch (it is not open to them).

**Behaviour that changed, as briefed:** items 0, 1, 2 and 4 are all or nothing. One refused night leaves the whole call unsaved and shows that night's own words; before, the nights ahead of it stayed saved.

**Not in this PR: items 12, 32, 33.** They change files in src/modules/dancer-app, and the dancer isolation check refuses a PR that mixes those with shared files. They are written and tested; the patch is in docs/handover/n1-sweep2-web.md.

**Tests changed, and why:** tests that expected one call per item, or a put-back call after a refusal, now expect one call with nothing saved (the server undoes it). The Bring back "2 of 4" test now expects none came back. New tests count the calls: batchCalls, extraDatesBatch, seriesLevelBatch.

## Six situations
- Signed out: same refusals; level summaries keep the single call.
- No signal: typed input and ticks stay, same words, nothing shown as saved. Ticket status and prices that may have landed are put back.
- Reload or Back: the page re-reads what was saved.
- Second save: date commands keep their keys on a retry.
- Account type: the batch functions call the single ones, so the rules are the same per item.
- Function missing: the screen's normal error.

## Verified on real data
- Shapes surveyed: production, counts only: 60 series with 2 or more coming nights (max 53, none over 60), max 36 cancelled coming nights, max 12 ticket types per event, 42 DJs, 2 and 51 teachers in the two live cities. The live answers of the teacher list, promo and level batch functions match what the code reads.
- Checks run: full unit suite on the branch: 42,808 passed, 19 failed. 17 of those fail the same way on main in this sandbox (live database contract tests with no network, and integrityCouldNotRun). The other 2 are resolved: a temporary walk spec, now deleted, and one count assertion, fixed and re-run green. App typecheck: 0 errors. Knip, dancer isolation, mojibake and integrity pass. Lint chain: 7 links are red on main too, with the same output. check:onboarding-write-doors was red on this branch only and is fixed here (three wrapper functions listed with their reason). check:images is red the same way on main.
- NOT verified: a real save against production (read-only access); the save answers were checked against the live function source instead.
## Phone QA
- Sizes checked: 390x844 with a fake backend
- Walked: Cancel the event on a weekly series: one organiser_date_commands_batch_v1 call, "Event cancelled" shown, nothing spills sideways.
- Not verified: the other changed screens in a browser (covered by component tests), and a real phone.

## Dancer patch

```diff
diff --git a/src/hooks/__tests__/seriesLevelBatch.test.tsx b/src/hooks/__tests__/seriesLevelBatch.test.tsx
index ada565c..4d7fd95 100644
--- a/src/hooks/__tests__/seriesLevelBatch.test.tsx
+++ b/src/hooks/__tests__/seriesLevelBatch.test.tsx
@@ -4,11 +4,12 @@ import { cleanup, renderHook, waitFor } from '@testing-library/react';
 import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
 import type { ReactNode } from 'react';
 
-/** N+1 sweep 2, item 3: a list of rows is one read. */
+/** N+1 sweep 2, items 3, 32, 33: a list of rows, or of candidates, is one read. */
 const h = vi.hoisted(() => ({ rpc: vi.fn(), user: null as null | { id: string; is_anonymous?: boolean } }));
 vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: h.rpc } }));
+vi.mock('@/integrations/supabase/getSupabase', () => ({ getSupabase: async () => ({ rpc: h.rpc }) }));
 vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: h.user }) }));
-import { useSeriesLevelRating } from '../useSeriesLevelRating';
+import { useFirstUnrated, useSeriesLevelRating } from '../useSeriesLevelRating';
 
 const wrapper = () => {
   const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
@@ -34,3 +35,23 @@ describe('useSeriesLevelRating in a list', () => {
     expect(new Set(names())).toEqual(new Set(['series_level_summary_p5_v1']));
   });
 });
+
+describe('useFirstUnrated', () => {
+  const ask = (ids: (string | null)[]) => renderHook(() => useFirstUnrated(ids), { wrapper: wrapper() });
+  it('five candidates are one read; rated and not-public ones are passed over', async () => {
+    h.rpc.mockResolvedValue({ data: { ok: true, levels: { a: 'mixed', c: null, d: null } }, error: null });
+    const { result } = ask(['a', 'b', null, 'c', 'd']);
+    await waitFor(() => expect(result.current).toEqual({ seriesId: 'c', isLoading: false }));
+    expect(h.rpc.mock.calls).toEqual([['series_my_levels_p5_v1', { p_series_ids: ['a', 'b', 'c', 'd'] }]]);
+  });
+  it('a failed read shows nothing and is not stuck loading', async () => {
+    h.rpc.mockResolvedValue({ data: null, error: { message: 'Failed to fetch' } });
+    const { result } = ask(['a']);
+    await waitFor(() => expect(result.current).toEqual({ seriesId: null, isLoading: false }));
+  });
+  it.each([['signed out', null], ['guest', { id: 'g', is_anonymous: true }]])('%s: no read, nothing to rate', (_l, user) => {
+    h.user = user;
+    expect(ask(['a']).result.current).toEqual({ seriesId: null, isLoading: false });
+    expect(h.rpc).not.toHaveBeenCalled();
+  });
+});
diff --git a/src/hooks/useSeriesLevelRating.ts b/src/hooks/useSeriesLevelRating.ts
index 7a33f93..cf1f28b 100644
--- a/src/hooks/useSeriesLevelRating.ts
+++ b/src/hooks/useSeriesLevelRating.ts
@@ -1,6 +1,7 @@
-import { useState } from 'react';
+import { useMemo, useState } from 'react';
 import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
 import { supabase } from '@/integrations/supabase/client';
+import { rpcLoose } from '@/integrations/supabase/rpcLoose';
 import { batchLoader } from '@/lib/batchRpc';
 import { useAuth } from '@/hooks/useAuth';
 import { stashPendingLevelRating } from '@/lib/pendingLevelRating';
@@ -43,6 +44,43 @@ const loadSummary = batchLoader<string>(200, (ids) =>
 const fetchSummary = async (seriesId: string, signedIn: boolean): Promise<SeriesLevelSummary | null> =>
   ((await (signedIn ? loadSummary(seriesId) : fetchOne(seriesId))) as SeriesLevelSummary | null) ?? null;
 
+/** My own level per series (series_my_levels_p5_v1). A save of a rating drops this key too. */
+export const MY_LEVELS_KEY = ['series-my-levels'] as const;
+
+const MY_LEVELS_MAX = 200;
+
+/** Series id -> my level (null = not rated). A series that is not public is left out. */
+const fetchMyLevels = async (ids: readonly string[]): Promise<Record<string, unknown>> => {
+  const out: Record<string, unknown> = {};
+  for (let i = 0; i < ids.length; i += MY_LEVELS_MAX) {
+    const { data, error } = await rpcLoose('series_my_levels_p5_v1', { p_series_ids: ids.slice(i, i + MY_LEVELS_MAX) });
+    if (error) throw error;
+    const body = data as { ok?: boolean; levels?: Record<string, unknown> } | null;
+    if (body?.ok !== true || !body.levels) throw new Error('levels_failed');
+    Object.assign(out, body.levels);
+  }
+  return out;
+};
+
+/**
+ * The first of `seriesIds` this person can rate and has not: one read for all of them. null when there is none, when
+ * they cannot rate (signed out, guest) and when the read failed.
+ */
+export const useFirstUnrated = (seriesIds: readonly (string | null | undefined)[]): { seriesId: string | null; isLoading: boolean } => {
+  const { user } = useAuth();
+  const canRate = Boolean(user?.id) && !user?.is_anonymous;
+  const joined = [...new Set(seriesIds.filter((id): id is string => Boolean(id)))].join(',');
+  const ids = useMemo(() => (joined ? joined.split(',') : []), [joined]);
+  const query = useQuery({
+    queryKey: [...MY_LEVELS_KEY, user?.id ?? null, joined],
+    queryFn: () => fetchMyLevels(ids),
+    enabled: canRate && ids.length > 0,
+    staleTime: 60_000,
+  });
+  const levels = query.data;
+  return { seriesId: (canRate && levels && ids.find((id) => id in levels && !levels[id])) || null, isLoading: query.isLoading };
+};
+
 /**
  * The message `rate_series_level_p5_v1` RAISEs when the caller's persona is not
  * complete (admin migration, same day as this). Matched as a substring: PostgREST
@@ -97,9 +135,11 @@ export const useSeriesLevelRating = (seriesId: string | null | undefined) => {
       if (error) throw error;
       return level;
     },
-    onSuccess: () =>
+    onSuccess: () => {
+      void queryClient.invalidateQueries({ queryKey: MY_LEVELS_KEY });
       // Returned so mutateAsync settles after the fresh summary is in, not before.
-      queryClient.invalidateQueries({ queryKey: ['series-level-summary', seriesId] }),
+      return queryClient.invalidateQueries({ queryKey: ['series-level-summary', seriesId] });
+    },
   });
 
   /**
diff --git a/src/modules/dancer-app/screens/__tests__/dancerRateS3.test.tsx b/src/modules/dancer-app/screens/__tests__/dancerRateS3.test.tsx
index 65aa273..396154d 100644
--- a/src/modules/dancer-app/screens/__tests__/dancerRateS3.test.tsx
+++ b/src/modules/dancer-app/screens/__tests__/dancerRateS3.test.tsx
@@ -15,17 +15,31 @@ import { renderInShell, resetShell } from '@/modules/dancer-app/shell/renderInSh
 import { CITY_LONDON, FAKE_USER_ID, makeProfile } from '@/modules/dancer-app/api/fixtures';
 import type { MyDancerEdit } from '@/modules/dancer-app/api/types';
 import { myDancerEditKey } from '@/modules/dancer-app/api/useMyDancerEdit';
+import { fakeBatchSave } from '@/lib/__tests__/helpers/fakeBatch';
 import { setTestUser, testAuth } from '@/modules/dancer-app/shell/testAuth';
 import { HELD_RATINGS_KEY, heldRatingsFor, holdRating } from '../nights/heldRatings';
 
 const FINISHED = { first_name: 'Ana', based_city_id: CITY_LONDON.id, dance_role: 'Follower', avatar_url: 'https://x.test/a.jpg', dance_started_year: 2018, favorite_styles: ['sensual'], buyer_roles: ['dancer'], looking_for_partner: null } as Partial<MyDancerEdit>;
 const DAY = 24 * 60 * 60 * 1000;
-const rated = () => rpc.mock.calls.filter((c) => c[0] === 'rate_series_level_p5_v1').map((c) => c[1].p_series_id as string).sort();
+type Sent = { series_id: string; level: string };
+/** The series asked for, across both functions (one rating uses the single one, more use the batch). */
+const rated = () => rpc.mock.calls.flatMap((c) => (c[0] === 'rate_series_level_p5_v1' ? [c[1].p_series_id as string]
+  : c[0] === 'rate_series_levels_batch_v1' ? (c[1].p_ratings as Sent[]).map((r) => r.series_id) : [])).sort();
+/** One more than fits in a call. */
+const MANY = Array.from({ length: 101 }, (_, i) => `s${100 + i}`);
+const rateCalls = () => rpc.mock.calls.filter((c) => /^rate_series_level/.test(c[0])).length;
+/** Every rating is saved, or answered by `answers` in order (a rejection loses the whole call). */
+const allRated = (args: { p_ratings: Sent[] }, answers: Array<() => Promise<unknown>> = []) =>
+  fakeBatchSave(args.p_ratings, false, () => (answers.shift()?.() ?? { data: {}, error: null }) as { data?: unknown; error?: unknown });
+const other = (name: string, args: { p_ratings: Sent[] }) => (name === 'rate_series_levels_batch_v1' ? allRated(args) : Promise.resolve({ data: null, error: null }));
 
 // Other shell RPCs share the mock, so the one-off behaviour is applied to rating calls only, in order.
 const firstRate = (...impls: Array<() => Promise<unknown>>) => {
   const queue = [...impls];
-  rpc.mockImplementation((name: string) => (name === 'rate_series_level_p5_v1' && queue.length ? queue.shift()!() : Promise.resolve({ data: null, error: null })));
+  rpc.mockImplementation((name: string, args: { p_ratings: Sent[] }) => {
+    if (name === 'rate_series_levels_batch_v1') return allRated(args, queue);
+    return name === 'rate_series_level_p5_v1' && queue.length ? queue.shift()!() : Promise.resolve({ data: null, error: null });
+  });
 };
 
 const open = (path: string, over: Partial<MyDancerEdit> = {}, enabled = true) => {
@@ -36,7 +50,7 @@ const open = (path: string, over: Partial<MyDancerEdit> = {}, enabled = true) =>
 beforeEach(() => {
   localStorage.clear();
   rpc.mockReset();
-  rpc.mockResolvedValue({ data: null, error: null });
+  rpc.mockImplementation(other);
   // The client's live session follows whoever the test has signed in.
   getSession.mockReset();
   getSession.mockImplementation(async () => ({ data: { session: testAuth.user ? { user: { id: testAuth.user.id } } : null }, error: null }));
@@ -63,6 +77,26 @@ describe('held ratings', () => {
     await waitFor(() => expect(rated()).toHaveLength(3));
     expect(rated()).toEqual(['s1', 's2', 's3']);
     await waitFor(() => expect(heldRatingsFor(FAKE_USER_ID)).toHaveLength(0));
+    expect(rateCalls()).toBe(1);
+    expect(getSession).toHaveBeenCalledTimes(1);
+  });
+
+  it('each rating stands alone: saved and refused-for-good leave, profile_incomplete stays', async () => {
+    ['s1', 's2', 's3'].forEach((s) => holdRating(FAKE_USER_ID, s, 'strong'));
+    firstRate(() => Promise.resolve({ data: {}, error: null }), () => Promise.resolve({ data: null, error: { code: 'P0002', message: 'event not found' } }),
+      () => Promise.resolve({ data: null, error: { code: '42501', message: 'profile_incomplete' } }));
+    open('/app/home');
+    await waitFor(() => expect(heldRatingsFor(FAKE_USER_ID).map((e) => e.seriesId)).toEqual(['s3']));
+    expect(rateCalls()).toBe(1);
+  });
+
+  it('an error about the whole call (even 22023) keeps every entry', async () => {
+    ['s1', 's2'].forEach((s) => holdRating(FAKE_USER_ID, s, 'strong'));
+    rpc.mockResolvedValue({ data: null, error: { code: '22023', message: 'at most 100 per call' } });
+    open('/app/home');
+    await waitFor(() => expect(rateCalls()).toBe(1));
+    await new Promise((r) => setTimeout(r, 50));
+    expect(heldRatingsFor(FAKE_USER_ID)).toHaveLength(2);
   });
 
   it('a newer tap on the same series replaces the older one', () => {
@@ -87,10 +121,10 @@ describe('held ratings', () => {
     expect(rated()).toHaveLength(1);
   });
 
-  it('a network error and profile_incomplete keep the entry, with no retry loop', async () => {
+  it('a network error keeps every entry, with no retry loop', async () => {
     holdRating(FAKE_USER_ID, 's1', 'mixed');
     holdRating(FAKE_USER_ID, 's2', 'mixed');
-    firstRate(() => Promise.reject(new Error('offline')), () => Promise.resolve({ data: null, error: { code: '42501', message: 'profile_incomplete' } }));
+    firstRate(() => Promise.reject(new Error('offline')));
     open('/app/home');
     await waitFor(() => expect(rated()).toHaveLength(2));
     await new Promise((r) => setTimeout(r, 150));
@@ -107,19 +141,18 @@ describe('held ratings', () => {
     expect(heldRatingsFor('someone-else')).toHaveLength(1);
   });
 
-  it('the person changes while the first send is pending: the second entry is not sent, and stays stored', async () => {
-    holdRating(FAKE_USER_ID, 's1', 'mixed');
-    holdRating(FAKE_USER_ID, 's2', 'mixed');
+  it('the person changes while the first call is pending: the second call is not sent, and its entry stays stored', async () => {
+    MANY.forEach((s) => holdRating(FAKE_USER_ID, s, 'mixed'));
     let release: (v: unknown) => void = () => {};
     firstRate(() => new Promise((r) => { release = r; }));
     const view = open('/app/home');
-    await waitFor(() => expect(rated()).toHaveLength(1));
+    await waitFor(() => expect(rateCalls()).toBe(1));
     setTestUser({ id: 'someone-else' });
     await act(async () => { view.queryClient.setQueryData(myDancerEditKey(FAKE_USER_ID), makeProfile({ ...FINISHED, first_name: 'Bea' })); await new Promise((r) => setTimeout(r, 20)); });
     await act(async () => { release({ data: null, error: null }); });
     await new Promise((r) => setTimeout(r, 150));
-    expect(rated()).toEqual(['s1']);
-    expect(heldRatingsFor(FAKE_USER_ID).map((e) => e.seriesId)).toEqual(['s2']);
+    expect(rateCalls()).toBe(1);
+    expect(heldRatingsFor(FAKE_USER_ID).map((e) => e.seriesId)).toEqual(['s200']);
   });
 
   it('a newer tap on the same event made while its send is pending survives', async () => {
@@ -136,41 +169,42 @@ describe('held ratings', () => {
   });
 
   it('the same person re-renders while a send is pending: no double send, and the run carries on', async () => {
-    ['s1', 's2'].forEach((s) => holdRating(FAKE_USER_ID, s, 'strong'));
+    MANY.forEach((s) => holdRating(FAKE_USER_ID, s, 'strong'));
     let release: (v: unknown) => void = () => {};
     firstRate(() => new Promise((r) => { release = r; }));
     const view = open('/app/home');
-    await waitFor(() => expect(rated()).toHaveLength(1));
+    await waitFor(() => expect(rateCalls()).toBe(1));
     await act(async () => { view.queryClient.setQueryData(myDancerEditKey(FAKE_USER_ID), makeProfile({ ...FINISHED, first_name: 'Bea' })); await new Promise((r) => setTimeout(r, 20)); });
     await act(async () => { release({ data: null, error: null }); });
     await waitFor(() => expect(heldRatingsFor(FAKE_USER_ID)).toHaveLength(0));
-    expect(rated()).toEqual(['s1', 's2']);
+    expect(rated()).toEqual(MANY);
+    expect(rateCalls()).toBe(2);
   });
 
   it('shell unmounted and another person signed in: a pending send released sends nothing more', async () => {
-    ['s1', 's2'].forEach((s) => holdRating(FAKE_USER_ID, s, 'mixed'));
+    MANY.forEach((s) => holdRating(FAKE_USER_ID, s, 'mixed'));
     let release: (v: unknown) => void = () => {};
     firstRate(() => new Promise((r) => { release = r; }));
     open('/app/home');
-    await waitFor(() => expect(rated()).toHaveLength(1));
+    await waitFor(() => expect(rateCalls()).toBe(1));
     cleanup();
     setTestUser({ id: 'someone-else' });
     await act(async () => { release({ data: null, error: null }); });
     await new Promise((r) => setTimeout(r, 100));
-    expect(rated()).toEqual(['s1']);
+    expect(rated()).toEqual(MANY.slice(0, 100));
   });
 
   it('shell unmounted, storage cleared, same person signed in again: a pending send released sends nothing more', async () => {
-    ['s1', 's2'].forEach((s) => holdRating(FAKE_USER_ID, s, 'mixed'));
+    MANY.forEach((s) => holdRating(FAKE_USER_ID, s, 'mixed'));
     let release: (v: unknown) => void = () => {};
     firstRate(() => new Promise((r) => { release = r; }));
     open('/app/home');
-    await waitFor(() => expect(rated()).toHaveLength(1));
+    await waitFor(() => expect(rateCalls()).toBe(1));
     cleanup();
     localStorage.clear();
     await act(async () => { release({ data: null, error: null }); });
     await new Promise((r) => setTimeout(r, 100));
-    expect(rated()).toEqual(['s1']);
+    expect(rated()).toEqual(MANY.slice(0, 100));
   });
 
   it('a failing session read stops the run and removes nothing', async () => {
diff --git a/src/modules/dancer-app/screens/home/RateNudge.tsx b/src/modules/dancer-app/screens/home/RateNudge.tsx
index 092a0a6..66152cb 100644
--- a/src/modules/dancer-app/screens/home/RateNudge.tsx
+++ b/src/modules/dancer-app/screens/home/RateNudge.tsx
@@ -1,7 +1,7 @@
 import { Link } from 'react-router-dom';
 import { Check, ChevronRight } from 'lucide-react';
 import { TILE_CLASS } from '../blocks';
-import { useSeriesLevelRating } from '@/hooks/useSeriesLevelRating';
+import { useFirstUnrated } from '@/hooks/useSeriesLevelRating';
 import type { Night } from '../nights/nightsModel';
 import { nightsPath, shortDate } from '../nights/nightsDates';
 import { londonDaysBetweenKeys } from '@/lib/londonDate';
@@ -16,16 +16,14 @@ export const nudgeTitle = (dateKey: string | null, todayKey: string): string =>
 
 /**
  * ONE rating card (title from nudgeTitle): the most recent night (last 7 days, Going)
- * whose series the person has not rated. Walks the candidates one hook at a time;
- * a rated (or non-public) series falls through to the next, and after a vote the
- * summary refetches so the card goes away.
+ * whose series the person has not rated. One read covers every candidate;
+ * a rated (or non-public) series is passed over, and after a vote the
+ * levels refetch so the card goes away.
  */
-const Candidate = ({ candidates, index, todayKey }: { candidates: readonly Night[]; index: number; todayKey: string }) => {
-  const night = candidates[index];
-  const { summary, isLoading, canRate } = useSeriesLevelRating(night?.seriesId);
+export const RateNudge = ({ candidates, todayKey }: { candidates: readonly Night[]; todayKey: string }) => {
+  const { seriesId } = useFirstUnrated(candidates.map((c) => c.seriesId));
+  const night = seriesId && candidates.find((c) => c.seriesId === seriesId);
   if (!night) return null;
-  if (isLoading) return null;
-  if (!summary || summary.my_level || !canRate) return <Candidate candidates={candidates} index={index + 1} todayKey={todayKey} />;
   return (
     <Link
       to={nightsPath(night.seriesId)}
@@ -48,6 +46,3 @@ const Candidate = ({ candidates, index, todayKey }: { candidates: readonly Night
     </Link>
   );
 };
-
-export const RateNudge = ({ candidates, todayKey }: { candidates: readonly Night[]; todayKey: string }) =>
-  candidates.length === 0 ? null : <Candidate candidates={candidates} index={0} todayKey={todayKey} />;
diff --git a/src/modules/dancer-app/screens/home/__tests__/homeAudit.test.tsx b/src/modules/dancer-app/screens/home/__tests__/homeAudit.test.tsx
index b7d4096..70b59bc 100644
--- a/src/modules/dancer-app/screens/home/__tests__/homeAudit.test.tsx
+++ b/src/modules/dancer-app/screens/home/__tests__/homeAudit.test.tsx
@@ -32,6 +32,7 @@ h.rpc = async (fn: string, args?: Record<string, unknown>) => {
   if (fn === 'series_level_summary_p5_v1') {
     return { data: { series_id: String(args?.p_series_id), vote_count: 0, threshold: 7, counts: null, derived_level: null, my_level: null }, error: null };
   }
+  if (fn === 'series_my_levels_p5_v1') return { data: { ok: true, levels: Object.fromEntries((args?.p_series_ids as string[]).map((id) => [id, null])) }, error: null };
   return { data: null, error: { message: `unexpected rpc ${fn}` } };
 };
 h.from = (table: string) => ({
diff --git a/src/modules/dancer-app/screens/nights/RateList.tsx b/src/modules/dancer-app/screens/nights/RateList.tsx
index 42ad926..6bb06c5 100644
--- a/src/modules/dancer-app/screens/nights/RateList.tsx
+++ b/src/modules/dancer-app/screens/nights/RateList.tsx
@@ -4,7 +4,7 @@ import { useQueryClient } from '@tanstack/react-query';
 import { supabase } from '@/integrations/supabase/client';
 import { rpcLoose } from '@/integrations/supabase/rpcLoose';
 import { useAuth } from '@/hooks/useAuth';
-import { LEVEL_OPTIONS, isProfileIncompleteError, type SeriesLevel } from '@/hooks/useSeriesLevelRating';
+import { LEVEL_OPTIONS, MY_LEVELS_KEY, isProfileIncompleteError, type SeriesLevel } from '@/hooks/useSeriesLevelRating';
 import { addDaysToKey, londonDayRangeUtc, londonTodayKey } from '@/lib/londonDate';
 import { useMyDancerEdit } from '../../api/useMyDancerEdit';
 import { useViewOnly } from '../../gate/viewOnly';
@@ -186,6 +186,7 @@ export const RateList = ({ hasPast, onSeePast }: Props) => {
         setMine((p) => ({ ...p, [seriesId]: level }));
         setRow({ saving: false, msg: 'saved' });
         void qc.invalidateQueries({ queryKey: ['series-level-summary', seriesId] });
+        void qc.invalidateQueries({ queryKey: MY_LEVELS_KEY });
       } else if (isProfileIncompleteError(error)) hold();
       else if ((error.message ?? '').includes(OWN_EVENT)) setRow({ saving: false, msg: 'own' });
       else setRow({ saving: false, msg: 'fail' });
diff --git a/src/modules/dancer-app/screens/nights/heldRatings.ts b/src/modules/dancer-app/screens/nights/heldRatings.ts
index ad1f734..f3f130d 100644
--- a/src/modules/dancer-app/screens/nights/heldRatings.ts
+++ b/src/modules/dancer-app/screens/nights/heldRatings.ts
@@ -1,6 +1,7 @@
 import { useEffect, useRef } from 'react';
 import { useQuery, useQueryClient } from '@tanstack/react-query';
 import { supabase } from '@/integrations/supabase/client';
+import { readBatchSave } from '@/lib/batchRpc';
 import { useAuth } from '@/hooks/useAuth';
 import type { SeriesLevel } from '@/hooks/useSeriesLevelRating';
 import { fetchMyDancerEdit } from '../../api/rpc';
@@ -80,6 +81,22 @@ const refusedForGood = (error: { code?: string; message?: string }): boolean =>
   error.code === 'P0002' ||
   (error.code === '42501' && !(error.message ?? '').includes('profile_incomplete'));
 
+/** rate_series_levels_batch_v1's limit per call. */
+const RATINGS_PER_CALL = 100;
+
+/** Each entry's error (null = saved), in the order sent. One alone uses the single function. Throws when the call failed. */
+const sendRatings = async (entries: readonly HeldRating[]): Promise<({ code?: string; message?: string } | null)[]> => {
+  if (entries.length === 1) {
+    const { error } = await supabase.rpc('rate_series_level_p5_v1', { p_series_id: entries[0].seriesId, p_level: entries[0].level });
+    return [error];
+  }
+  const { data, error } = await supabase.rpc('rate_series_levels_batch_v1', {
+    p_ratings: entries.map((e) => ({ series_id: e.seriesId, level: e.level })),
+  });
+  if (error) throw error; // about the call, not about one rating: every entry is kept
+  return readBatchSave(data, entries.length).map((r) => (r.saved ? null : ((r.error ?? {}) as { code?: string; message?: string })));
+};
+
 /**
  * Sends held ratings once the profile is complete (also when it becomes complete during this visit).
  * Silent. One run at a time. A failure other than a permanent refusal keeps the entry for the next app open.
@@ -113,11 +130,10 @@ export const useSendHeldRatings = (): void => {
     running.current = run;
     void (async () => {
       try {
-        for (const entry of entries) {
-          if (entry.userId !== userId) continue;
+        for (let i = 0; i < entries.length; i += RATINGS_PER_CALL) {
           // Signed out or another account: send nothing more from this snapshot. Unsent entries stay stored.
           if (run.stopped || latestUserId.current !== userId) break;
-          // Before EVERY send: the live client session is this run's person, and this exact entry is still stored.
+          // Before EVERY send: the live client session is this run's person, and these exact entries are still stored.
           let liveId: string | undefined;
           try {
             const { data: live, error: sessionError } = await supabase.auth.getSession();
@@ -127,13 +143,19 @@ export const useSendHeldRatings = (): void => {
             break;
           }
           if (liveId !== userId || run.stopped) break;
-          if (!stillStored(entry)) continue;
+          const batch = entries.slice(i, i + RATINGS_PER_CALL).filter(stillStored);
+          if (batch.length === 0) continue;
           try {
-            const { error } = await supabase.rpc('rate_series_level_p5_v1', { p_series_id: entry.seriesId, p_level: entry.level });
-            if (!error) {
-              removeExact(entry);
-              void qc.invalidateQueries({ queryKey: ['series-level-summary', entry.seriesId] });
-            } else if (refusedForGood(error)) removeExact(entry);
+            const errors = await sendRatings(batch);
+            batch.forEach((entry, n) => {
+              const error = errors[n];
+              if (!error) {
+                removeExact(entry);
+                void qc.invalidateQueries({ queryKey: ['series-level-summary', entry.seriesId] });
+              } else if (refusedForGood(error)) removeExact(entry);
+            });
+            // MY_LEVELS_KEY, restated: importing the hook module here would put it in the shell's first load
+            if (errors.some((e) => !e)) void qc.invalidateQueries({ queryKey: ['series-my-levels'] });
           } catch {
             /* network: keep it for the next app open */
           }
diff --git a/src/modules/dancer-app/shell/DancerBell.tsx b/src/modules/dancer-app/shell/DancerBell.tsx
index 9b9bc1b..50ac30a 100644
--- a/src/modules/dancer-app/shell/DancerBell.tsx
+++ b/src/modules/dancer-app/shell/DancerBell.tsx
@@ -5,7 +5,7 @@ import { Bell } from 'lucide-react';
 import { useAuth } from '@/hooks/useAuth';
 import { flags } from '@/lib/featureFlags';
 import { lazyWithRetry } from '@/lib/lazyWithRetry';
-import { useSeriesLevelRating } from '@/hooks/useSeriesLevelRating';
+import { useFirstUnrated } from '@/hooks/useSeriesLevelRating';
 import { fetchMyTickets } from '@/modules/tickets/myTicketsApi';
 import type { MyTicket } from '@/modules/tickets/myTicketsModel';
 import { useMyNights } from '../screens/nights/useMyNights';
@@ -19,21 +19,6 @@ import {
 // The QR body is the Nights sheet's own (reused, nothing new asked); lazy, like on the Nights screen.
 const NightQrBody = lazyWithRetry(() => import('../screens/nights/NightTicketQr').then((m) => ({ default: m.NightQrBody })));
 
-/**
- * The RateNudge walk, as a probe: the most recent candidate night whose series is not rated yet
- * (and can be rated), one useSeriesLevelRating at a time -- the same walk Home does. Renders nothing.
- */
-const RateProbe = ({ candidates, index, onResolve }: { candidates: readonly Night[]; index: number; onResolve: (n: Night | null | 'loading') => void }) => {
-  const night = candidates[index];
-  const { summary, isLoading, canRate } = useSeriesLevelRating(night?.seriesId);
-  const settled = !night ? null : isLoading ? 'loading' : !summary || summary.my_level || !canRate ? undefined : night;
-  useEffect(() => {
-    if (settled !== undefined) onResolve(settled);
-  }, [settled, onResolve]);
-  if (night && settled === undefined) return <RateProbe candidates={candidates} index={index + 1} onResolve={onResolve} />;
-  return null;
-};
-
 const Tile = ({ kind }: { kind: BellAlert['kind'] }) => (
   <span aria-hidden="true" className={`${kind === 'rate' ? 'da-tone-rose' : 'da-tone-violet'} grid h-[36px] w-[36px] shrink-0 place-items-center rounded-[12px]`}>
     <span className="text-[18px] leading-none">{kind === 'ticket' ? '\u{1F39F}' : kind === 'party' ? '\u{1F4AC}' : '\u2B50'}</span>
@@ -119,18 +104,11 @@ const DancerBell = () => {
     },
   });
   const candidates = useMemo(() => nudgeCandidates(my.nights.past, my.todayKey), [my.nights.past, my.todayKey]);
-  const candidateKey = candidates.map((c) => c.occurrenceId).join(',');
-  // The probe's answer is stored WITH the candidate list it answered for, so an early answer can
-  // never be overwritten by a reset effect (a child effect runs before its parent's).
-  const [resolved, setResolved] = useState<{ key: string; night: Night | null } | null>(null);
-  const rateNight: Night | null | 'loading' =
-    candidates.length === 0 ? null : resolved && resolved.key === candidateKey ? resolved.night : 'loading';
-  const onResolve = useCallback(
-    (n: Night | null | 'loading') => {
-      if (n !== 'loading') setResolved({ key: candidateKey, night: n });
-    },
-    [candidateKey],
-  );
+  // The same pick (and the same one read) as Home's RateNudge: the most recent candidate night not rated yet.
+  const unrated = useFirstUnrated(candidates.map((c) => c.seriesId));
+  const rateNight: Night | null | 'loading' = unrated.isLoading
+    ? 'loading'
+    : (unrated.seriesId && candidates.find((c) => c.seriesId === unrated.seriesId)) || null;
 
   const now = new Date();
   const loading = my.isLoading || (ticketsOn && tq.isLoading) || (partyOn && pq.isLoading) || rateNight === 'loading';
@@ -202,7 +180,6 @@ const DancerBell = () => {
 
   return (
     <div ref={wrap} style={{ position: 'relative' }} data-testid="dancer-bell">
-      {candidates.length > 0 && <RateProbe key={candidateKey} candidates={candidates} index={0} onResolve={onResolve} />}
       <button
         ref={button}
         type="button"
diff --git a/src/modules/dancer-app/shell/__tests__/dancerBell.test.tsx b/src/modules/dancer-app/shell/__tests__/dancerBell.test.tsx
index f6233c2..16e770a 100644
--- a/src/modules/dancer-app/shell/__tests__/dancerBell.test.tsx
+++ b/src/modules/dancer-app/shell/__tests__/dancerBell.test.tsx
@@ -30,7 +30,9 @@ vi.mock('@/lib/featureFlags', async (importOriginal) => ({
 vi.mock('../../screens/nights/useMyNights', () => ({
   useMyNights: () => ({ on: true, isLoading: false, isError: false, retry: () => {}, todayKey: '2026-11-22', nights: h.nights, goingCount: 0 }),
 }));
-vi.mock('@/hooks/useSeriesLevelRating', () => ({ useSeriesLevelRating: () => h.rating }));
+vi.mock('@/hooks/useSeriesLevelRating', () => ({
+  useFirstUnrated: (ids: (string | null)[]) => ({ seriesId: h.rating.canRate && !h.rating.summary.my_level ? ids[0] ?? null : null, isLoading: h.rating.isLoading }),
+}));
 vi.mock('@/modules/tickets/myTicketsApi', () => ({
   fetchMyTickets: async () => ({ kind: 'ok', reply: { tickets: h.tickets } }),
 }));
```
