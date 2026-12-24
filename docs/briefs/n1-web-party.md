# Brief: one read for all open party chat badges

Brief-version: 2

## What main lacks
- extends: party week picker reads every open chat's unread count in one call -- src/modules/dancer-app/screens/nights/partyChatApi.ts

## Files
src/modules/dancer-app/screens/nights/PartyWeekPicker.tsx
src/modules/dancer-app/screens/nights/partyChatApi.ts
src/modules/dancer-app/screens/nights/__tests__/partyWeekPicker.test.tsx
tests/batchReadsParty.test.ts

Branch `claude/n1-web-party`, from origin/main. main already has `src/lib/batchRpc.ts` and `tests/helpers/batchRpcFake.ts` (PR 3597). The database function `get_party_chat_unread_batch_v1(p_chat_ids uuid[])` is already live in prod.

The change was reviewed inside PR 3597 and taken out only so that the dancer-area isolation check passes. Apply this patch exactly (save it to a file outside the repo, `git apply`):

````diff
diff --git a/src/modules/dancer-app/screens/nights/PartyWeekPicker.tsx b/src/modules/dancer-app/screens/nights/PartyWeekPicker.tsx
index 235f49ea1..09878b43f 100644
--- a/src/modules/dancer-app/screens/nights/PartyWeekPicker.tsx
+++ b/src/modules/dancer-app/screens/nights/PartyWeekPicker.tsx
@@ -4,7 +4,7 @@ import { useNavigate } from 'react-router-dom';
 import { useAuth } from '@/hooks/useAuth';
 import { useMyDancerEdit } from '../../api/useMyDancerEdit';
 import { dateParts } from './nightsDates';
-import { UNREAD_KEY, fetchActiveCities, fetchPartyUnread } from './partyChatApi';
+import { UNREAD_KEY, fetchActiveCities, fetchPartyUnreadBatched } from './partyChatApi';
 import { DANCER_GROUP_BOX_ENABLED, NIGHTS_POSTER_CARD_ENABLED, PARTY_WEEK_ENABLED, defaultDay, fetchPartyWeek, joinPartyDate, leavePartyDate, weekMoved } from './partyWeekApi';
 import type { PartyDay, PartyWeek } from './partyWeekApi';
 import { DANCER_RATE_ENABLED } from './heldRatings';
