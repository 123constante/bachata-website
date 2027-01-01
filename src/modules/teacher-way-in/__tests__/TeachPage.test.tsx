// @vitest-environment jsdom
/** /teach on the answers the live functions give: search, claim, report, refusals, reload and Back. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider, createBrowserRouter } from 'react-router-dom';

type Answer = { data: unknown; error: null | { message: string; kind?: string } };
const h = vi.hoisted(() => ({
  user: null as null | { id: string; email: string },
  rpc: vi.fn(),
  otp: vi.fn(),
  verify: vi.fn(),
  answers: {} as Record<string, unknown>,
  profile: vi.fn(),
  order: [] as string[],
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: h.user, authStatus: 'ready' }) }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: h.rpc }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: { signInWithOtp: h.otp, verifyOtp: h.verify }, rpc: vi.fn(() => Promise.resolve({ data: null, error: null })) } }));
vi.mock('@/lib/termsConsent', async (orig) => ({ ...(await orig<object>()), acceptTerms: vi.fn(async () => true) }));
vi.mock('@/lib/finishSignIn', () => ({ finishInPageSignIn: vi.fn(async () => { h.order.push('auto-claim'); }) }));
vi.mock('@/lib/analytics', () => ({ trackAnalyticsEvent: vi.fn() }));
vi.mock('@/lib/teacherProfileData', () => ({ TEACHER_NOT_FOUND: 'Teacher not found', fetchTeacherProfile: h.profile }));

import TeachPage from '../TeachPage';
import { TEACH_DRAFT_KEY } from '../draft';

const ID = '11111111-1111-4111-8111-111111111111';
const CARLOS = { id: ID, name: 'Carlos Mendes', city_name: 'London', photo_url: null };
const ok = (data: unknown): Answer => ({ data, error: null });
const OFFLINE: Answer = { data: null, error: { message: 'Failed to fetch', kind: 'network' } };
const calls = (fn: string) => h.rpc.mock.calls.filter(([name]) => name === fn);
const draft = () => JSON.parse(sessionStorage.getItem(TEACH_DRAFT_KEY) ?? 'null');
const writes = vi.spyOn(Storage.prototype, 'setItem');
const draftWrites = () => writes.mock.calls.filter(([k]) => k === TEACH_DRAFT_KEY).length;

const mount = () => {
  const router = createBrowserRouter([
    { path: '/', element: <p>home page</p> },
    { path: '/teach', element: <TeachPage /> },
    { path: '*', element: <p>next page</p> },
  ]);
  return render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retryDelay: 1 } } })}><RouterProvider router={router} /></QueryClientProvider>);
};
const open = (path: string) => { window.history.pushState(null, '', path); return mount(); };
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const tap = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const heading = (name: string) => screen.findByRole('heading', { name });
const enabled = (name: string) => waitFor(() => expect((screen.getByRole('button', { name }) as HTMLButtonElement).disabled).toBe(false));
/** The name, then the button: typing alone searches nothing. */
const find = (name: string) => { type('Your name', name); tap('Find my page'); };
const YOU = `/teach?step=you&id=${ID}`;

const toCode = async () => {
  await heading('Is this you?');
  await enabled('Yes, this is me');
  tap('Yes, this is me');
  await heading('What is your email?');
  type('Your email', 'carlos@example.com');
  tap('Email me a code');
  await heading('Enter your code');
};
const enterCode = async () => {
  type('Code from your email', '12345678');
  await act(async () => { tap('Check my code'); });
};

beforeEach(() => {
  sessionStorage.clear(); localStorage.clear(); window.scrollTo = vi.fn() as never;
  h.user = null; h.order = [];
  h.answers = {
    search_unclaimed_teachers_v1: ok([CARLOS]),
    teacher_page_state_v1: ok('free'),
    claim_listed_profile_v1: ok({ ok: true, status: 'claimed', claim_id: 'c1', profile_id: ID }),
    report_teacher_page_taken_v2: ok({ ok: true, status: 'reported' }),
  };
  h.rpc.mockReset().mockImplementation(async (fn: string) => { h.order.push(fn); return h.answers[fn]; });
  h.otp.mockReset().mockResolvedValue({ error: null });
  h.verify.mockReset().mockImplementation(async () => { h.order.push('verified'); h.user = { id: 'u1', email: 'carlos@example.com' }; return { data: { user: h.user }, error: null }; });
  h.profile.mockReset().mockResolvedValue({ id: ID, display_name: null, first_name: 'Carlos', surname: 'Mendes', photo_url: null, city: { name: 'London' } });
  writes.mockClear();
});
afterEach(cleanup);

