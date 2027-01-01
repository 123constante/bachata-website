// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, fireEvent, cleanup, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { ClaimRole } from '../claimAnyoneApi';

const api = vi.hoisted(() => ({ peek: vi.fn(), redeem: vi.fn(), oldPeek: vi.fn() }));
vi.mock('../claimAnyoneApi', async (orig) => ({
  ...(await orig<typeof import('../claimAnyoneApi')>()),
  peekClaimLink: api.peek, redeemClaimLink: api.redeem,
}));
vi.mock('../teacherAdminClaimApi', async (orig) => ({
  ...(await orig<typeof import('../teacherAdminClaimApi')>()),
  peekTeacherAdminClaim: api.oldPeek,
}));
const sw = vi.hoisted(() => ({ on: true }));
vi.mock('../claimAnyoneFlag', () => ({ get CLAIM_ANYONE_ENABLED() { return sw.on; } }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
const nav = vi.hoisted(() => vi.fn());
const route = vi.hoisted(() => ({ token: 'a'.repeat(64) }));
vi.mock('react-router-dom', async (orig) => ({ ...(await orig<typeof import('react-router-dom')>()), useNavigate: () => nav, useParams: () => ({ token: route.token }) }));
const seo = vi.hoisted(() => vi.fn());
vi.mock('@/lib/seo/useSeo', () => ({ useSeo: seo }));
vi.mock('@/hooks/useNoindexMeta', () => ({ useNoindexMeta: () => {} }));
const auth = vi.hoisted(() => ({ user: null as null | { id: string; email: string } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: auth.user, authStatus: 'ready' }) }));
const proof = vi.hoisted(() => ({ onProven: null as null | (() => void), look: undefined as unknown, onSendFailed: undefined as undefined | ((f: boolean) => void) }));
vi.mock('@/modules/organiser/shared/components/EmailCodeProof', () => ({
  codeProofPlain: { box: 'plain' },
  EmailCodeProof: ({ onProven, look, onSendFailed }: { onProven: () => void; look?: unknown; onSendFailed?: (f: boolean) => void }) => { proof.onProven = onProven; proof.look = look; proof.onSendFailed = onSendFailed; return <div>code-proof</div>; },
}));
const invalidate = vi.hoisted(() => vi.fn());
const qc = vi.hoisted(() => ({ invalidateQueries: invalidate }));
vi.mock('@tanstack/react-query', async (orig) => ({ ...(await orig<typeof import('@tanstack/react-query')>()), useQueryClient: () => qc }));
const REPLACE = { replace: true };
vi.mock('@/components/auth/CardSignInDoor', () => ({ CardSignInDoor: () => <div>card-door</div> }));
import { flags } from '@/lib/featureFlags';

import ClaimPage from '../TeacherLinkClaimPage';
import { claimCardLines } from '../ClaimAnyonePage';

const TOKEN = 'a'.repeat(64);
const RETURN = encodeURIComponent(`/claim/teacher-link/${TOKEN}`);
const page = () => render(<MemoryRouter><ClaimPage /></MemoryRouter>);
const LOBO = { status: 'open', displayName: 'Carlos', djName: 'Dj Lobo', city: 'London', roles: ['teaching', 'djing'] as ClaimRole[], photoUrl: 'https://x/p.jpg' };
const ARIF = { status: 'open', displayName: 'Arif', djName: null, city: null, roles: ['teaching'] as ClaimRole[], photoUrl: null };
const signIn = () => { auth.user = { id: 'u', email: 'a@b.c' }; };
const press = async () => { signIn(); page(); fireEvent.click(await screen.findByRole('button', { name: 'This is me' })); };
/** The refusal on screen: its title bar, its big line and the line under it. */
const dead = async (big: string) => { await screen.findByRole('heading', { name: big }); return [...document.querySelectorAll('h1, h2, .tj-line')].map((e) => e.textContent); };
const DEAD = ['Link not working', 'This link doesn’t work any more', 'Ask the person who sent it for a new one.'];

afterEach(cleanup);
beforeEach(() => { vi.clearAllMocks(); sw.on = true; auth.user = null; route.token = TOKEN; proof.onProven = null; sessionStorage.clear(); api.peek.mockResolvedValue(LOBO); });

