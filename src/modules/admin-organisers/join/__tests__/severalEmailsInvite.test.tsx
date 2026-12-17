// @vitest-environment jsdom
/**
 * Several emails before switch-on B (S6): an invite sent to ANY of the person's joined emails is theirs.
 * Flag on: the page reads my_signin_emails_v1 and the hint may match an added email; while it reads, the page
 * stays on checking; a failed read falls back to the signed-in email. Flag off: unchanged, no extra request.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { deriveJoinStep, type DeriveInput } from '../joinModel';

const TOKEN = 'cd'.repeat(32);
const ORG = 'Sensual Vibes';
const ME = { id: 'u1', email: 'ana@example.com' };
const ADDED = 'zed@other.com';
const HINT = 'z***@other.com';
const h = vi.hoisted(() => ({
  severalEmails: false,
  rpc: vi.fn(),
}));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  const flags = { ...real.flags };
  Object.defineProperty(flags, 'severalEmails', { get: () => h.severalEmails });
  return { ...real, flags };
});
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: ME, authStatus: 'ready', signOut: async () => 'signed-out' }) }));
vi.mock('@/hooks/useProfileCompletion', () => ({
  useProfileCompletion: () => ({ status: 'complete', missing: [], profileId: 'p1', refetch: async () => ({ status: 'complete' }) }),
  profileCompletionQueryKey: (id: string | null) => ['profile-completion', id],
}));
vi.mock('@/hooks/useNoindexMeta', () => ({ useNoindexMeta: () => undefined }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock('@/lib/claimMyDancerProfile', () => ({ claimAtSignIn: async () => ({ status: 'not_applicable', profileId: null }) }));
vi.mock('@/modules/organiser/shared/selfServeApi', () => ({
  ORGANISER_HOME_KEY: ['organiser-home'],
  organiserHomeQueryKey: (id: string | undefined) => ['organiser-home', id ?? null],
  fetchOrganiserHome: async () => ({ organisers: [] }),
}));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    rpc: (...a: unknown[]) => h.rpc(...a),
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) }),
    auth: { signInWithOtp: vi.fn(), verifyOtp: vi.fn(), getSession: async () => ({ data: { session: null } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => undefined } } }) },
  },
}));

import InviteRedeemPage from '../../InviteRedeemPage';

const base = (extra: Partial<DeriveInput>): DeriveInput => ({
  preview: { status: 'open', organiserName: ORG, inviterFirstName: 'Ricky', emailHint: HINT } as DeriveInput['preview'],
  authStatus: 'ready',
  user: ME,
  url: { step: null, email: null },
  completion: 'complete',
  member: false,
  redeemed: false,
  usedCheckPending: false,
  ...extra,
});

describe('deriveJoinStep: the hint against every joined email', () => {
  it.each([
    ['flag off (no list): main email only', undefined, 'wrong_account'],
    ['list still loading', 'loading' as const, 'checking'],
    ['list read: the added email matches', [ME.email, ADDED], 'join'],
    ['list failed: falls back to the main email', [ME.email], 'wrong_account'],
    ['list read, nothing matches', [ME.email, 'bob@else.com'], 'wrong_account'],
  ])('%s', (_name, signinEmails, step) => {
    expect(deriveJoinStep(base({ signinEmails })).step).toBe(step);
  });
});

const ok = (data: unknown) => Promise.resolve({ data, error: null });
const preview = (hint: string | null) => ({ status: 'open', organiser_name: ORG, inviter_first_name: 'Ricky', email_hint: hint });
const emailsCalls = () => h.rpc.mock.calls.filter((c) => c[0] === 'my_signin_emails_v1').length;

function mount() {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[`/invite/${TOKEN}`]}>
        <Routes>
          <Route path="/invite/:token" element={<InviteRedeemPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

async function settledStep(): Promise<string | null> {
  const step = await screen.findByTestId('join-step');
  await waitFor(() => expect(step.getAttribute('data-step')).not.toBe('checking'), { timeout: 4000 });
  return step.getAttribute('data-step');
}

function answer(hint: string | null, emails: () => Promise<unknown>) {
  h.rpc.mockImplementation((fn: string) => {
    if (fn === 'organiser_invite_preview_v1') return ok(preview(hint));
    if (fn === 'my_signin_emails_v1') return emails();
    return ok({});
  });
}

beforeEach(() => {
  h.rpc.mockReset();
  window.history.replaceState(null, '', `/invite/${TOKEN}`);
});
afterEach(cleanup);

describe('JoinPage: an invite to an added email', () => {
  it('flag off: wrong account, and no sign-in emails request', async () => {
    h.severalEmails = false;
    answer(HINT, () => ok({ ok: true, max_emails: 3, emails: [{ user_id: 'u2', email: ADDED, joined_at: '2026-12-01T00:00:00Z' }] }));
    mount();
    expect(await settledStep()).toBe('wrong_account');
    expect(emailsCalls()).toBe(0);
  });

  it('flag on: the added email counts, so Join', async () => {
    h.severalEmails = true;
    answer(HINT, () => ok({ ok: true, max_emails: 3, emails: [{ user_id: 'u2', email: ADDED, joined_at: '2026-12-01T00:00:00Z' }] }));
    mount();
    expect(await settledStep()).toBe('join');
    expect(emailsCalls()).toBe(1);
  });

  it('flag on: stays on checking while the list is read', async () => {
    h.severalEmails = true;
    answer(HINT, () => new Promise(() => undefined));
    mount();
    const step = await screen.findByTestId('join-step');
    await waitFor(() => expect(emailsCalls()).toBe(1));
    await new Promise((r) => setTimeout(r, 50));
    expect(step.getAttribute('data-step')).toBe('checking');
  });

  it('flag on: a failed read falls back to the main email', async () => {
    h.severalEmails = true;
    answer(HINT, () => Promise.resolve({ data: null, error: { message: 'boom' } }));
    mount();
    expect(await settledStep()).toBe('wrong_account');
  });

  it('flag on: server switch off (disabled) falls back to the main email', async () => {
    h.severalEmails = true;
    answer(HINT, () => ok({ ok: false, error: 'disabled' }));
    mount();
    expect(await settledStep()).toBe('wrong_account');
  });

  it('flag on: a link with no email hint sends no extra request', async () => {
    h.severalEmails = true;
    answer(null, () => ok({ ok: true, emails: [] }));
    mount();
    expect(await settledStep()).toBe('join');
    expect(emailsCalls()).toBe(0);
  });
});