describe('search', () => {
  it('sends nothing under 2 characters and says nothing untrue', async () => {
    open('/teach');
    type('Your name', ' C ');
    await act(() => new Promise((r) => setTimeout(r, 450)));
    expect(calls('search_unclaimed_teachers_v1')).toHaveLength(0);
    expect(screen.queryByText('No page with that name yet.')).toBeNull();
  });
  it('typing searches nothing; "Find my page" sends one search, also on two taps', async () => {
    open('/teach');
    type('Your name', 'Ca'); type('Your name', 'Car');
    await act(() => new Promise((r) => setTimeout(r, 450)));
    expect(calls('search_unclaimed_teachers_v1')).toHaveLength(0);
    act(() => { tap('Find my page'); tap('Find my page'); });
    await heading('Is one of these you?');
    expect(screen.getByText('Carlos Mendes')).toBeTruthy();
    expect(calls('search_unclaimed_teachers_v1')).toEqual([['search_unclaimed_teachers_v1', { p_query: 'Car' }]]);
  });
  it('no signal: the text stays and Try again searches again', async () => {
    h.answers.search_unclaimed_teachers_v1 = OFFLINE;
    open('/teach');
    find('Car');
    await screen.findByText('No signal. Your text is kept.');
    expect((screen.getByLabelText('Your name') as HTMLInputElement).value).toBe('Car');
    h.answers.search_unclaimed_teachers_v1 = ok([CARLOS]);
    tap('Try again');
    await screen.findByText('Carlos Mendes');
    tap('Back');
    expect(((await screen.findByLabelText('Your name')) as HTMLInputElement).value).toBe('Car');
  });
  it.each<[string, () => void]>([
    ['typed on', () => type('Your name', 'Carl')],
    ['left for "not listed"', () => tap('I\u2019m not listed')],
  ])('a late answer moves nobody: %s', async (_n, move) => {
    let land: (a: Answer) => void = () => undefined;
    h.answers.search_unclaimed_teachers_v1 = new Promise<Answer>((r) => { land = r; }) as never;
    open('/teach');
    find('Car');
    await screen.findByRole('status', { name: 'Searching' });
    act(move);
    const at = window.location.search;
    await act(async () => { land(ok([CARLOS])); await new Promise((r) => setTimeout(r, 30)); });
    expect(window.location.search).toBe(at);
    expect(screen.queryByText('Is one of these you?')).toBeNull();
  });
});

