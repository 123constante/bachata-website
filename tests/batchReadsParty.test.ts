/** Party chat badges: one read for all the open chats. */
import { describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ calls: [] as { fn: string; args: unknown }[] }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({
  rpcLoose: async (fn: string, args: { p_chat_ids: string[] }) => {
    h.calls.push({ fn, args });
    return { data: args.p_chat_ids.map((id) => (id === 'bad' ? { id, ok: false, error: { message: 'x' } } : { id, ok: true, data: { ok: true, muted: false, unread: 2 } })), error: null };
  },
}));

import { fetchPartyUnreadBatched } from '@/modules/dancer-app/screens/nights/partyChatApi';

describe('party chat unread', () => {
  it('asks once for every chat; a refused chat has no badge', async () => {
    expect(await Promise.all(['c1', 'bad'].map(fetchPartyUnreadBatched))).toEqual([{ muted: false, unread: 2 }, null]);
    expect(h.calls).toEqual([{ fn: 'get_party_chat_unread_batch_v1', args: { p_chat_ids: ['c1', 'bad'] } }]);
  });
});
