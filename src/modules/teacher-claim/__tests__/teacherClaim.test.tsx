// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, fireEvent, cleanup } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const api = vi.hoisted(() => ({ list: vi.fn(), issue: vi.fn(), peek: vi.fn(), redeem: vi.fn() }));
vi.mock('../teacherAdminClaimApi', async (orig) => ({
  ...(await orig<typeof import('../teacherAdminClaimApi')>()),
  fetchUnclaimedTeachers: api.list, issueTeacherClaimLink: api.issue,
  peekTeacherAdminClaim: api.peek, redeemTeacherAdminClaim: api.redeem,
}));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
const gate = vi.hoisted(() => ({ admin: true, signedIn: true }));
vi.mock('@/components/auth/AuthGuard', () => ({ AuthGuard: ({ children }: { children: React.ReactNode }) => (gate.signedIn ? <>{children}</> : <p>sign-in-wall</p>) }));
vi.mock('@/hooks/useIsAdmin', () => ({ useIsAdmin: () => ({ isAdmin: gate.admin, isPending: false, isError: false, refetch: vi.fn() }) }));
const nav = vi.hoisted(() => vi.fn());
vi.mock('react-router-dom', async (orig) => ({ ...(await orig<typeof import('react-router-dom')>()), useNavigate: () => nav }));
const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: rpc }));
vi.mock('@/lib/seo/useSeo', () => ({ useSeo: () => {} }));
vi.mock('@/hooks/useNoindexMeta', () => ({ useNoindexMeta: () => {} }));
const auth = vi.hoisted(() => ({ user: null as null | { id: string; email: string } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: auth.user, authStatus: 'ready' }) }));
vi.mock('@/modules/organiser/shared/components/EmailCodeProof', () => ({ EmailCodeProof: () => <div>code-proof</div> }));

import AdminPage from '../AdminTeachersUnclaimedPage';
import ClaimPage from '../TeacherLinkClaimPage';
import { isPairName, claimMessage } from '../teacherAdminClaimApi';
import { scrubPathSecrets } from '@/lib/scrubPathSecrets';
import { createReporter } from '@/lib/clientErrorReporter';
const real = await vi.importActual<typeof import('../teacherAdminClaimApi')>('../teacherAdminClaimApi');

const row = (id: string, name: string, link = 'none') => ({ profileId: id, displayName: name, cityName: 'London', hasPhoto: true, upcomingClasses: 2, linkStatus: link });
const wrap = (ui: React.ReactNode, path = '/') => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[path]}><Routes><Route path="/claim/teacher-link/:token" element={ui} /><Route path="*" element={ui} /></Routes></MemoryRouter>
  </QueryClientProvider>
);

afterEach(cleanup);
beforeEach(() => { vi.clearAllMocks(); sessionStorage.clear(); auth.user = null; gate.admin = true; gate.signedIn = true; });

describe('flag', () => {
  it('ships off and routes are gated by it', async () => {
    const { readFileSync } = await import('node:fs');
    expect(readFileSync('src/lib/featureFlags.ts', 'utf8')).toMatch(/teacherAdminClaim: import\.meta\.env\.VITE_ENABLE_TEACHER_ADMIN_CLAIM === 'true'/);
    const routes = readFileSync('src/components/AnimatedRoutes.tsx', 'utf8');
    expect(routes).toMatch(/flags\.teacherAdminClaim && <Route path="\/admin\/teachers-unclaimed"/);
    expect(routes).toMatch(/flags\.teacherAdminClaim && <Route path="\/claim\/teacher-link\/:token"/);
  });
});

describe('admin list', () => {
  beforeEach(() => api.list.mockResolvedValue([row('a', 'Ana Ruiz'), row('b', 'Joe & Mia'), row('c', 'Sam Lee', 'open')]));
  it('renders 3 rows, pair is by hand, open shows re-make', async () => {
    render(wrap(<AdminPage />));
    expect(await screen.findAllByTestId('unclaimed-row')).toHaveLength(3);
    expect(screen.getByText('Make by hand')).toHaveProperty("disabled", true);
    expect(screen.getAllByRole('button', { name: 'Copy link' })).toHaveLength(2);
    expect(screen.getByText(/Link sent/)).toBeTruthy();
    expect(isPairName('A and B')).toBe(true);
  });
  it('copy success falls back to clipboard + Copied', async () => {
    api.issue.mockResolvedValue({ token: 'tok', displayName: 'Ana Ruiz' });
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText }, share: undefined });
    render(wrap(<AdminPage />));
    fireEvent.click((await screen.findAllByRole('button', { name: 'Copy link' }))[0]);
    expect(await screen.findByText('Copied')).toBeTruthy();
    expect(writeText.mock.calls[0][0]).toContain('/claim/teacher-link/tok');
  });
  it('copy failure keeps the list and shows an error', async () => {
    api.issue.mockRejectedValue(new Error('not_unclaimed_teacher'));
    render(wrap(<AdminPage />));
    fireEvent.click((await screen.findAllByRole('button', { name: 'Copy link' }))[0]);
    expect((await screen.findByRole('alert')).textContent).toContain('could not make the link');
    expect(screen.getAllByTestId('unclaimed-row')).toHaveLength(3);
  });
});

