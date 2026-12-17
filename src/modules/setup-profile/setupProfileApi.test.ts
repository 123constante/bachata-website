import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { QueryClient } from '@tanstack/react-query';

const rpcLoose = vi.fn();
const invalidate = vi.fn();
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: (...a: unknown[]) => rpcLoose(...a) }));
vi.mock('@/lib/myPersona', () => ({ invalidateMyPersonaCaches: (...a: unknown[]) => invalidate(...a) }));

import { checkSetupProfile, runSetupProfile } from './setupProfileApi';

const qc = {} as QueryClient;
const ok = (data: unknown) => rpcLoose.mockResolvedValue({ data, error: null });

beforeEach(() => {
  rpcLoose.mockReset();
  invalidate.mockReset().mockResolvedValue(undefined);
});

describe('setupProfileApi', () => {
  it.each(['ready', 'restore', 'create', 'contact', 'self_delete'])('parses outcome %s', async (outcome) => {
    ok({ outcome, missing: [], done: false, profile_id: 'p1' });
    expect(await checkSetupProfile()).toEqual({ outcome, missing: [], done: false, profileId: 'p1' });
  });

  it('dry run sends p_dry_run true, run sends false', async () => {
    ok({ outcome: 'ready', missing: [], done: false, profile_id: null });
    await checkSetupProfile();
    await runSetupProfile(qc);
    expect(rpcLoose).toHaveBeenNthCalledWith(1, 'setup_my_dancer_profile_v1', { p_dry_run: true });
    expect(rpcLoose).toHaveBeenNthCalledWith(2, 'setup_my_dancer_profile_v1', { p_dry_run: false });
  });

  it('maps missing to profile fields and drops unknown values', async () => {
    ok({ outcome: 'create', missing: ['first_name', 'city', 'role', 'photo', 'shoe_size', 7], done: false, profile_id: null });
    expect((await checkSetupProfile()).missing).toEqual(['first_name', 'based_city_id', 'dance_role', 'avatar_url']);
  });

  it('throws on unknown outcome, non-object answer and rpc error', async () => {
    ok({ outcome: 'surprise', missing: [] });
    await expect(checkSetupProfile()).rejects.toThrow();
    ok(null);
    await expect(checkSetupProfile()).rejects.toThrow();
    ok('ready');
    await expect(checkSetupProfile()).rejects.toThrow();
    rpcLoose.mockResolvedValue({ data: null, error: { message: 'not_signed_in' } });
    await expect(checkSetupProfile()).rejects.toThrow('not_signed_in');
  });

  it.each(['ready', 'restore', 'create'])('invalidates caches after write outcome %s', async (outcome) => {
    ok({ outcome, missing: [], done: outcome !== 'ready', profile_id: 'p' });
    await runSetupProfile(qc);
    expect(invalidate).toHaveBeenCalledWith(qc);
  });

  it.each(['contact', 'self_delete'])('does not invalidate for %s', async (outcome) => {
    ok({ outcome, missing: [], done: false, profile_id: null });
    await runSetupProfile(qc);
    expect(invalidate).not.toHaveBeenCalled();
  });

  it('never invalidates on a dry run', async () => {
    ok({ outcome: 'create', missing: [], done: false, profile_id: null });
    await checkSetupProfile();
    expect(invalidate).not.toHaveBeenCalled();
  });

  it('a failed invalidation does not fail a successful write', async () => {
    invalidate.mockRejectedValue(new Error('boom'));
    ok({ outcome: 'create', missing: [], done: true, profile_id: 'p' });
    expect((await runSetupProfile(qc)).done).toBe(true);
  });
});