describe('claim', () => {
  it('signed out: claims only after the code, before the sign-in auto-claim, and writes the draft once', async () => {
    open(YOU);
    await toCode();
    expect(calls('claim_listed_profile_v1')).toHaveLength(0);
    await enterCode();
    await screen.findByText('next page');
    expect(window.location.pathname).toBe('/teach/questions');
    expect(calls('claim_listed_profile_v1')).toEqual([['claim_listed_profile_v1', { p_profile_id: ID, p_role: 'teaching' }]]);
    await waitFor(() => expect(h.order.slice(-3)).toEqual(['verified', 'claim_listed_profile_v1', 'auto-claim']));
    expect(draft()).toEqual({ v: 1, role: 'teaching', listed: true, profileId: ID, claimId: 'c1', name: 'Carlos Mendes', city: 'London' });
    expect(draftWrites()).toBe(1);
    expect(sessionStorage.getItem('teach.state')).toBeNull();
  });
  it('signed in: no email step, and two taps are one claim; an already owned page carries on', async () => {
    h.user = { id: 'u1', email: 'a@b.co' };
    h.answers.claim_listed_profile_v1 = ok({ ok: true, status: 'already_mine', claim_id: null, profile_id: ID });
    open(YOU);
    await enabled('Yes, this is me');
    act(() => { tap('Yes, this is me'); tap('Yes, this is me'); });
    await screen.findByText('next page');
    expect(calls('claim_listed_profile_v1')).toHaveLength(1);
    expect(draft()).toMatchObject({ listed: true, claimId: null });
    expect(h.otp).not.toHaveBeenCalled();
  });
  it('the terms line links to both pages', async () => {
    open(YOU);
    await toCode();
    expect(screen.getByRole('link', { name: 'Terms' }).getAttribute('href')).toBe('/terms');
    expect(screen.getByRole('link', { name: 'Privacy policy' }).getAttribute('href')).toBe('/privacy');
  });
  it('a wrong code claims nothing and keeps the typed code', async () => {
    h.verify.mockResolvedValue({ data: null, error: { message: 'Token has expired or is invalid' } });
    open(YOU);
    await toCode();
    await enterCode();
    await screen.findByText('That code is not right. Check the newest email.');
    expect((screen.getByLabelText('Code from your email') as HTMLInputElement).value).toBe('12345678');
    expect(calls('claim_listed_profile_v1')).toHaveLength(0);
  });
  it('no signal after the code: Try again claims without a second code', async () => {
    h.answers.claim_listed_profile_v1 = OFFLINE;
    open(YOU);
    await toCode();
    await enterCode();
    await screen.findByText('No signal. Your text is kept.');
    expect(draft()).toBeNull();
    h.answers.claim_listed_profile_v1 = ok({ ok: true, status: 'claimed', claim_id: 'c1' });
    tap('Try again');
    await screen.findByText('next page');
    expect(h.verify).toHaveBeenCalledTimes(1);
    expect(draftWrites()).toBe(1);
  });
  it.each([
    ['already_hold_page', 'You already have a page. Message us to move it.'],
    ['not_claimable', 'This page cannot be claimed here. Message us and we sort it.'],
    ['role_off', 'Teacher pages are switched off for this profile. Message us and we sort it.'],
    ['undone_before', 'This claim was undone before. Message us and we sort it.'],
    ['rate_limited', 'Too many tries today. Message us and we sort it.'],
    ['something_new', 'That did not work. Message us and we sort it.'],
  ])('refused with %s: its line and Message us, on both ways in', async (code, line) => {
    h.answers.claim_listed_profile_v1 = ok({ ok: false, code });
    const first = open(YOU);
    await toCode();
    await enterCode();
    await screen.findByText(line);
    expect(screen.getByRole('link', { name: /Message us/ }).getAttribute('href')).toContain('https://wa.me/');
    first.unmount();
    open(YOU); // signed in now
    await enabled('Yes, this is me');
    tap('Yes, this is me');
    await screen.findByText(line);
    expect(screen.getByRole('link', { name: /Message us/ })).toBeTruthy();
    expect(draft()).toBeNull();
  });
  it('signed in without a proven email: the code step, then the claim', async () => {
    h.user = { id: 'u1', email: 'carlos@example.com' };
    h.answers.claim_listed_profile_v1 = ok({ ok: false, code: 'email_unproven' });
    open(YOU);
    await enabled('Yes, this is me');
    tap('Yes, this is me');
    await screen.findByText('First we need to check your email with a code.');
    h.answers.claim_listed_profile_v1 = ok({ ok: true, status: 'claimed', claim_id: 'c1' });
    tap('Email me a code');
    await heading('Enter your code');
    await enterCode();
    await screen.findByText('next page');
  });
});

describe('a taken page', () => {
  it('never claims: words, code, one report, message sent', async () => {
    h.answers.teacher_page_state_v1 = ok('taken');
    open(YOU);
    await heading('Someone has this page');
    tap('This is me, someone else has it');
    await heading('Tell us it is you');
    type('A few words (Instagram name helps)', '@carlos');
    tap('Next');
    await heading('What is your email?');
    expect(calls('report_teacher_page_taken_v2')).toHaveLength(0);
    type('Your email', 'carlos@example.com');
    tap('Email me a code');
    await heading('Enter your code');
    await enterCode();
    await heading('Message sent');
    expect(calls('report_teacher_page_taken_v2')).toEqual([['report_teacher_page_taken_v2', { p_profile_id: ID, p_words: '@carlos' }]]);
    expect(calls('claim_listed_profile_v1')).toHaveLength(0);
    expect(draft()).toBeNull();
    tap('Back to the calendar');
    await screen.findByText('home page');
  });
  it('taken while the code was typed: the taken screen', async () => {
    h.answers.claim_listed_profile_v1 = ok({ ok: false, code: 'taken' });
    open(YOU);
    await toCode();
    await enterCode();
    await heading('Someone has this page');
  });
  it('a page nobody can claim never asks a signed-out person for an email', async () => {
    h.answers.teacher_page_state_v1 = ok('unavailable');
    open(YOU);
    await enabled('Yes, this is me');
    tap('Yes, this is me');
    await screen.findByText('This page cannot be claimed here. Message us and we sort it.');
    expect(screen.queryByLabelText('Your email')).toBeNull();
  });
});

describe('not listed', () => {
  it('signed out: after the code, listed false with the typed name, no claim', async () => {
    h.answers.search_unclaimed_teachers_v1 = ok([]);
    open('/teach');
    find('Zed Zee');
    await screen.findByText('No page with that name yet.');
    tap('I\u2019m not listed');
    await heading('What is your email?');
    type('Your email', 'z@example.com');
    tap('Email me a code');
    await heading('Enter your code');
    expect(draft()).toBeNull();
    await enterCode();
    await screen.findByText('next page');
    expect(draft()).toEqual({ v: 1, role: 'teaching', listed: false, profileId: null, claimId: null, name: 'Zed Zee', city: '' });
    expect(draftWrites()).toBe(1);
    expect(calls('claim_listed_profile_v1')).toHaveLength(0);
  });
});