describe('card lines', () => {
  it.each([
    [LOBO, 'Dj Lobo', 'Carlos', 'Teacher · DJ · London'],
    [ARIF, 'Arif', null, 'Teacher'],
    [{ displayName: 'Ana', djName: null, city: 'Leeds', roles: ['dancing'] }, 'Ana', null, 'Dancer · Leeds'],
    [{ displayName: null, djName: null, city: null, roles: ['djing', 'dancing'] }, 'This person', null, 'DJ · Dancer'],
    [{ displayName: 'Lobo', djName: 'Lobo', city: null, roles: ['djing'] }, 'Lobo', null, 'DJ'],
    [{ displayName: 'lobo', djName: 'Lobo', city: null, roles: ['djing'] }, 'Lobo', null, 'DJ'],
  ] as const)('%#', (p, name, sub, meta) => {
    expect(claimCardLines({ ...p, roles: [...p.roles] })).toEqual({ name, sub, meta });
  });
  it('no teacher wording for a DJ-only person', async () => {
    api.peek.mockResolvedValue({ ...LOBO, roles: ['djing'], city: null });
    page();
    expect((await screen.findByTestId('claim-role')).textContent).toBe('DJ');
    expect(document.body.textContent).not.toMatch(/teach/i);
  });
});

describe('screens', () => {
  it('out: signed out with photo', async () => {
    page();
    expect(await screen.findByText('Is this you?')).toBeTruthy();
    expect(document.querySelector('img.tj-ring')?.getAttribute('src')).toBe(LOBO.photoUrl);
    expect(screen.getByTestId('claim-name').textContent).toBe('Dj Lobo');
    expect(screen.getByTestId('claim-sub').textContent).toBe('Carlos');
    expect(screen.getByText(/Add your email\. We send you a code\. This link works once\.$/)).toBeTruthy();
    expect(screen.queryAllByRole('link')).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'This is me' }));
    expect(api.redeem).not.toHaveBeenCalled();
    expect(screen.getByRole('link', { name: 'Create account' }).getAttribute('href')).toBe(`/auth?mode=signup&returnTo=${RETURN}`);
    expect(screen.getByRole('link', { name: /I already have an account/ }).getAttribute('href')).toBe(`/auth?mode=signin&returnTo=${RETURN}`);
    expect(seo).toHaveBeenCalledWith(expect.objectContaining({ description: 'Claim your profile on Bachata Calendar.' }));
  });
  it('no photo: the first letter', async () => {
    api.peek.mockResolvedValue(ARIF);
    page();
    await screen.findByText('Is this you?');
    expect(document.querySelector('img')).toBeNull();
    expect(document.querySelector('.tj-ring')?.textContent).toBe('A');
  });
  it('back from the sign-in: the tap they made claims once, by itself', async () => {
    api.redeem.mockResolvedValue({ status: 'redeemed', ok: true, roles: ['djing'] });
    const out = page();
    fireEvent.click(await screen.findByRole('button', { name: 'This is me' }));
    out.unmount();
    signIn(); page();
    await waitFor(() => expect(nav).toHaveBeenCalledWith('/account/dj', REPLACE));
    expect(api.redeem).toHaveBeenCalledTimes(1);
  });
  it('wait: the pale rows while the peek loads', () => {
    api.peek.mockReturnValue(new Promise(() => {}));
    page();
    expect(screen.getByRole('status', { name: 'Loading' })).toBeTruthy();
  });
  it('in: signed in shows This is me and no Create account', async () => {
    signIn(); page();
    expect(await screen.findByRole('button', { name: 'This is me' })).toBeTruthy();
    expect(screen.getByText('This link works once.')).toBeTruthy();
    expect(screen.queryByText('Create account')).toBeNull();
  });
  it('claiming: button disabled while redeem runs', async () => {
    api.redeem.mockReturnValue(new Promise(() => {}));
    await press();
    await waitFor(() => expect((screen.getByRole('button', { name: 'This is me' }) as HTMLButtonElement).disabled).toBe(true));
  });
  it.each([
    [['teaching', 'djing'], '/account/t'], [['djing', 'dancing'], '/account/dj'], [['dancing'], '/account/dancer'],
  ])('redeemed with %j goes to %s', async (roles, to) => {
    api.redeem.mockResolvedValue({ status: 'redeemed', ok: true, roles });
    await press();
    await waitFor(() => expect(nav).toHaveBeenCalledWith(to, REPLACE));
    expect(invalidate).toHaveBeenCalled();
  });
  it('already_linked ok goes to the area', async () => {
    api.redeem.mockResolvedValue({ status: 'already_linked', ok: true, roles: ['djing'] });
    await press();
    await waitFor(() => expect(nav).toHaveBeenCalledWith('/account/dj', REPLACE));
  });
});

