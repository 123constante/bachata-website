// @vitest-environment jsdom
/** /claim/person/:token: every way the link can answer, and the way on. The database calls are mocked by name, in production shapes. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

const h = vi.hoisted(() => ({
  auth: { user: null as null | { id: string; email: string }, authStatus: 'ready' }, signOut: vi.fn(), rpc: vi.fn(), answers: {} as Record<string, unknown>,
  roles: vi.fn(), home: vi.fn(), journey: vi.fn(),
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ ...h.auth, signOut: h.signOut }) }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: h.rpc }));
vi.mock('@/modules/areas/home/rolesApi', () => ({ fetchMyRoles: h.roles }));
vi.mock('@/modules/organiser/shared/selfServeApi', () => ({ fetchOrganiserHome: h.home }));
vi.mock('@/modules/teacher-way-in/journeyDoor', async (o) => ({ ...(await o<object>()), openJourney: h.journey }));
vi.mock('@/modules/organiser/shared/components/EmailCodeProof', () => ({ EmailCodeProof: ({ onProven, returnTo }: { onProven: () => void; returnTo: string }) => <button onClick={onProven}>{`prove ${returnTo}`}</button> }));
vi.mock('@/lib/featureFlags', async (o) => { const m = await o<typeof import('@/lib/featureFlags')>(); return { ...m, flags: { ...m.flags, signinDoors: false, organiserP3: true, organiserSelfServe: true } }; });
import PersonLinkPage from '../PersonLinkPage';

const ok = (data: unknown) => ({ data, error: null });
const no = { data: null, error: { message: 'Failed to fetch', kind: 'network' } };
const T = { kind: 'teacher', name: 'Sam Rivera', city: 'London', photo_url: null };
const O = { kind: 'organiser', name: 'Friday Social', city: 'Leeds', photo_url: 'https://x.test/a.png' };
const O2 = { ...O, name: 'Sunday Social' };
const open = (gets: object[], page_only = false) => ok({ status: 'open', name: (gets[0] as typeof T).name, city: 'London', page_only, gets });
const red = (status: string, got: object[] = [], missed: object[] = []) => ok({ status, got, missed });
const TODO = { ...T, missing: ['styles', 'levels', 'years'] };
const Else = () => { const l = useLocation(); return <p data-testid="else">{l.pathname + l.search}</p>; };
const show = (search = '') => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retryDelay: 1 } } })}>
    <MemoryRouter initialEntries={[`/claim/person/tok${search}`]}><Routes><Route path="/claim/person/:token" element={<PersonLinkPage />} /><Route path="*" element={<Else />} /></Routes></MemoryRouter>
  </QueryClientProvider>,
);
const heading = (name: string | RegExp) => screen.findByRole('heading', { name });
const tap = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const redeems = () => h.rpc.mock.calls.filter(([n]) => n === 'redeem_person_link_v1').length;
const landed = async () => (await screen.findByTestId('else')).textContent;
const SAM = { id: 'sam', email: 'sam@example.invalid' };

beforeEach(() => {
  sessionStorage.clear();
  h.auth = { user: SAM, authStatus: 'ready' };
  h.signOut.mockReset().mockImplementation(async () => { h.auth = { ...h.auth, user: null }; return 'done'; });
  h.answers = { peek_person_link_v1: open([T, O]), redeem_person_link_v1: red('redeemed', [TODO, { ...O, missing: [] }]) };
  h.rpc.mockReset().mockImplementation(async (fn: string) => h.answers[fn]);
  h.roles.mockReset().mockResolvedValue([{ role: 'teacher', active: true, complete: false }, { role: 'organiser', active: true, complete: true }]);
  h.home.mockReset().mockResolvedValue({ today: '', organisers: [{ id: 'o1', name: 'Friday Social' }, { id: 'o2', name: 'Sunday Social' }] });
  h.journey.mockReset().mockResolvedValue('/teach/questions');
});
afterEach(cleanup);

describe('before the claim', () => {
  it('signed out: names only, no address; the tap asks for the email and the claim then runs by itself, once', async () => {
    h.auth.user = null;
    const first = show(); await heading('Is this you?');
    expect(screen.getByTestId('claim-name').textContent).toBe('Sam Rivera');
    expect(screen.getByText('Next: your email, then a code. This link works once.')).toBeTruthy();
    expect(screen.queryByText(/Not you\?/)).toBeNull();
    expect(first.container.textContent).not.toContain('@');
    tap('This is me'); await heading('Are you new here?');
    expect(screen.getByRole('link', { name: 'Create account' }).getAttribute('href')).toBe('/auth?mode=signup&returnTo=%2Fclaim%2Fperson%2Ftok');
    expect(redeems()).toBe(0);
    first.unmount();
    h.auth.user = SAM; show();
    await heading(/They.re yours now/);
    expect(redeems()).toBe(1);
  });
  it('organiser page only', async () => {
    h.answers.peek_person_link_v1 = open([O], true); show();
    await heading('Is this your page?');
    expect(screen.getByRole('button', { name: 'This is mine' })).toBeTruthy();
    expect(screen.getByText(/This link gives you this page:/)).toBeTruthy();
  });
  it('signed in: says as whom; another account can take over, and nothing is claimed', async () => {
    const v = show(); await heading('Is this you?');
    expect(screen.getByText('sam@example.invalid')).toBeTruthy();
    await act(async () => { tap(/Not you\?/); });
    expect(h.signOut).toHaveBeenCalledTimes(1);
    v.unmount(); show();
    await screen.findByText(/Next: your email/);
    expect(redeems()).toBe(0);
  });
  it('sign out fails: says so, still here', async () => {
    h.signOut.mockResolvedValue('failed'); show(); await heading('Is this you?');
    tap(/Not you\?/);
    expect((await screen.findByRole('alert')).textContent).toBe('Something went wrong. Try again.');
  });
  it('no signal on opening: Try again', async () => {
    h.answers.peek_person_link_v1 = no; show(); await heading('Something went wrong');
    h.answers.peek_person_link_v1 = open([T]); tap('Try again');
    await heading('Is this you?');
  });
  it('no signal on the claim: the same screen with the error, and the next tap works', async () => {
    h.answers.redeem_person_link_v1 = no; show(); await heading('Is this you?');
    tap('This is me');
    expect((await screen.findByRole('alert')).textContent).toBe('Something went wrong. Try again.');
    h.answers.redeem_person_link_v1 = red('redeemed', [TODO]); tap('This is me');
    await heading(/It.s yours now/);
  });
  it('two taps claim once', async () => {
    show(); await heading('Is this you?');
    const b = screen.getByRole('button', { name: 'This is me' });
    act(() => { fireEvent.click(b); fireEvent.click(b); });
    await heading(/They.re yours now/);
    expect(redeems()).toBe(1);
  });
  it('an answer that lands after the person left moves nobody', async () => {
    let done!: (v: unknown) => void;
    show(); await heading('Is this you?');
    tap('This is me'); await heading(/yours now/);
    h.journey.mockReturnValue(new Promise((r) => { done = r; }));
    tap('Finish my profile');
    cleanup(); render(<MemoryRouter><Else /></MemoryRouter>);
    await act(async () => done('/teach/questions'));
    expect(screen.getByTestId('else').textContent).toBe('/');
  });
});

describe('a link that does not work', () => {
  it('used, signed in, but their own page was linked at sign-in: theirs, not a dead link', async () => {
    h.answers.peek_person_link_v1 = ok({ status: 'used', gets: [] });
    h.answers.redeem_person_link_v1 = red('already_mine', [TODO]);
    show(); await heading(/It.s yours now/);
  });
  it('used by someone else, signed in: one message', async () => {
    h.answers.peek_person_link_v1 = ok({ status: 'used', gets: [] });
    h.answers.redeem_person_link_v1 = red('used'); show();
    await heading(/This link doesn.t work any more/);
  });
  it.each(['revoked', 'expired', 'invalid'])('%s, signed in: one message and the help link', async (status) => {
    h.answers.peek_person_link_v1 = ok({ status, name: null, city: null, page_only: false, gets: [] }); show();
    await heading(/This link doesn.t work any more/);
    expect(screen.getByText('Ask Ricky for a new one.')).toBeTruthy();
    expect(document.querySelector('a[href*="wa.me"], a[href*="whatsapp"]')).toBeTruthy();
    expect(redeems()).toBe(0);
  });
  it('used, signed out: it may be theirs, so sign in and come back', async () => {
    h.auth.user = null; h.answers.peek_person_link_v1 = ok({ status: 'used', gets: [] }); show();
    await heading('This link was already used');
    expect(screen.getByRole('link', { name: 'Sign in' }).getAttribute('href')).toBe('/auth?mode=signin&returnTo=%2Fclaim%2Fperson%2Ftok');
  });
  it.each([
    ['used', [], /This link doesn.t work any more/],
    ['used', [{ kind: 'teacher', name: 'S', reason: 'taken' }], /This link doesn.t work any more/],
    ['used', [{ kind: 'teacher', name: 'S', reason: 'has_teacher_page' }], 'Your account already has a profile.'],
    ['rate_limited', [], 'Too many tries.'],
  ])('the claim answers %s %o', async (status, missed, title) => {
    h.answers.redeem_person_link_v1 = red(status, [], missed); show(); await heading('Is this you?');
    tap('This is me'); await heading(title);
  });
  it('email not proven: the code first, then the claim runs', async () => {
    h.answers.redeem_person_link_v1 = red('email_unproven'); show(); await heading('Is this you?');
    tap('This is me'); await screen.findByText('prove /claim/person/tok');
    h.answers.redeem_person_link_v1 = red('redeemed', [TODO]);
    tap(/prove/); await heading(/It.s yours now/);
  });
});

describe('after the claim', () => {
  const claim = async (got: object[], status = 'redeemed', missed: object[] = []) => {
    h.answers.redeem_person_link_v1 = red(status, got, missed);
    show(); await heading('Is this you?'); tap('This is me');
  };
  it('what is empty is named, and Finish goes to the teacher questions with the way on to the organiser pages', async () => {
    await claim([TODO, { ...O, missing: ['logo'] }]); await heading(/They.re yours now/);
    expect(screen.getAllByTestId('claim-empty').map((e) => e.textContent)).toEqual(['Styles, levels and years teaching not filled in yet.', 'Logo not filled in yet.']);
    tap('Finish my profile');
    expect(await landed()).toBe('/teach/questions');
    expect(h.journey).toHaveBeenCalledWith({ uid: 'sam', way: 'link', back: '/claim/person/tok', next: '/claim/person/tok?next=pages' });
  });
  it.each([
    ['only the second organiser page misses something', [{ ...O, missing: [] }, { ...O2, missing: ['kind'] }], 'Finish my profile', '/account/p3/start?o=o2&at=review'],
    ['nothing missing, teacher', [{ ...T, missing: [] }, { ...O, missing: [] }], 'Continue', '/account/t'],
  ])('%s', async (_n, got, button, want) => {
    await claim(got); await heading(/They.re yours now/);
    tap(button); expect(await landed()).toBe(want);
    expect(h.journey).not.toHaveBeenCalled();
  });
  it('the teacher questions have nothing to ask: straight on', async () => {
    h.journey.mockResolvedValue(null);
    await claim([TODO, { ...O, missing: ['logo'] }]); await heading(/yours now/);
    tap('Finish my profile'); expect(await landed()).toBe('/account/p3/start?o=o1&at=review');
  });
  it.each([
    ['DJ', [{ role: 'dj', active: true, complete: false }, { role: 'dancer', active: true, complete: true }], 'DJ page', '/account/dj'],
    ['dancer', [{ role: 'dancer', active: true, complete: true }, { role: 'teacher', active: false, complete: false }], 'Dancer page', '/account/dancer'],
  ])('a %s is not called a teacher and gets no teacher questions', async (_n, roles, word, area) => {
    h.roles.mockResolvedValue(roles);
    await claim([TODO]); await heading(/It.s yours now/);
    expect(screen.getByText(word)).toBeTruthy();
    expect(screen.queryByTestId('claim-empty')).toBeNull();
    tap('Continue'); expect(await landed()).toBe(area);
  });
  it('partly: says what was not handed over, then the rest is theirs', async () => {
    await claim([TODO], 'partly', [{ kind: 'organiser', name: 'Friday Social', reason: 'taken' }]);
    await heading('You got your teacher page');
    expect(screen.getByText(/Friday Social was taken by someone else\. Ricky has been told\./)).toBeTruthy();
    tap('Continue'); await heading(/It.s yours now/);
  });
  it('partly with a teacher page of their own, and two taken', async () => {
    await claim([{ ...O, missing: [] }], 'partly', [{ kind: 'teacher', name: 'S', reason: 'has_teacher_page' }, { kind: 'organiser', name: 'A', reason: 'taken' }, { kind: 'organiser', name: 'B', reason: 'taken' }]);
    await heading('You got your organiser page');
    expect(screen.getByText(/already has a teacher page, so the one in this link was not added\. A and B were taken by someone else\./)).toBeTruthy();
  });
  it('reload or Back: theirs, with their pages and what is missing; no error', async () => {
    h.answers.peek_person_link_v1 = ok({ status: 'mine', name: 'Sam Rivera', gets: [T] });
    h.answers.redeem_person_link_v1 = red('already_mine', [TODO]);
    show(); await heading(/It.s yours now/);
    expect(screen.getByTestId('claim-empty')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });
  it('back from the teacher questions: on to the organiser page; no signal there has Try again', async () => {
    h.answers.peek_person_link_v1 = ok({ status: 'mine', gets: [T, O] });
    h.answers.redeem_person_link_v1 = red('already_mine', [{ ...T, missing: [] }, { ...O, missing: ['logo'] }]);
    h.home.mockRejectedValueOnce(new Error('offline'));
    show('?next=pages'); await heading('Something went wrong');
    tap('Try again'); expect(await landed()).toBe('/account/p3/start?o=o1&at=review');
    await waitFor(() => expect(h.home).toHaveBeenCalledTimes(2));
  });
});