describe('Back and reload', () => {
  it('goes one step back each time, keeps every answer, and a reload stays on its step', async () => {
    window.history.pushState(null, '', '/');
    const first = open('/teach');
    find('Car');
    fireEvent.click(await screen.findByText('Carlos Mendes'));
    await toCode();
    first.unmount();
    mount();
    await heading('Enter your code');
    act(() => window.history.back());
    await heading('What is your email?');
    expect((screen.getByLabelText('Your email') as HTMLInputElement).value).toBe('carlos@example.com');
    tap('Back');
    await heading('Is this you?');
    tap('Back');
    await heading('Is one of these you?');
    tap('Back');
    expect(((await screen.findByLabelText('Your name')) as HTMLInputElement).value).toBe('Car');
    tap('Back to the calendar');
    await screen.findByText('home page');
  });
  it('a teacher with no city: the name, and no half sentence about a city', async () => {
    h.profile.mockResolvedValue({ id: ID, first_name: 'Ana', surname: null, photo_url: null, city: null });
    open(YOU);
    await heading('Ana');
    expect(screen.getByTestId('teacher-join-screen').textContent).not.toMatch(/Teacher in|null|undefined/);
  });
  it('a person who cannot be read goes back to a search that works', async () => {
    h.profile.mockRejectedValue(new Error('Teacher not found'));
    open(YOU);
    await heading('Find yourself');
    find('Car');
    await screen.findByText('Carlos Mendes');
  });
  it('a failed read of the person offers Try again', async () => {
    h.profile.mockRejectedValue(new Error('Failed to fetch'));
    open(YOU);
    await screen.findByText('No signal. Your text is kept.');
    h.profile.mockResolvedValue({ id: ID, first_name: 'Ana', surname: null, photo_url: null, city: null });
    tap('Try again');
    await heading('Is this you?');
  });
});

describe('with the questions (/teach/questions)', () => {
  const ANSWERS = { steps: ['years'], at: 0, name: null, years: '4', styles: null, priv: null, dyear: null, partner: null, dup: ID, notMe: false, done: null };
  const waiting = (over = {}) => sessionStorage.setItem(TEACH_DRAFT_KEY, JSON.stringify({ v: 1, role: 'teaching', listed: false, profileId: null, claimId: null, name: 'Carlos Mendes', city: '', q: { ...ANSWERS, ...over } }));
  beforeEach(() => { h.user = { id: 'u1', email: 'a@b.co' }; });
  it('the words stay after any refusal, and Try again sends them', async () => {
    h.answers.teacher_page_state_v1 = ok('taken');
    h.answers.report_teacher_page_taken_v2 = { data: null, error: { message: 'function not found', kind: 'server' } };
    open(`/teach?step=told&id=${ID}`);
    await heading('Tell us it is you');
    type('A few words (Instagram name helps)', '@carlos');
    tap('Next');
    await screen.findByRole('button', { name: 'Try again' });
    expect((screen.getByLabelText('A few words (Instagram name helps)') as HTMLInputElement).value).toBe('@carlos');
    h.answers.report_teacher_page_taken_v2 = ok({ ok: true, status: 'reported' });
    tap('Try again');
    await heading('Message sent');
  });
  it('sent here as a possible twin: "No, not me" goes back to finish, and claims nothing', async () => {
    waiting();
    open(YOU);
    await enabled('Yes, this is me');
    tap('No, not me');
    await screen.findByText('next page');
    expect(draft().q).toMatchObject({ dup: null, notMe: true, years: '4' });
    expect(calls('claim_listed_profile_v1')).toHaveLength(0);
  });
  it('sent here as a possible twin: "Yes" claims it and keeps the teacher answers', async () => {
    waiting();
    open(YOU);
    await enabled('Yes, this is me');
    tap('Yes, this is me');
    await screen.findByText('next page');
    expect(draft()).toMatchObject({ listed: true, profileId: ID, claimId: 'c1', q: { years: '4', steps: null, dup: null } });
  });
  it('another page than the one offered: "No, not me" is only No', async () => {
    waiting({ dup: 'someone-else' });
    open(YOU);
    await enabled('Yes, this is me');
    tap('No, not me');
    await heading('Find yourself');
    expect(draft().q.notMe).toBe(false);
  });
});
