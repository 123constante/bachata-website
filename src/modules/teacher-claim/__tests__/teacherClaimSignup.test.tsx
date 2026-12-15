// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, fireEvent, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const api = vi.hoisted(() => ({ peek: vi.fn(), redeem: vi.fn() }));
vi.mock('../teacherAdminClaimApi', async (orig) => ({
  ...(await orig<typeof import('../teacherAdminClaimApi')>()),
  peekTeacherAdminClaim: api.peek, redeemTeacherAdminClaim: api.redeem,
}));
const sw = vi.hoisted(() => ({ on: true }));
vi.mock('../claimSignupFlag', () => ({ get TEACHER_CLAIM_SIGNUP_ENABLED() { return sw.on; } }));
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
const page = () => render(<MemoryRouter><ClaimPage /></MemoryRouter>);
const open = (city: string | null = 'Madrid') => api.peek.mockResolvedValue({ status: 'open', displayName: 'Carlos & Paz', city });

afterEach(cleanup);
beforeEach(() => { vi.clearAllMocks(); sw.on = true; auth.user = null; open(); });

describe('switch ON, signed out, open link', () => {
  it('shows heading, name, mockup copy, Create account and sign-in link with returnTo', async () => {
    page();
    expect(await screen.findByText('Is this you?')).toBeTruthy();
    expect(screen.getByTestId('claim-name').textContent).toBe('Carlos & Paz');
    expect(screen.getByText('Create an account to take over this page. You can add your photo next.')).toBeTruthy();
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
    expect(screen.getByTestId('claim-card')).toBeTruthy();
  });
  it.each([null, ''])('card: city %j shows just Teacher', async (city) => {
    open(city as string | null);
    page();
    expect((await screen.findByTestId('claim-role')).textContent).toBe('Teacher');
  });
});

describe('switch OFF', () => {
  it('renders today: sign-in button only, no Create account', async () => {
    sw.on = false;
    page();
    expect(await screen.findByText('Sign in with email code')).toBeTruthy();
    expect(screen.getByText('Sign in with your email. We send you a code. This link works once.')).toBeTruthy();
    expect(screen.queryByText('Create account')).toBeNull();
    expect(screen.queryByTestId('claim-card')).toBeNull();
    expect(screen.queryByTestId('claim-role')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Is this you?' }).className).toBe('text-[22px] font-bold');
    expect(screen.getByTestId('claim-name').className).toBe('text-[18px] font-semibold');
    expect(screen.getByRole('link', { name: 'Sign in with email code' }).getAttribute('href')).toBe(`/auth?mode=signin&returnTo=${RETURN}`);
  });
});

describe('failures', () => {
  it('network error on peek: retry text, no dead text, no Create account', async () => {
    api.peek.mockRejectedValue(new Error('net'));
    page();
    expect(await screen.findByText('Something went wrong')).toBeTruthy();
    expect(screen.queryByTestId('claim-dead')).toBeNull();
    expect(screen.queryByText('Create account')).toBeNull();
  });
  it.each(['used', 'revoked', 'expired', 'invalid'])('%s link: dead copy, no Create account', async (status) => {
    api.peek.mockResolvedValue({ status, displayName: null });
    page();
    expect((await screen.findByTestId('claim-dead')).textContent).toMatch(/doesn’t work any more/);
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
    await waitFor(() => expect(nav).toHaveBeenCalledWith('/account/t'));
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
    expect((await screen.findByTestId('claim-dead')).textContent).toBe('This profile already has an owner.');
  });
  it('already_linked ok true repeat goes to /account/t', async () => {
    api.redeem.mockResolvedValue({ ok: true, status: 'already_linked', profileId: 'p' });
    await press();
    await waitFor(() => expect(nav).toHaveBeenCalledWith('/account/t'));
  });
  it('already_linked ok false shows the profile-linked copy', async () => {
    api.redeem.mockResolvedValue({ ok: false, status: 'already_linked', profileId: 'x' });
    await press();
    expect((await screen.findByTestId('claim-dead')).textContent).toMatch(/already has a profile/);
  });
  it('rate_limited', async () => {
    api.redeem.mockResolvedValue({ ok: false, status: 'rate_limited', profileId: null });
    await press();
    expect((await screen.findByTestId('claim-dead')).textContent).toMatch(/Too many tries/);
  });
  it('a thrown redeem keeps the button and says try again', async () => {
    api.redeem.mockRejectedValue(new Error('net'));
    await press();
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'This is me' })).toBeTruthy();
  });
});

describe('create-account line follows the signed-in state', () => {
  const CREATE = 'Create an account to take over this page. You can add your photo next.';
  const SIGNED_IN = 'Sign in with your email. We send you a code. This link works once.';
  it('switch on, signed out: create line', async () => {
    page();
    await screen.findByText('Is this you?');
    expect(screen.queryByText(CREATE)).toBeTruthy();
  });
  it('switch on, signed in: no create line, signed-in wording', async () => {
    auth.user = { id: 'u1', email: 'a@b.co' };
    page();
    await screen.findByText('Is this you?');
    expect(screen.queryByText(CREATE)).toBeNull();
    expect(screen.queryByText(SIGNED_IN)).toBeTruthy();
  });
  it('switch off: unchanged wording', async () => {
    sw.on = false;
    page();
    await screen.findByText('Is this you?');
    expect(screen.queryByText(CREATE)).toBeNull();
    expect(screen.queryByText(SIGNED_IN)).toBeTruthy();
  });
});