@@ -125,7 +125,7 @@ const Picker = ({ where, ticketDates = [], startDate = null }: Props) => {
   const unread = useQueries({
     queries: openDays.map((d) => ({
       queryKey: [...UNREAD_KEY, d.chatId],
-      queryFn: () => fetchPartyUnread(d.chatId as string),
+      queryFn: () => fetchPartyUnreadBatched(d.chatId as string),
       retry: false,
       staleTime: 0,
     })),
diff --git a/src/modules/dancer-app/screens/nights/__tests__/partyWeekPicker.test.tsx b/src/modules/dancer-app/screens/nights/__tests__/partyWeekPicker.test.tsx
index 185a3c4f0..cbf463d5c 100644
--- a/src/modules/dancer-app/screens/nights/__tests__/partyWeekPicker.test.tsx
+++ b/src/modules/dancer-app/screens/nights/__tests__/partyWeekPicker.test.tsx
@@ -21,16 +21,19 @@ const h = vi.hoisted(() => ({
 /** Each list is a queue; the last entry repeats. */
 const next = (q: unknown[]) => (q.length > 1 ? q.shift() : q[0]);
 const reply = (v: unknown): Reply => (v instanceof Error ? { data: null, error: { message: v.message } } : { data: v, error: null });
-vi.mock('@/integrations/supabase/rpcLoose', () => ({
-  rpcLoose: async (fn: string, args?: Record<string, unknown>) => {
+vi.mock('@/integrations/supabase/rpcLoose', async () => {
+  const { withBatches } = await import('../../../../../../tests/helpers/batchRpcFake');
+  return {
+  rpcLoose: withBatches(async (fn: string, args?: Record<string, unknown>) => {
     h.calls.push({ fn, args });
     if (fn === 'get_party_week_v1') return reply(await next(h.week));
     if (fn === 'register_party_interest_v1') { if (h.hold) await h.hold; const v = next(h.join); if (v === 'THROW') throw new Error('network down'); return reply(v); }
     if (fn === 'leave_party_date_v1') { if (h.hold) await h.hold; return reply(next(h.leave)); }
     if (fn === 'get_party_chat_unread_v1') return reply(h.unread[args?.p_chat_id as string] ?? { ok: true, muted: false, unread: 0 });
     return { data: null, error: { message: `unexpected ${fn}` } };
-  },
-}));
+  }),
+  };
+});
 vi.mock('@/integrations/supabase/getSupabase', () => ({
   getSupabase: async () => ({
     from: () => ({ select: () => ({ eq: () => ({ order: async () => { h.calls.push({ fn: 'cities' }); if (h.citiesHold) await h.citiesHold; const v = next(h.cities); return v instanceof Error ? { data: null, error: { message: 'x' } } : { data: v, error: null }; } }) }) }),
diff --git a/src/modules/dancer-app/screens/nights/partyChatApi.ts b/src/modules/dancer-app/screens/nights/partyChatApi.ts
index 91dd253be..235febace 100644
--- a/src/modules/dancer-app/screens/nights/partyChatApi.ts
+++ b/src/modules/dancer-app/screens/nights/partyChatApi.ts
@@ -1,3 +1,4 @@
+import { batchLoader } from '@/lib/batchRpc';
 import { rpcLoose } from '@/integrations/supabase/rpcLoose';
 import { getSupabase } from '@/integrations/supabase/getSupabase';
 
@@ -38,15 +39,29 @@ export const joinParty = async (cityId: string): Promise<{ ok: boolean; error: s
 export const UNREAD_KEY = ['party-unread'] as const;
 export type PartyUnread = { muted: boolean; unread: number };
 
+const parsePartyUnread = (data: unknown): PartyUnread | null => {
+  const d = (data ?? {}) as Record<string, unknown>;
+  if (d.ok !== true || typeof d.muted !== 'boolean') return null;
+  const n = typeof d.unread === 'number' && Number.isFinite(d.unread) ? Math.max(0, Math.min(99, Math.floor(d.unread))) : 0;
+  return { muted: d.muted, unread: d.muted ? 0 : n };
+};
+
 /** get_party_chat_unread_v1; null on any failure or not_member (no badge, no Muted line). */
 export const fetchPartyUnread = async (chatId: string): Promise<PartyUnread | null> => {
   try {
     const { data, error } = await rpcLoose('get_party_chat_unread_v1', { p_chat_id: chatId });
-    if (error) return null;
-    const d = (data ?? {}) as Record<string, unknown>;
-    if (d.ok !== true || typeof d.muted !== 'boolean') return null;
-    const n = typeof d.unread === 'number' && Number.isFinite(d.unread) ? Math.max(0, Math.min(99, Math.floor(d.unread))) : 0;
-    return { muted: d.muted, unread: d.muted ? 0 : n };
+    return error ? null : parsePartyUnread(data);
+  } catch {
+    return null;
+  }
+};
+
+const loadUnread = batchLoader<string>(200, (ids) => rpcLoose('get_party_chat_unread_batch_v1', { p_chat_ids: ids }));
+
+/** fetchPartyUnread for a list of chats: asked together, one call. */
+export const fetchPartyUnreadBatched = async (chatId: string): Promise<PartyUnread | null> => {
+  try {
+    return parsePartyUnread(await loadUnread(chatId));
   } catch {
     return null;
   }
diff --git a/tests/batchReadsParty.test.ts b/tests/batchReadsParty.test.ts
new file mode 100644
index 000000000..60aaddf91
--- /dev/null
+++ b/tests/batchReadsParty.test.ts
@@ -0,0 +1,19 @@
+/** Party chat badges: one read for all the open chats. */
+import { describe, expect, it, vi } from 'vitest';
+
+const h = vi.hoisted(() => ({ calls: [] as { fn: string; args: unknown }[] }));
+vi.mock('@/integrations/supabase/rpcLoose', () => ({
+  rpcLoose: async (fn: string, args: { p_chat_ids: string[] }) => {
+    h.calls.push({ fn, args });
+    return { data: args.p_chat_ids.map((id) => (id === 'bad' ? { id, ok: false, error: { message: 'x' } } : { id, ok: true, data: { ok: true, muted: false, unread: 2 } })), error: null };
+  },
+}));
+
+import { fetchPartyUnreadBatched } from '@/modules/dancer-app/screens/nights/partyChatApi';
+
+describe('party chat unread', () => {
+  it('asks once for every chat; a refused chat has no badge', async () => {
+    expect(await Promise.all(['c1', 'bad'].map(fetchPartyUnreadBatched))).toEqual([{ muted: false, unread: 2 }, null]);
+    expect(h.calls).toEqual([{ fn: 'get_party_chat_unread_batch_v1', args: { p_chat_ids: ['c1', 'bad'] } }]);
+  });
+});
````

Change nothing else. Do not delete, skip or loosen any test.

Checks before push: `npm ci --ignore-scripts`; `npx tsc --noEmit -p .`; `npm run check:dancer-area-isolation`; `node scripts/check-knip.mjs`; `npx vitest run tests/batchReadsParty.test.ts src/modules/dancer-app/screens/nights`.

One commit. Report head SHA and check results, then stop.

Size: 4 files, 90 lines

## Six situations
- Signed out: n/a because the picker reads unread counts only for a signed-in dancer, unchanged
- No signal: a failed batch read shows no badge, same as a failed single read
- Reload or Back: n/a because query keys are unchanged
- Second save: n/a because nothing saves
- Account type: n/a because every signed-in dancer gets the same read as before
- Off or not loaded: n/a because no switch is added
