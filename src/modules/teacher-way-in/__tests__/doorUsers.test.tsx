// @vitest-environment jsdom
/** The other doors: claim links (J6), "Do you teach?" (J5) and "Add your styles" on /teachers. Each asks journeyDoor, null = today. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

const h = vi.hoisted(() => ({ on: true, any: true, open: vi.fn(), due: vi.fn(), start: vi.fn(), redeem: vi.fn(), redeemOld: vi.fn() }));
vi.mock('../journeyDoor', () => ({ journeyOn: () => h.on, openJourney: h.open, journeyDue: h.due, startJourney: h.start, clearPending: vi.fn(), markPending: vi.fn() }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1', email: 'a@b.co' }, authStatus: 'ready' }) }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
vi.mock('@/lib/seo/useSeo', () => ({ useSeo: () => undefined }));
vi.mock('@/hooks/useNoindexMeta', () => ({ useNoindexMeta: () => undefined }));
vi.mock('@/modules/teacher-claim/claimAnyoneFlag', () => ({ get CLAIM_ANYONE_ENABLED() { return h.any; } }));
vi.mock('@/modules/teacher-claim/claimAnyoneApi', async (real) => ({
  ...(await real<object>()), redeemClaimLink: h.redeem,
  peekClaimLink: async () => ({ status: 'open', displayName: 'Ana', djName: null, city: null, roles: ['teaching'], photoUrl: null }),
}));
vi.mock('@/modules/teacher-claim/teacherAdminClaimApi', async (real) => ({
  ...(await real<object>()), redeemTeacherAdminClaim: h.redeemOld, peekTeacherAdminClaim: async () => ({ status: 'open', displayName: 'Ana' }),
}));

import ClaimPage from '@/modules/teacher-claim/TeacherLinkClaimPage';
import { NotAddedCard } from '@/modules/areas/shared/RoleAreaPage';
import TeachQuestionsPage from '../TeachQuestionsPage';

const Spot = () => <p data-testid="at">{useLocation().pathname}</p>;
const at = (want: string) => waitFor(() => expect(screen.getByTestId('at').textContent).toBe(want));
const mount = (path: string, route: string, el: JSX.Element) => render(
  <QueryClientProvider client={new QueryClient()}>
    <MemoryRouter initialEntries={[path]}><Routes><Route path={route} element={el} /><Route path="*" element={<Spot />} /></Routes></MemoryRouter>
  </QueryClientProvider>,
);

beforeEach(() => {
  sessionStorage.clear(); localStorage.clear();
  h.on = true; h.any = true;
  h.open.mockReset().mockResolvedValue('/teach/questions');
  h.start.mockReset().mockReturnValue('/teach/questions');
  h.due.mockReset().mockResolvedValue(null);
  h.redeem.mockReset().mockResolvedValue({ status: 'redeemed', ok: true, roles: ['teaching'] });
  h.redeemOld.mockReset().mockResolvedValue({ status: 'redeemed', ok: true, profileId: 'p1' });
});
afterEach(cleanup);

describe('claim links: claim, then the journey, then the teacher area', () => {
  const claim = async (any: boolean) => {
    h.any = any;
    mount(`/claim/teacher-link/${'a'.repeat(64)}`, '/claim/teacher-link/:token', <ClaimPage />);
    fireEvent.click(await screen.findByRole('button', { name: /this is me/i }));
  };
  it.each([['any-person link', true], ['teacher link', false]])('%s: the questions, with the area next', async (_n, any) => {
    await claim(any);
    await at('/teach/questions');
    expect(h.open).toHaveBeenCalledWith(expect.objectContaining({ uid: 'u1', way: 'link' }));
    const { back, next } = h.open.mock.calls[0][0];
    expect(back).toBe(next);
    expect(next).toMatch(/^\/account\//);
  });
  it.each([['any-person link', true], ['teacher link', false]])('%s, nothing to ask: the area as today', async (_n, any) => {
    h.open.mockResolvedValue(null);
    await claim(any);
    await waitFor(() => expect(screen.getByTestId('at').textContent).toMatch(/^\/account\//));
  });
  it('a DJ link never asks teacher questions', async () => {
    h.redeem.mockResolvedValue({ status: 'redeemed', ok: true, roles: ['djing'] });
    await claim(true);
    await waitFor(() => expect(screen.getByTestId('at').textContent).toMatch(/^\/account\//));
    expect(h.open).not.toHaveBeenCalled();
  });
});

describe('"Add your styles" for a signed-in person', () => {
  const add = () => mount('/teach/questions?add=1', '/teach/questions', <TeachQuestionsPage />);
  it('nothing to ask, or no answer: /teach', async () => { add(); await at('/teach'); });
  it('switch off: /teach, nothing read', async () => { h.on = false; add(); await at('/teach'); expect(h.due).not.toHaveBeenCalled(); });
  it('something to ask: the draft is started, Back = /teachers', async () => {
    const due = { hasRole: true, missing: ['whatsapp'] };
    h.due.mockResolvedValue(due);
    add();
    await waitFor(() => expect(h.start).toHaveBeenCalledWith({ uid: 'u1', way: 'add', back: '/teachers' }, due));
  });
});

describe('"Do you teach?" on the area page', () => {
  const writers = { fetchIntent: async () => ({ roles: [], declined: [] }), setIntent: async () => undefined, setDeclined: async () => ({}) };
  const answer = async (role: 'teacher' | 'dj', button: string) => {
    mount('/account/x', '/account/x', <NotAddedCard role={role} status={{ kind: 'not-held', words: 'Not added' }} writers={writers as never} />);
    fireEvent.click(await screen.findByRole('button', { name: /add/i }));
    fireEvent.click(await screen.findByTestId(`do-you-${role}-${button}`));
    await waitFor(() => expect(screen.queryByTestId(`do-you-${role}`)).toBeNull());
  };
  it('Yes: the one journey, Back = your areas', async () => {
    await answer('teacher', 'yes');
    await at('/teach/questions');
    expect(h.open).toHaveBeenCalledWith({ uid: 'u1', way: 'add', back: '/account/areas' });
  });
  it('Skip, or a DJ: never', async () => {
    await answer('teacher', 'skip'); cleanup();
    await answer('dj', 'yes');
    expect(h.open).not.toHaveBeenCalled();
  });
});