describe('claim page', () => {
  const at = () => wrap(<ClaimPage />, '/claim/teacher-link/abc');
  it('open + signed out sends to sign in', async () => {
    api.peek.mockResolvedValue({ status: 'open', displayName: 'Ana Ruiz' });
    render(at());
    expect(await screen.findByText('Is this you?')).toBeTruthy();
    expect(screen.getByTestId('claim-name').textContent).toContain('Ana Ruiz');
    fireEvent.click(screen.getByRole('button', { name: 'This is me' }));
    expect(api.redeem).not.toHaveBeenCalled();
    expect(screen.getByRole('link', { name: 'I already have an account' }).getAttribute('href')).toContain('returnTo=%2Fclaim%2Fteacher-link%2Fabc');
  });
  it('signed in: This is me redeems', async () => {
    auth.user = { id: 'u', email: 'a@b.co' };
    api.peek.mockResolvedValue({ status: 'open', displayName: 'Ana' });
    api.redeem.mockResolvedValue({ status: 'redeemed', ok: true, profileId: 'p' });
    render(at());
    fireEvent.click(await screen.findByRole('button', { name: 'This is me' }));
    await waitFor(() => expect(api.redeem).toHaveBeenCalledWith('abc'));
    await waitFor(() => expect(nav).toHaveBeenCalledWith('/account/t', { replace: true }));
  });
  it('hunt_w3_b90_fixed: peek used, signed out: sign in with the way back', async () => {
    api.peek.mockResolvedValue({ status: 'used', displayName: null });
    render(at());
    expect((await screen.findByRole('link', { name: 'Sign in' })).getAttribute('href')).toMatch(/^\/auth\?mode=signin&returnTo=%2Fclaim%2Fteacher-link%2F/);
    expect(screen.queryByText('Link not working')).toBeNull();
  });
  it.each(['expired', 'revoked', 'invalid'])('peek %s shows the dead-link copy', async (status) => {
    api.peek.mockResolvedValue({ status, displayName: null });
    render(at());
    expect(await screen.findByText('Link not working')).toBeTruthy();
    expect(screen.getByText('Ask the person who sent it for a new one.')).toBeTruthy();
  });
  it('email_unproven asks for the code', async () => {
    auth.user = { id: 'u', email: 'a@b.co' };
    api.peek.mockResolvedValue({ status: 'open', displayName: 'Ana' });
    api.redeem.mockResolvedValueOnce({ status: 'email_unproven', ok: false, profileId: null });
    render(at());
    fireEvent.click(await screen.findByRole('button', { name: 'This is me' }));
    expect(await screen.findByTestId('claim-unproven')).toBeTruthy();
  });
  it('taken shows owner copy', async () => {
    auth.user = { id: 'u', email: 'a@b.co' };
    api.peek.mockResolvedValue({ status: 'open', displayName: 'Ana' });
    api.redeem.mockResolvedValue({ status: 'taken', ok: false, profileId: null });
    render(at());
    fireEvent.click(await screen.findByRole('button', { name: 'This is me' }));
    expect(await screen.findByText('This profile already has an owner.')).toBeTruthy();
  });
  it('rate_limited shows wait copy', async () => {
    auth.user = { id: 'u', email: 'a@b.co' };
    api.peek.mockResolvedValue({ status: 'open', displayName: 'Ana' });
    api.redeem.mockResolvedValue({ status: 'rate_limited', ok: false, profileId: null });
    render(at());
    fireEvent.click(await screen.findByRole('button', { name: 'This is me' }));
    expect(await screen.findByText('Try again in an hour.')).toBeTruthy();
  });
  it('already_linked ok:false explains and does not navigate', async () => {
    auth.user = { id: 'u', email: 'a@b.co' };
    api.peek.mockResolvedValue({ status: 'open', displayName: 'Ana' });
    api.redeem.mockResolvedValue({ status: 'already_linked', ok: false, profileId: null });
    render(at());
    fireEvent.click(await screen.findByRole('button', { name: 'This is me' }));
    expect(await screen.findByText('Your account already has a profile.')).toBeTruthy();
    expect(screen.getByText('Ask the person who sent the link.')).toBeTruthy();
    expect(nav).not.toHaveBeenCalled();
  });
  it('already_linked ok:true goes to the area', async () => {
    auth.user = { id: 'u', email: 'a@b.co' };
    api.peek.mockResolvedValue({ status: 'open', displayName: 'Ana' });
    api.redeem.mockResolvedValue({ status: 'already_linked', ok: true, profileId: 'p' });
    render(at());
    fireEvent.click(await screen.findByRole('button', { name: 'This is me' }));
    await waitFor(() => expect(nav).toHaveBeenCalledWith('/account/t', { replace: true }));
  });
  it('signed-in owner on a used link is sent to their area', async () => {
    auth.user = { id: 'u', email: 'a@b.co' };
    api.peek.mockResolvedValue({ status: 'used', displayName: 'Ana' });
    api.redeem.mockResolvedValue({ status: 'already_linked', ok: true, profileId: 'p' });
    render(at());
    await waitFor(() => expect(nav).toHaveBeenCalledWith('/account/t', { replace: true }));
  });
  it('signed-in non-owner on a used link sees Already claimed', async () => {
    auth.user = { id: 'u', email: 'a@b.co' };
    api.peek.mockResolvedValue({ status: 'used', displayName: 'Ana' });
    api.redeem.mockResolvedValue({ status: 'used', ok: false, profileId: null });
    render(at());
    expect(await screen.findByText('Already claimed')).toBeTruthy();
    expect(nav).not.toHaveBeenCalled();
  });
  it('no 6-digit promise in the copy', async () => {
    api.peek.mockResolvedValue({ status: 'open', displayName: 'Ana' });
    render(at());
    await screen.findByText('Is this you?');
    expect(document.body.textContent).not.toMatch(/6-digit/);
  });
  it('network error keeps the button', async () => {
    auth.user = { id: 'u', email: 'a@b.co' };
    api.peek.mockResolvedValue({ status: 'open', displayName: 'Ana' });
    api.redeem.mockRejectedValue(new Error('x'));
    render(at());
    fireEvent.click(await screen.findByRole('button', { name: 'This is me' }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'This is me' })).toBeTruthy();
  });
});

