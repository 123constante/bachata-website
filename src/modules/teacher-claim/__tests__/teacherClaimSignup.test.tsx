// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, fireEvent, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const api = vi.hoisted(() => ({ peek: vi.fn(), redeem: vi.fn() }));
vi.mock('../teacherAdminClaimApi', async (orig) => ({
  ...(await orig<typeof import('../teacherAdminClaimApi')>()),
  peekTeacherAdminClaim: api.peek, redeemTeacherAdminClaim: api.redeem,
}));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
const nav = vi.hoisted(() => vi.fn());
vi.mock('react-router-dom', async (orig) => ({ ...(await orig<typeof import('react-router-dom')>()), useNavigate: () => nav, useParams: () => ({ token: TOKEN }) }));
vi.mock('@/lib/seo/useSeo', () => ({ useSeo: () => {} }));
vi.mock('@/hooks/useNoindexMeta', () => ({ useNoindexMeta: () => {} }));
const auth = vi.hoisted(() => ({ user: null as null | { id: string; email: string } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: auth.user, authStatus: 'ready' }) }));
vi.mock('@/modules/organiser/shared/components/EmailCodeProof', () => ({ EmailCodeProof: () => <div>code-proof</div> }));

import ClaimPage from '../TeacherLinkClaimPage';
import { teacherLinkReturnTo } from '../teacherAdminClaimApi';
import { sanitizeReturnTo } from '@/lib/authRouting';
import { shouldHonorReturnTo } from '@/lib/auth-otp-routing';

const TOKEN = 'a'.repeat(64);
const RETURN = encodeURIComponent(`/claim/teacher-link/${TOKEN}`);
const page = () => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><ClaimPage /></MemoryRouter></QueryClientProvider>);
const open = (city: string | null = 'Madrid') => api.peek.mockResolvedValue({ status: 'open', displayName: 'Carlos & Paz', city });

afterEach(cleanup);
beforeEach(() => { vi.clearAllMocks(); sessionStorage.clear(); auth.user = null; open(); });

describe('signed out, open link', () => {
  it('shows heading, name, mockup copy, Create account and sign-in link with returnTo', async () => {
    page();
    expect(await screen.findByText('Is this you?')).toBeTruthy();
    expect(screen.getByTestId('claim-name').textContent).toBe('Carlos & Paz');
    expect(screen.getByText(/Add your email\. We send you a code\. This link works once\.$/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'This is me' }));
    expect(screen.getByRole('link', { name: 'Create account' }).getAttribute('href')).toBe(`/auth?mode=signup&returnTo=${RETURN}`);
    expect(screen.getByRole('link', { name: /I already have an account/ }).getAttribute('href')).toBe(`/auth?mode=signin&returnTo=${RETURN}`);
    expect(screen.queryByText('Sign in with email code')).toBeNull();
  });
  it('the returnTo survives the auth page (it accepts the claim path unchanged)', () => {
    expect(sanitizeReturnTo(teacherLinkReturnTo(TOKEN))).toBe(`/claim/teacher-link/${TOKEN}`);
    expect(decodeURIComponent(RETURN)).toBe(teacherLinkReturnTo(TOKEN));
  });
  it('a new account comes back to the claim link (needs organiser self-serve on)', () => {
    expect(shouldHonorReturnTo({ returnTo: teacherLinkReturnTo(TOKEN), isSignupFlow: true, organiserSelfServe: true, organiserSignup: true })).toBe(true);
  });
  it('card: city present shows Teacher \u00b7 Madrid', async () => {
    page();
    expect((await screen.findByTestId('claim-role')).textContent).toBe('Teacher \u00b7 Madrid');
  });
  it.each([null, ''])('card: city %j shows just Teacher', async (city) => {
    open(city as string | null);
    page();
    expect((await screen.findByTestId('claim-role')).textContent).toBe('Teacher');
  });
});

describe('failures', () => {
  it('network error on peek: retry text, no dead text, no Create account', async () => {
    api.peek.mockRejectedValue(new Error('net'));
    page();
    expect(await screen.findByText('Something went wrong')).toBeTruthy();
    expect(screen.queryByText('Link not working')).toBeNull();
    expect(screen.queryByText('Create account')).toBeNull();
  });
  it.each(['revoked', 'expired', 'invalid'])('%s link: dead copy, no Create account', async (status) => {
    api.peek.mockResolvedValue({ status, displayName: null });
    page();
    expect(await screen.findByText('This link doesn’t work any more')).toBeTruthy();
    expect(screen.queryByText('Create account')).toBeNull();
  });
  it('already signed in: This is me, no Create account', async () => {
    auth.user = { id: 'u', email: 'a@b.c' };
    page();
    expect(await screen.findByRole('button', { name: 'This is me' })).toBeTruthy();
    expect(screen.queryByText('Create account')).toBeNull();
  });
  const press = async () => { auth.user = { id: 'u', email: 'a@b.c' }; page(); fireEvent.click(await screen.findByRole('button', { name: 'This is me' })); };
  it('after sign-up, redeemed goes to /account/t', async () => {
    api.redeem.mockResolvedValue({ ok: true, status: 'redeemed', profileId: 'p' });
    await press();
    await waitFor(() => expect(nav).toHaveBeenCalledWith('/account/t', { replace: true }));
  });
  it('email_unproven shows the email code proof', async () => {
    api.redeem.mockResolvedValue({ ok: false, status: 'email_unproven', profileId: null });
    await press();
    expect(await screen.findByTestId('claim-unproven')).toBeTruthy();
    expect(screen.getByText('code-proof')).toBeTruthy();
  });
  it('taken', async () => {
    api.redeem.mockResolvedValue({ ok: false, status: 'taken', profileId: null });
    await press();
    expect(await screen.findByText('Already claimed')).toBeTruthy();
    expect(screen.getByText('This profile already has an owner.')).toBeTruthy();
  });
  it('already_linked ok true repeat goes to /account/t', async () => {
    api.redeem.mockResolvedValue({ ok: true, status: 'already_linked', profileId: 'p' });
    await press();
    await waitFor(() => expect(nav).toHaveBeenCalledWith('/account/t', { replace: true }));
  });
  it('already_linked ok false shows the profile-linked copy', async () => {
    api.redeem.mockResolvedValue({ ok: false, status: 'already_linked', profileId: 'x' });
    await press();
    expect(await screen.findByText('Your account already has a profile.')).toBeTruthy();
  });
  it('rate_limited', async () => {
    api.redeem.mockResolvedValue({ ok: false, status: 'rate_limited', profileId: null });
    await press();
    expect(await screen.findByText('Too many tries.')).toBeTruthy();
  });
  it('a thrown redeem keeps the button and says try again', async () => {
    api.redeem.mockRejectedValue(new Error('net'));
    await press();
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'This is me' })).toBeTruthy();
  });
});

describe('the line follows the signed-in state', () => {
  const ASKS = /Add your email\. We send you a code\./;
  it('signed out: asks for the email', async () => {
    page();
    await screen.findByText('Is this you?');
    expect(screen.getByText(ASKS)).toBeTruthy();
  });
  it('signed in: no email asked for, only that the link works once', async () => {
    auth.user = { id: 'u1', email: 'a@b.co' };
    page();
    await screen.findByText('Is this you?');
    expect(screen.queryByText(ASKS)).toBeNull();
    expect(screen.getByText(/This link works once\.$/)).toBeTruthy();
  });
});
