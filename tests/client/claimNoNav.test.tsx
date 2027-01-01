// @vitest-environment jsdom
/** No site nav on the claim SETUP states (brief #3438). Setup states say so; loading, dead and finished states do not. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const TOKEN = 'ab'.repeat(32);
const ME = { id: 'u1', email: 'ana@example.com' };

const h = vi.hoisted(() => ({
  auth: { user: null as null | { id: string; email: string }, authStatus: 'ready' as string, isLoading: false },
  anyone: false,
  orgRedeem: vi.fn(),
  classPeek: vi.fn(),
  linkPeek: vi.fn(),
  linkRedeem: vi.fn(),
  anyonePeek: vi.fn(),
  anyoneRedeem: vi.fn(),
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => h.auth }));
vi.mock('@/hooks/useNoindexMeta', () => ({ useNoindexMeta: () => undefined }));
vi.mock('@/lib/seo/useSeo', () => ({ useSeo: () => undefined }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock('@/modules/organiser/shared/components/EmailCodeProof', () => ({ EmailCodeProof: () => <p>code proof</p>, codeProofPlain: {} }));
vi.mock('@/modules/organiser/shared/selfServeApi', () => ({ fetchOrganiserHome: async () => ({ organisers: [] }) }));
vi.mock('@/modules/organiser/claim-link/claimLinkApi', () => ({ redeemClaimLink: (...a: unknown[]) => h.orgRedeem(...a), saveAboutYou: async () => ({}) }));
vi.mock('@/modules/organiser/claim-link/AboutYouScreen', () => ({ default: () => <p>about you</p> }));
vi.mock('@/modules/class-join/teacherClaimApi', async (orig) => ({
  ...(await orig<object>()),
  peekTeacherClaim: (...a: unknown[]) => h.classPeek(...a),
  redeemTeacherClaim: async () => ({ status: 'linked', profileId: 'p' }),
}));
vi.mock('@/modules/teacher-claim/teacherAdminClaimApi', async (orig) => ({
  ...(await orig<object>()),
  peekTeacherAdminClaim: (...a: unknown[]) => h.linkPeek(...a),
  redeemTeacherAdminClaim: (...a: unknown[]) => h.linkRedeem(...a),
}));
vi.mock('@/modules/teacher-claim/claimAnyoneApi', async (orig) => ({
  ...(await orig<object>()),
  peekClaimLink: (...a: unknown[]) => h.anyonePeek(...a),
  redeemClaimLink: (...a: unknown[]) => h.anyoneRedeem(...a),
}));
vi.mock('@/modules/teacher-claim/claimAnyoneFlag', () => ({ get CLAIM_ANYONE_ENABLED() { return h.anyone; } }));

import ClaimLinkPage from '@/modules/organiser/claim-link/ClaimLinkPage';
import TeacherClaimPage from '@/modules/class-join/TeacherClaimPage';
import TeacherLinkClaimPage from '@/modules/teacher-claim/TeacherLinkClaimPage';
import { useIsSetupScreen } from '@/lib/focusMode';

const Chrome = () => <p data-testid="chrome">{useIsSetupScreen() ? 'focus' : 'site'}</p>;
const chrome = () => screen.getByTestId('chrome').textContent;
const mount = (path: string, route: string, page: ReactNode) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[path]}>
      <Chrome />
      <Routes><Route path={route} element={page} /><Route path="*" element={<p>elsewhere</p>} /></Routes>
    </MemoryRouter>
  </QueryClientProvider>,
);
const gone = (view: { unmount: () => void }) => {
  view.unmount();
  render(<Chrome />);
  expect(chrome()).toBe('site');
};

beforeEach(() => {
  h.auth.user = null;
  sessionStorage.clear();
  h.auth.authStatus = 'ready';
  h.anyone = false;
  h.orgRedeem.mockResolvedValue({ kind: 'success', organiserId: null, aboutYouNeeded: false });
  h.classPeek.mockResolvedValue({ valid: true, status: 'open', displayName: 'Ana Lopez', eventName: 'Friday Social', nightDate: '2026-11-26' });
  h.linkPeek.mockResolvedValue({ status: 'open', displayName: 'Ana Lopez', city: 'London' });
  h.linkRedeem.mockResolvedValue({ status: 'email_unproven', ok: false, profileId: null });
  h.anyonePeek.mockResolvedValue({ status: 'open', displayName: 'Ana Lopez', city: 'London', roles: ['teaching'], photoUrl: null, djName: null });
  h.anyoneRedeem.mockResolvedValue({ status: 'email_unproven', ok: false, roles: [] });
});
afterEach(cleanup);

describe('/claim/:token', () => {
  const path = `/claim/${TOKEN}`;
  it('hides the nav on the email step and the code step, and brings it back after unmount', async () => {
    const view = mount(path, '/claim/:token', <ClaimLinkPage />);
    await waitFor(() => expect(chrome()).toBe('focus'));
    fireEvent.change(screen.getByTestId('claim-email'), { target: { value: 'ana@example.com' } });
    fireEvent.click(screen.getByTestId('claim-send'));
    await screen.findByText('Check your email');
    expect(chrome()).toBe('focus');
    gone(view);
  });
  it('hides the nav on the success screen (signed in)', async () => {
    h.auth.user = ME;
    mount(path, '/claim/:token', <ClaimLinkPage />);
    await screen.findByTestId('claim-continue');
    expect(chrome()).toBe('focus');
  });
  it('keeps the nav while resolving, on an invalid link, on a refusal and when done', async () => {
    h.auth.authStatus = 'resolving';
    mount(path, '/claim/:token', <ClaimLinkPage />);
    expect(chrome()).toBe('site');
    cleanup();
    h.auth.authStatus = 'ready';
    mount('/claim/nope', '/claim/:token', <ClaimLinkPage />);
    await screen.findByTestId('claim-refusal-invalid');
    expect(chrome()).toBe('site');
    cleanup();
    h.auth.user = ME;
    h.orgRedeem.mockResolvedValue({ kind: 'refused', reason: 'expired' });
    mount(path, '/claim/:token', <ClaimLinkPage />);
    await screen.findByTestId('claim-refusal-expired');
    expect(chrome()).toBe('site');
    cleanup();
    h.orgRedeem.mockResolvedValue({ kind: 'success', organiserId: null, aboutYouNeeded: false });
    mount(path, '/claim/:token', <ClaimLinkPage />);
    fireEvent.click(await screen.findByTestId('claim-continue'));
    await screen.findByTestId('claim-done-line');
    expect(chrome()).toBe('site');
  });
});

describe('/claim/teacher/:token', () => {
  const path = '/claim/teacher/tok';
  it('keeps the nav while loading, hides it on the open step, and brings it back after unmount', async () => {
    const view = mount(path, '/claim/teacher/:token', <TeacherClaimPage />);
    expect(chrome()).toBe('site');
    await screen.findByText('Hi Ana');
    expect(chrome()).toBe('focus');
    gone(view);
  });
  it('keeps the nav on a dead link', async () => {
    h.classPeek.mockResolvedValue({ valid: false, status: 'expired', displayName: null, eventName: null, nightDate: null });
    mount(path, '/claim/teacher/:token', <TeacherClaimPage />);
    await screen.findByText('This link doesn’t work any more');
    expect(chrome()).toBe('site');
  });
  it('hides the nav on the email step after the tap', async () => {
    mount(path, '/claim/teacher/:token', <TeacherClaimPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Claim my profile' }));
    await screen.findByText('Your email');
    expect(chrome()).toBe('focus');
  });
  it('keeps the nav once it is claimed', async () => {
    h.classPeek.mockResolvedValue({ valid: true, status: 'linked', displayName: 'Ana', eventName: null, nightDate: null });
    mount(path, '/claim/teacher/:token', <TeacherClaimPage />);
    await screen.findByText('It’s yours');
    expect(chrome()).toBe('site');
  });
});

describe.each([['teacher only', false], ['anyone', true]])('/claim/teacher-link/:token (%s)', (_name, anyone) => {
  const path = `/claim/teacher-link/${TOKEN}`;
  const page = () => mount(path, '/claim/teacher-link/:token', <TeacherLinkClaimPage />);
  it('keeps the nav while loading, hides it on "Is this you?", and brings it back after unmount', async () => {
    h.anyone = anyone;
    const view = page();
    expect(chrome()).toBe('site');
    await screen.findByText('Is this you?');
    await waitFor(() => expect(chrome()).toBe('focus'));
    gone(view);
  });
  it('hides the nav on the email-code proof', async () => {
    h.anyone = anyone;
    h.auth.user = ME;
    page();
    fireEvent.click(await screen.findByText('This is me'));
    await screen.findByText('Check your email');
    expect(chrome()).toBe('focus');
  });
  it('keeps the nav on a dead link and on a failed check', async () => {
    h.anyone = anyone;
    h.linkPeek.mockResolvedValue({ status: 'expired', displayName: null, city: null });
    h.anyonePeek.mockResolvedValue({ status: 'expired', displayName: null, city: null, roles: [], photoUrl: null, djName: null });
    page();
    await screen.findByText('Link not working');
    expect(chrome()).toBe('site');
    cleanup();
    h.linkPeek.mockRejectedValue(new Error('x'));
    h.anyonePeek.mockRejectedValue(new Error('x'));
    page();
    await screen.findByText('Something went wrong');
    expect(chrome()).toBe('site');
  });
});
