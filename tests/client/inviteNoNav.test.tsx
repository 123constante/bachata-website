// @vitest-environment jsdom
/** No site nav on the invite and class-join SETUP steps (brief #3429). Setup states say so; the rest do not. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const TOKEN = 'ab'.repeat(32);
const ME = { id: 'u1', email: 'ana@example.com' };

const h = vi.hoisted(() => ({
  auth: { user: null as null | { id: string; email: string }, authStatus: 'ready' as const, isLoading: false, signOut: vi.fn(async () => 'signed-out') },
  rpc: vi.fn(),
  edit: vi.fn(),
  preview: {} as Record<string, unknown>,
  classPeek: {} as Record<string, unknown>,
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => h.auth }));
vi.mock('@/hooks/useProfileCompletion', () => ({
  useProfileCompletion: () => ({ status: h.auth.user ? 'complete' : 'signed_out', missing: [], profileId: h.auth.user ? 'p1' : null, refetch: async () => ({ status: 'complete' }) }),
  profileCompletionQueryKey: (id: string | null) => ['profile-completion', id],
}));
vi.mock('@/hooks/useNoindexMeta', () => ({ useNoindexMeta: () => undefined }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock('@/lib/claimMyDancerProfile', () => ({ claimAtSignIn: async () => ({ status: 'not_applicable', profileId: null }) }));
vi.mock('@/lib/reportClientErrorLazy', () => ({ reportClientErrorLazy: () => undefined }));
vi.mock('@/modules/organiser/shared/selfServeApi', () => ({
  ORGANISER_HOME_KEY: ['organiser-home'],
  organiserHomeQueryKey: (id: string | undefined) => ['organiser-home', id ?? null],
  fetchOrganiserHome: async () => ({ organisers: [] }),
}));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: (...a: unknown[]) => h.rpc(...a) }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    rpc: (...a: unknown[]) => h.rpc(...a),
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) }),
    auth: { signInWithOtp: async () => ({ data: {}, error: null }), verifyOtp: async () => ({ data: {}, error: null }), getSession: async () => ({ data: { session: null } }) },
  },
}));
vi.mock('@/modules/dancer-app/api/rpc', () => ({ fetchMyDancerEdit: (...a: unknown[]) => h.edit(...a), saveMyDancerProfile: async () => ({}) }));
vi.mock('@/modules/areas/shared/areaApi', () => ({ saveMyRole: async () => ({}) }));

import InviteRedeemPage from '@/modules/admin-organisers/InviteRedeemPage';
import ClassJoinPage from '@/modules/class-join/ClassJoinPage';
import { useIsSetupScreen } from '@/lib/focusMode';

const ok = (data: unknown) => Promise.resolve({ data, error: null });
const Chrome = () => <p data-testid="chrome">{useIsSetupScreen() ? 'focus' : 'site'}</p>;
const chrome = () => screen.getByTestId('chrome').textContent;

beforeEach(() => {
  h.auth.user = null;
  h.edit.mockResolvedValue({ first_name: null });
  h.rpc.mockImplementation((fn: string) => {
    if (fn === 'organiser_invite_preview_v1') return ok(h.preview);
    if (fn === 'peek_class_invite_v1') return ok(h.classPeek);
    if (fn === 'ensure_my_dancer_profile_v1') return ok({ profile_id: 'p', created: false });
    if (fn === 'redeem_class_invite_v1') return Promise.resolve({ data: null, error: { message: 'permission_denied: no_teacher_profile' } });
    if (fn === 'organiser_new_rules_on_v1') return ok(false);
    if (fn === 'organiser_onboarding_status_v1') return ok(null);
    return ok(null);
  });
  localStorage.clear();
  sessionStorage.clear();
});
afterEach(cleanup);

const mountInvite = () => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[`/invite/${TOKEN}`]}>
      <Chrome />
      <Routes><Route path="/invite/:token" element={<InviteRedeemPage />} /><Route path="*" element={<p>elsewhere</p>} /></Routes>
    </MemoryRouter>
  </QueryClientProvider>,
);
const mountClass = () => render(
  <MemoryRouter initialEntries={['/join/class/tok']}>
    <Chrome />
    <Routes><Route path="/join/class/:token" element={<ClassJoinPage />} /><Route path="*" element={<p>elsewhere</p>} /></Routes>
  </MemoryRouter>,
);
const stepIs = (step: string) => waitFor(() => expect(screen.getByTestId('join-step').getAttribute('data-step')).toBe(step), { timeout: 4000 });

describe('/invite/:token', () => {
  const open = { status: 'open', organiser_name: 'Sensual Vibes', inviter_first_name: 'Ricky', email_hint: null };
  it('hides the nav on the email step, and brings it back after unmount', async () => {
    h.preview = open;
    const view = mountInvite();
    await stepIs('email');
    await waitFor(() => expect(chrome()).toBe('focus'));
    view.unmount();
    render(<Chrome />);
    expect(chrome()).toBe('site');
  });
  it('hides the nav on the join step (signed in)', async () => {
    h.preview = open;
    h.auth.user = ME;
    mountInvite();
    await stepIs('join');
    await waitFor(() => expect(chrome()).toBe('focus'));
  });
  it('keeps the nav on a dead link', async () => {
    h.preview = { status: 'expired', organiser_name: 'Sensual Vibes', inviter_first_name: 'Ricky', email_hint: null };
    mountInvite();
    await stepIs('dead');
    expect(chrome()).toBe('site');
  });
  it('keeps the nav while checking', () => {
    h.preview = open;
    mountInvite();
    expect(chrome()).toBe('site');
  });
});

describe('/join/class/:token', () => {
  const OPEN = { valid: true, status: 'open', display_name: 'Ana Lopez', event_name: 'Friday Social', class_title: 'Salsa basics', night_date: '2026-11-26', forward: false };
  it('keeps the nav while loading, on the open step and on a dead link', async () => {
    h.classPeek = OPEN;
    mountClass();
    expect(chrome()).toBe('site');
    expect(await screen.findByText('Hi Ana')).toBeTruthy();
    expect(chrome()).toBe('site');
  });
  it('keeps the nav on a dead link', async () => {
    h.classPeek = { valid: false, status: 'expired' };
    mountClass();
    await screen.findByText('This link doesn’t work any more');
    expect(chrome()).toBe('site');
  });
  it('keeps the nav on the email step after the tap', async () => {
    h.classPeek = OPEN;
    mountClass();
    fireEvent.click(await screen.findByText('Show me on the class'));
    await screen.findByText('Your email');
    expect(chrome()).toBe('site');
  });
  it('hides the nav on the details step, and brings it back after unmount', async () => {
    h.classPeek = OPEN;
    h.auth.user = ME;
    const view = mountClass();
    fireEvent.click(await screen.findByText('Show me on the class'));
    await screen.findByText('Last step: your teacher details');
    expect(chrome()).toBe('focus');
    view.unmount();
    render(<Chrome />);
    expect(chrome()).toBe('site');
  });
});