describe('admin gate', () => {
  it('non-admin sees not found, no list call', async () => {
    gate.admin = false;
    render(wrap(<AdminPage />));
    expect(await screen.findByText('Page not found.')).toBeTruthy();
    expect(api.list).not.toHaveBeenCalled();
  });
  it('signed-out sees the sign-in wall, no list call', async () => {
    gate.signedIn = false;
    render(wrap(<AdminPage />));
    expect(await screen.findByText('sign-in-wall')).toBeTruthy();
    expect(api.list).not.toHaveBeenCalled();
  });
});

describe('pair rule and share', () => {
  it('matches the database rule', () => {
    expect(isPairName('Carlos y Maria Lopez')).toBe(true);
    expect(isPairName('Joe & Mia')).toBe(true);
    expect(isPairName('Ana', 'Ana y Leo', null)).toBe(true);
    expect(isPairName('Ana', null, 'Ruiz and Co')).toBe(true);
    expect(isPairName('Yolanda Ayala', 'Yolanda', 'Ayala')).toBe(false);
  });
  it('pair_profile refusal has its own message', async () => {
    api.list.mockResolvedValue([row('a', 'Ana Ruiz')]);
    api.issue.mockRejectedValue(new Error('invalid_payload: pair_profile'));
    render(wrap(<AdminPage />));
    fireEvent.click(await screen.findByRole('button', { name: 'Copy link' }));
    expect(await screen.findByText('Two people share this profile. Make this link by hand.')).toBeTruthy();
  });
  it('disabled Make by hand shows one reason line', async () => {
    api.list.mockResolvedValue([row('b', 'Carlos y Maria')]);
    render(wrap(<AdminPage />));
    expect(await screen.findByText(/Make this one by hand/)).toBeTruthy();
  });
  it('share cancel falls back to the clipboard and marks sent only once copied', async () => {
    api.list.mockResolvedValue([row('a', 'Ana Ruiz')]);
    api.issue.mockResolvedValue({ token: 'tok', displayName: 'Ana Ruiz' });
    const writeText = vi.fn().mockResolvedValue(undefined);
    const share = vi.fn().mockRejectedValue(Object.assign(new Error('x'), { name: 'AbortError' }));
    Object.assign(navigator, { clipboard: { writeText }, share });
    render(wrap(<AdminPage />));
    fireEvent.click(await screen.findByRole('button', { name: 'Copy link' }));
    expect(await screen.findByText('Copied')).toBeTruthy();
    expect(writeText).toHaveBeenCalled();
    expect(screen.getByText(/Link sent/)).toBeTruthy();
  });
  it('share and clipboard both failing does not mark sent', async () => {
    api.list.mockResolvedValue([row('a', 'Ana Ruiz')]);
    api.issue.mockResolvedValue({ token: 'tok', displayName: 'Ana Ruiz' });
    Object.assign(navigator, { clipboard: { writeText: vi.fn().mockRejectedValue(new Error('no')) }, share: vi.fn().mockRejectedValue(new Error('no')) });
    render(wrap(<AdminPage />));
    fireEvent.click(await screen.findByRole('button', { name: 'Copy link' }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.queryByText(/Link sent/)).toBeNull();
  });
  it('claim message does not greet Unnamed', () => {
    expect(claimMessage('Unnamed teacher', 'u')).toMatch(/^Hi, your/);
    expect(claimMessage('Ana Ruiz', 'u')).toMatch(/^Hi Ana, your/);
  });
});

describe('web vitals path', () => {
  it('scrubs the path it sends', async () => {
    const { readFileSync } = await import('node:fs');
    expect(readFileSync('src/lib/webVitals.ts', 'utf8')).toMatch(/p_path: scrubPathSecrets\(window\.location\.pathname\)/);
  });
});

describe('api against rpcLoose', () => {
  it('list: name, key, mapping', async () => {
    rpc.mockResolvedValue({ data: [{ profile_id: 'p1', display_name: 'Ana', city_name: 'London', has_photo: true, upcoming_classes: 3, link_status: 'open' }], error: null });
    const r = await real.fetchUnclaimedTeachers('an');
    expect(rpc).toHaveBeenCalledWith('admin_unclaimed_teachers_v1', { p_search: 'an' });
    expect(r[0]).toMatchObject({ profileId: 'p1', displayName: 'Ana', cityName: 'London', hasPhoto: true, upcomingClasses: 3, linkStatus: 'open' });
  });
  it('issue: name, key, mapping', async () => {
    rpc.mockResolvedValue({ data: { ok: true, token: 'tk', display_name: 'Ana' }, error: null });
    expect(await real.issueTeacherClaimLink('p1')).toEqual({ token: 'tk', displayName: 'Ana' });
    expect(rpc).toHaveBeenCalledWith('admin_issue_teacher_claim_link_v1', { p_profile_id: 'p1' });
    rpc.mockResolvedValue({ data: { ok: false }, error: null });
    await expect(real.issueTeacherClaimLink('p1')).rejects.toThrow();
  });
  it('peek: name, key, mapping', async () => {
    rpc.mockResolvedValue({ data: { status: 'used', display_name: 'Ana' }, error: null });
    expect(await real.peekTeacherAdminClaim('tk')).toEqual({ status: 'used', displayName: 'Ana', city: null });
    rpc.mockResolvedValue({ data: { status: 'open', display_name: 'Ana', city: ' Madrid ' }, error: null });
    expect((await real.peekTeacherAdminClaim('tk')).city).toBe('Madrid');
    rpc.mockResolvedValue({ data: { status: 'open', display_name: 'Ana', city: 7 }, error: null });
    expect((await real.peekTeacherAdminClaim('tk')).city).toBeNull();
    expect(rpc).toHaveBeenCalledWith('peek_teacher_admin_claim_link_v1', { p_token: 'tk' });
  });
  it('redeem: name, key, ok and profile id kept', async () => {
    rpc.mockResolvedValue({ data: { status: 'already_linked', ok: false, profile_id: 'p9' }, error: null });
    expect(await real.redeemTeacherAdminClaim('tk')).toEqual({ status: 'already_linked', ok: false, profileId: 'p9' });
    expect(rpc).toHaveBeenCalledWith('redeem_teacher_admin_claim_link_v1', { p_token: 'tk' });
  });
});

describe('token scrub', () => {
  const token = 'a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90';
  it('scrubs long hex runs', () => {
    expect(scrubPathSecrets(`/claim/teacher-link/${token}`)).toBe('/claim/teacher-link/<token>');
    expect(scrubPathSecrets('/event/abc123')).toBe('/event/abc123');
  });
  it('error reporter never sends the token', () => {
    const sent: Array<{ p_route: string }> = [];
    const r = createReporter({ send: (x) => { sent.push(x as never); }, enabled: () => true, pathname: () => `/claim/teacher-link/${token}`, release: 'x' });
    r.report('error', new Error('boom'));
    expect(sent[0].p_route).toBe('/claim/teacher-link/<token>');
    expect(JSON.stringify(sent)).not.toContain(token);
  });
});
