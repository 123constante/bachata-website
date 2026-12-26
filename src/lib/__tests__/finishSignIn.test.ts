// @vitest-environment node
/** hunt_w3_b45_fixed: a sign-in that ends on its own page still links what an admin made for that email. */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { QueryClient } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ getSession: vi.fn(), claim: vi.fn(), hidden: vi.fn(), organisers: vi.fn(), stash: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: { getSession: h.getSession } } }));
vi.mock('@/lib/claimMyDancerProfile', () => ({ claimAtSignIn: h.claim }));
vi.mock('@/lib/accountDeletion', () => ({ signInDeletionTarget: h.hidden }));
vi.mock('@/lib/claimMyOrganisers', () => ({ claimOrganisersAtSignIn: h.organisers, stashClaimNotice: h.stash }));

import { finishInPageSignIn } from '@/lib/finishSignIn';

const qc = {} as QueryClient;
beforeEach(() => {
  vi.resetAllMocks();
  h.getSession.mockResolvedValue({ data: { session: { user: { id: 'u1' } } } });
  h.claim.mockResolvedValue({ status: 'linked', profileId: 'p1' });
  h.hidden.mockResolvedValue(null);
  h.organisers.mockResolvedValue([{ organiserId: 'o1', name: 'Ritmo' }]);
});

describe('hunt_w3_b45_fixed', () => {
  it('claims the profile and the pages once for two calls, and keeps the notice for organiser Home', async () => {
    await Promise.all([finishInPageSignIn(qc), finishInPageSignIn(qc)]);
    expect(h.claim).toHaveBeenCalledTimes(1);
    expect(h.organisers.mock.calls).toEqual([['u1']]);
    expect(h.stash).toHaveBeenCalledWith([{ organiserId: 'o1', name: 'Ritmo' }]);
  });
  it('a hidden account gets no organiser pages', async () => {
    h.hidden.mockResolvedValue('/account/restore');
    await finishInPageSignIn(qc);
    expect(h.organisers).not.toHaveBeenCalled();
  });
  it.each([null, { user: { id: 'u1', is_anonymous: true } }])('no real session (%j): nothing runs', async (session) => {
    h.getSession.mockResolvedValue({ data: { session } });
    await finishInPageSignIn(qc);
    expect(h.claim).not.toHaveBeenCalled();
  });
  it('never throws', async () => {
    h.getSession.mockRejectedValue(new Error('offline'));
    await expect(finishInPageSignIn(qc)).resolves.toBeUndefined();
  });
});

// A new place that checks a code must say here how its sign-in gets the claims.
const VERIFIERS: Record<string, string> = {
  'src/modules/tickets/TicketPickerB1.tsx': 'finishInPageSignIn',
  'src/hooks/useEmailCodeSignIn.ts': 'finishInPageSignIn', // its screens go on to callbackHref; this is for a person who left
  'src/modules/admin-organisers/join/joinApi.ts': 'verifyJoinCode', // JoinPage claims in its own order
  'src/lib/accountSwap.ts': 'sessionAfterSwap', // the callers above claim after it
  'src/modules/organiser/shared/components/EmailCodeProof.tsx': 'onProven', // NOT claimed here: DoorPage claims for itself; the rest is named in the B45 PR
};
describe('hunt_w3_b45_fixed: every place that checks a code', () => {
  const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.name === '__tests__' ? [] : e.isDirectory() ? files(join(dir, e.name)) : /\.tsx?$/.test(e.name) ? [join(dir, e.name).replace(/\\/g, '/')] : []);
  it('is known, and holds its claim step', () => {
    const found = files('src').filter((f) => /\.verifyOtp\(/.test(readFileSync(f, 'utf8')));
    expect(found.sort()).toEqual(Object.keys(VERIFIERS).sort());
    for (const f of found) expect(readFileSync(f, 'utf8'), f).toContain(VERIFIERS[f]);
  });
});
