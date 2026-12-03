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
vi.mock('@/components/auth/AuthGuard', () => ({ AuthGuard: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock('@/hooks/useIsAdmin', () => ({ useIsAdmin: () => ({ isAdmin: true, isPending: false, isError: false, refetch: vi.fn() }) }));
vi.mock('@/hooks/useNoindexMeta', () => ({ useNoindexMeta: () => {} }));
const auth = vi.hoisted(() => ({ user: null as null | { id: string; email: string } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: auth.user, authStatus: 'ready' }) }));
vi.mock('@/modules/organiser/shared/components/EmailCodeProof', () => ({ EmailCodeProof: () => <div>code-proof</div> }));

import AdminPage from '../AdminTeachersUnclaimedPage';
import ClaimPage from '../TeacherLinkClaimPage';
import { isPairName } from '../teacherAdminClaimApi';

const row = (id: string, name: string, link = 'none') => ({ profileId: id, displayName: name, cityName: 'London', hasPhoto: true, upcomingClasses: 2, linkStatus: link });
const wrap = (ui: React.ReactNode, path = '/') => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[path]}><Routes><Route path="/claim/teacher-link/:token" element={ui} /><Route path="*" element={ui} /></Routes></MemoryRouter>
  </QueryClientProvider>
);

afterEach(cleanup);
beforeEach(() => { vi.clearAllMocks(); auth.user = null; });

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
    expect(screen.getByRole('link', { name: /Sign in/ }).getAttribute('href')).toContain('returnTo=%2Fclaim%2Fteacher-link%2Fabc');
  });
  it('signed in: This is me redeems', async () => {
    auth.user = { id: 'u', email: 'a@b.co' };
    api.peek.mockResolvedValue({ status: 'open', displayName: 'Ana' });
    api.redeem.mockResolvedValue('redeemed');
    render(at());
    fireEvent.click(await screen.findByRole('button', { name: 'This is me' }));
    await waitFor(() => expect(api.redeem).toHaveBeenCalledWith('abc'));
  });
  it.each(['used', 'expired', 'revoked', 'invalid'])('peek %s shows the dead-link copy', async (status) => {
    api.peek.mockResolvedValue({ status, displayName: null });
    render(at());
    expect((await screen.findByTestId('claim-dead')).textContent).toContain('Ask the person who sent it for a new one.');
  });
  it('taken and email_unproven', async () => {
    auth.user = { id: 'u', email: 'a@b.co' };
    api.peek.mockResolvedValue({ status: 'open', displayName: 'Ana' });
    api.redeem.mockResolvedValueOnce('email_unproven');
    render(at());
    fireEvent.click(await screen.findByRole('button', { name: 'This is me' }));
    expect(await screen.findByTestId('claim-unproven')).toBeTruthy();
  });
  it('taken shows owner copy', async () => {
    auth.user = { id: 'u', email: 'a@b.co' };
    api.peek.mockResolvedValue({ status: 'open', displayName: 'Ana' });
    api.redeem.mockResolvedValue('taken');
    render(at());
    fireEvent.click(await screen.findByRole('button', { name: 'This is me' }));
    expect(await screen.findByText('This profile already has an owner.')).toBeTruthy();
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
