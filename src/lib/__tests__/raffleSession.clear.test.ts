// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';

const h = vi.hoisted(() => ({ invoke: vi.fn() }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: vi.fn() }));
vi.mock('@/integrations/supabase/getSupabase', () => ({
  getSupabase: async () => ({ functions: { invoke: (...a: unknown[]) => h.invoke(...a) } }),
}));

import { rafflePoolJoinedKey, isRafflePoolJoined, markRafflePoolJoined, clearRafflePoolJoined } from '../raffleSession';
import { eraseAccount } from '../accountSettings';

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  h.invoke.mockReset();
});

describe('clearRafflePoolJoined', () => {
  it('removes the joined mark from both storages', () => {
    markRafflePoolJoined();
    expect(isRafflePoolJoined()).toBe(true);
    clearRafflePoolJoined();
    expect(isRafflePoolJoined()).toBe(false);
    expect(window.localStorage.getItem(rafflePoolJoinedKey)).toBeNull();
    expect(window.sessionStorage.getItem(rafflePoolJoinedKey)).toBeNull();
  });
  it('never throws when storage is blocked', () => {
    const orig = Storage.prototype.removeItem;
    Storage.prototype.removeItem = () => { throw new Error('blocked'); };
    try { expect(() => clearRafflePoolJoined()).not.toThrow(); } finally { Storage.prototype.removeItem = orig; }
  });
});

describe('eraseAccount and the joined mark', () => {
  it('a hidden account clears the mark', async () => {
    markRafflePoolJoined();
    h.invoke.mockResolvedValue({ data: { ok: true, hidden: true }, error: null });
    expect(await eraseAccount()).toEqual({ kind: 'hidden' });
    expect(isRafflePoolJoined()).toBe(false);
  });
  it('a refusal or an unconfirmed delete keeps the mark', async () => {
    markRafflePoolJoined();
    h.invoke.mockResolvedValue({ data: { ok: false, code: 'admin_account' }, error: null });
    expect((await eraseAccount()).kind).toBe('refused');
    h.invoke.mockRejectedValue(new Error('boom'));
    expect(await eraseAccount()).toEqual({ kind: 'unknown' });
    expect(isRafflePoolJoined()).toBe(true);
  });
});