describe('failures', () => {
  it('net: peek throws, Try again reads it again', async () => {
    api.peek.mockRejectedValueOnce(new Error('net'));
    page();
    expect(await screen.findByText('Something went wrong')).toBeTruthy();
    expect(screen.getByText('Check your signal and try again.')).toBeTruthy();
    expect(screen.queryByText('This is me')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Is this you?')).toBeTruthy();
  });
  it('err: redeem throws, error shown, button usable again', async () => {
    api.redeem.mockRejectedValueOnce(new Error('net'));
    await press();
    expect((await screen.findByRole('alert')).textContent).toBe('Something went wrong. Try again.');
    const btn = screen.getByRole('button', { name: 'This is me' }) as HTMLButtonElement;
    await waitFor(() => expect(btn.disabled).toBe(false));
    api.redeem.mockResolvedValueOnce({ status: 'redeemed', ok: true, roles: ['dancing'] });
    fireEvent.click(btn);
    await waitFor(() => expect(nav).toHaveBeenCalledWith('/account/dancer', REPLACE));
  });
  it.each([
    ['taken', ['Claimed', 'Already claimed', 'This profile already has an owner.']],
    ['already_linked', ['Already linked', 'Your account already has a profile.', 'Ask the person who sent the link.']],
    ['rate_limited', ['Too many tries', 'Too many tries.', 'Try again in an hour.']],
    ['used', DEAD],
    ['expired', DEAD],
  ])('redeem %s', async (status, words) => {
    api.redeem.mockResolvedValue({ status, ok: false, roles: [] });
    await press();
    expect(await dead(words[1])).toEqual(words);
    expect(screen.getByRole('link', { name: status === 'rate_limited' ? 'Done' : 'Go to Bachata Calendar' }).getAttribute('href')).toBe('/');
    expect(nav).not.toHaveBeenCalled();
  });
  it('hunt_w3_b90_fixed: signed out, peek used: sign in with the way back, no name shown', async () => {
    api.peek.mockResolvedValue({ ...ARIF, status: 'used' });
    page();
    expect((await screen.findByRole('link', { name: 'Sign in' })).getAttribute('href')).toMatch(/^\/auth\?mode=signin&returnTo=%2Fclaim%2Fteacher-link%2F/);
    expect(screen.queryByText('Link not working')).toBeNull();
    expect(screen.queryByTestId('claim-name')).toBeNull();
    expect(api.redeem).not.toHaveBeenCalled();
  });
  it.each(['revoked', 'expired', 'invalid'])('signed out, peek %s: Link not working', async (status) => {
    api.peek.mockResolvedValue({ ...ARIF, status });
    page();
    expect(await dead(DEAD[1])).toEqual(DEAD);
    expect(api.redeem).not.toHaveBeenCalled();
  });
  it('mine: own used link goes to the area', async () => {
    api.peek.mockResolvedValue({ ...LOBO, status: 'used' });
    api.redeem.mockResolvedValue({ status: 'already_linked', ok: true, roles: ['djing'] });
    signIn(); page();
    await waitFor(() => expect(nav).toHaveBeenCalledWith('/account/dj', REPLACE));
    expect(screen.getByRole('status', { name: 'Loading' })).toBeTruthy();
  });
  // Was "Link not working": the link did work, for the owner it already has.
  it('used link signed in, redeem refused (not mine): Already claimed', async () => {
    api.peek.mockResolvedValue({ ...LOBO, status: 'used' });
    api.redeem.mockResolvedValue({ status: 'used', ok: false, roles: [] });
    signIn(); page();
    expect(await screen.findByRole('heading', { name: 'Already claimed' })).toBeTruthy();
    expect(screen.queryByText('Link not working')).toBeNull();
    expect(nav).not.toHaveBeenCalled();
  });
  it('used link signed in, too many tries: says so, never Already claimed', async () => {
    api.peek.mockResolvedValue({ ...LOBO, status: 'used' });
    api.redeem.mockResolvedValue({ status: 'rate_limited', ok: false, roles: [] });
    signIn(); page();
    expect(await screen.findByText('Try again in an hour.')).toBeTruthy();
    expect(screen.queryByText('Already claimed')).toBeNull();
  });
  it('used link signed in, redeem throws: retryable error, never Link not working, retry reaches the area', async () => {
    api.peek.mockResolvedValue({ ...LOBO, status: 'used' });
    api.redeem.mockRejectedValueOnce(new Error('net'));
    signIn(); page();
    expect(await screen.findByRole('heading', { name: 'Something went wrong' })).toBeTruthy();
    expect(screen.getByText('Check your signal and try again.')).toBeTruthy();
    expect(screen.queryByText('Link not working')).toBeNull();
    expect(nav).not.toHaveBeenCalled();
    api.redeem.mockResolvedValueOnce({ status: 'already_linked', ok: true, roles: ['djing'] });
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(nav).toHaveBeenCalledWith('/account/dj', REPLACE));
    expect(api.redeem).toHaveBeenCalledTimes(2);
  });
  it('own used link, session without email code: Check your email, never Link not working, proven reaches the area', async () => {
    api.peek.mockResolvedValue({ ...LOBO, status: 'used' });
    api.redeem.mockResolvedValueOnce({ status: 'email_unproven', ok: false, roles: [] });
    signIn(); page();
    expect(await screen.findByRole('heading', { name: 'Check your email' })).toBeTruthy();
    expect(screen.getByTestId('claim-unproven').textContent).toBe('Please sign in with the email code first, so we know it is you.');
    expect(proof.look).toMatchObject({ input: 'tj-f', main: 'tj-go' });
    expect(screen.queryByText('Link not working')).toBeNull();
    expect(nav).not.toHaveBeenCalled();
    api.redeem.mockResolvedValueOnce({ status: 'already_linked', ok: true, roles: ['djing'] });
    act(() => proof.onProven?.());
    await waitFor(() => expect(nav).toHaveBeenCalledWith('/account/dj', REPLACE));
    expect(api.redeem).toHaveBeenCalledTimes(2);
  });
  it('failed first send hides the sign-in line, a later successful send shows it again', async () => {
    api.redeem.mockResolvedValueOnce({ status: 'email_unproven', ok: false, roles: [] });
    await press();
    await screen.findByTestId('claim-unproven');
    act(() => proof.onSendFailed?.(true));
    expect(screen.queryByTestId('claim-unproven')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Check your email' })).toBeTruthy();
    expect(screen.getByText('code-proof')).toBeTruthy();
    act(() => proof.onSendFailed?.(false));
    expect(screen.getByTestId('claim-unproven')).toBeTruthy();
  });
  it('email_unproven: code screen, then proven redeems again', async () => {
    api.redeem.mockResolvedValueOnce({ status: 'email_unproven', ok: false, roles: [] });
    await press();
    expect((await screen.findByTestId('claim-unproven')).textContent).toBe('Please sign in with the email code first, so we know it is you.');
    expect(screen.getByRole('heading', { name: 'Check your email' })).toBeTruthy();
    expect(proof.look).toMatchObject({ input: 'tj-f', main: 'tj-go' });
    api.redeem.mockResolvedValueOnce({ status: 'redeemed', ok: true, roles: ['teaching'] });
    act(() => proof.onProven?.());
    await waitFor(() => expect(nav).toHaveBeenCalledWith('/account/t', REPLACE));
    expect(api.redeem).toHaveBeenCalledTimes(2);
  });
  it('token changes while loading: the late answer for the old token never shows', async () => {
    let first: (v: unknown) => void = () => {};
    api.peek.mockReturnValueOnce(new Promise((r) => { first = r; })).mockResolvedValueOnce(ARIF);
    const v = page();
    route.token = 'b'.repeat(64);
    v.rerender(<MemoryRouter><ClaimPage /></MemoryRouter>);
    expect((await screen.findByTestId('claim-name')).textContent).toBe('Arif');
    await act(async () => { first(LOBO); });
    expect(screen.getByTestId('claim-name').textContent).toBe('Arif');
    expect(api.peek).toHaveBeenLastCalledWith('b'.repeat(64));
  });
});

describe('switch off', () => {
  it('renders the teacher page, never the new api', async () => {
    sw.on = false;
    api.oldPeek.mockResolvedValue({ status: 'open', displayName: 'Carlos', city: null });
    page();
    expect(await screen.findByTestId('teacher-link-claim')).toBeTruthy();
    expect(screen.queryByTestId('claim-anyone')).toBeNull();
    expect(api.peek).not.toHaveBeenCalled();
  });
});
