// @vitest-environment jsdom
/** /teach/questions on the answers the live functions give: order, saves, refusals, reload, Back, the finished page. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider, createBrowserRouter } from 'react-router-dom';

const h = vi.hoisted(() => ({
  user: null as null | { id: string; email: string },
  loose: vi.fn(),
  rpc: vi.fn(),
  answers: {} as Record<string, unknown>,
  details: {} as Record<string, unknown>,
  teacher: vi.fn(),
  order: [] as string[],
  auth: 'ready',
  retry: vi.fn(),
  onSignOut: null as null | (() => void),
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: h.user, authStatus: h.auth, retryAuth: h.retry, signOut: vi.fn() }) }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: h.loose }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: h.rpc } }));
vi.mock('@/lib/teacherProfileData', () => ({ TEACHER_NOT_FOUND: 'Teacher not found', fetchTeacherProfile: h.teacher }));
vi.mock('@/modules/dancer-app/screens/photo/useFaceSend', () => ({
  useFaceSend: (_p: unknown, onSaved: (here: boolean) => void) => ({
    send: async () => { h.order.push('photo'); await fake.saveMyDancerProfile({ avatar_url: 'https://x/me.jpg' }); put?.(fake.current()!); onSaved(true); },
    stage: 'idle', setStage: () => undefined, working: false, signInAgain: async () => { sessionStorage.removeItem('teach.draft'); h.onSignOut?.(); }, signOutFailed: false, section: {},
  }),
}));
vi.mock('@/components/profile/FaceUploader', async (orig) => ({ ...(await orig<object>()), FaceUploader: ({ send, onSignIn, frame }: { send: (b: Blob) => Promise<void>; onSignIn: () => void; frame: (c: unknown, a: unknown) => JSX.Element }) => frame(<button type="button" onClick={onSignIn}>Sign in again</button>, <button type="button" onClick={() => void send(new Blob())}>Send photo</button>) }));

import TeachQuestionsPage from '../TeachQuestionsPage';
import { TEACH_DRAFT_KEY, writeTeachDraft } from '../draft';
import { clearPersonScopedStorage, notePerson } from '@/lib/personScopedStorage';
import { createFakeBackend, type FakeDancerBackend } from '@/modules/dancer-app/api/fakeBackend';
import { CITY_LONDON, makeProfile } from '@/modules/dancer-app/api/fixtures';
import { setFakeBackend } from '@/modules/dancer-app/api/gateRpc';
import { myDancerEditKey } from '@/modules/dancer-app/api/useMyDancerEdit';
import type { MyDancerEdit } from '@/modules/dancer-app/api/types';

let fake: FakeDancerBackend;
let put: ((p: MyDancerEdit) => void) | null = null;
const PID = 'b1000000-0000-4000-8000-000000000001';
const ok = (data: unknown) => ({ data, error: null });
const OFFLINE = { data: null, error: { message: 'Failed to fetch', kind: 'network' } };
const LISTED = { display_name: 'Carlos Mendes', first_name: null, surname: null, based_city_id: CITY_LONDON.id, avatar_url: 'https://x/c.jpg', dance_role: null, dance_started_year: null, looking_for_partner: false, buyer_roles: [] };
const DONE = { ...LISTED, first_name: 'Carlos', surname: 'Mendes', display_name: null, dance_role: 'Leader' as const, dance_started_year: 2015 };
const NEW = { ...LISTED, display_name: null, avatar_url: null, based_city_id: CITY_LONDON.id };

const person = (over: Partial<MyDancerEdit>) => { fake = createFakeBackend({ profile: makeProfile({ profile_id: PID, ...over }) }); setFakeBackend(fake); };
const draft = (listed: boolean) => writeTeachDraft({ role: 'teaching', listed, profileId: listed ? PID : null, claimId: listed ? 'c1' : null, name: 'Carlos Mendes', city: '' });
const kept = () => JSON.parse(sessionStorage.getItem(TEACH_DRAFT_KEY) ?? 'null');
const calls = (fn: string) => [...h.loose.mock.calls, ...h.rpc.mock.calls].filter(([n]) => n === fn);
const roleSaves = () => h.rpc.mock.calls.filter(([n]) => n === 'save_my_role_v1').map(([, a]) => (a as { p_patch: unknown }).p_patch);
const mount = () => {
  const qc = new QueryClient();
  put = (p) => qc.setQueryData(myDancerEditKey('u1'), p);
  const router = createBrowserRouter([
    { path: '/teach/questions', element: <TeachQuestionsPage /> },
    { path: '/teach', element: <p>teach page</p> },
    { path: '*', element: <p>another page</p> },
  ]);
  return render(<QueryClientProvider client={qc}><RouterProvider router={router} /></QueryClientProvider>);
};
const open = (path = '/teach/questions') => { window.history.pushState(null, '', path); return mount(); };
const tap = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const heading = (name: string) => screen.findByRole('heading', { name });
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const goBack = () => act(async () => { window.history.back(); await new Promise((r) => setTimeout(r, 30)); });
const skipTeacher = async () => {
  await heading('How long have you taught?'); tap('Skip for now');
  await heading('What do you teach?'); tap('Skip for now');
  await heading('Private lessons?'); tap('Skip for now');
};

beforeEach(() => {
  sessionStorage.clear(); localStorage.clear(); window.scrollTo = vi.fn() as never;
  h.onSignOut = null;
  h.auth = 'ready'; h.user = { id: 'u1', email: 'a@b.co' }; h.order = []; h.details = {};
  h.answers = {
    my_role_intent_v1: ok({ roles: ['dancer'], declined: ['teacher'] }),
    set_my_role_intent_v1: ok({ roles: ['dancer', 'teacher'], declined: ['teacher'], changed: true }),
    set_my_role_declined_v1: ok({ roles: ['dancer', 'teacher'], declined: [], changed: true }),
    ensure_my_teaching_role_v2: ok({ ok: true, status: 'created' }),
    search_unclaimed_teachers_v1: ok([{ id: 't9', name: 'Carlos Mendes', city_name: 'London', photo_url: null }]),
  };
  h.loose.mockReset().mockImplementation(async (fn: string) => { h.order.push(fn); return h.answers[fn] ?? ok([]); });
  h.rpc.mockReset().mockImplementation(async (fn: string, a: { p_patch?: object }) => {
    h.order.push(fn);
    if (h.answers[fn]) return h.answers[fn];
    if (fn === 'save_my_role_v1') { h.details = { ...h.details, ...a.p_patch }; return ok({ role: 'teacher', person_id: PID, changed: true, changed_keys: [], details: h.details }); }
    return ok({ role: 'teacher', person_id: PID, details: h.details });
  });
  h.teacher.mockReset().mockResolvedValue({ id: PID });
});
afterEach(() => { cleanup(); setFakeBackend(null); });

describe('the way in', () => {
  it('no draft = /teach; signed out = /teach', async () => {
    person(LISTED); open(); await screen.findByText('teach page'); cleanup();
    draft(true); h.user = null; open(); await screen.findByText('teach page');
  });
  it('the sign-in could not be checked: Try again, nobody is thrown out', async () => {
    person(LISTED); draft(true); h.user = null; h.auth = 'unavailable'; open();
    await heading('One moment');
    tap('Try again');
    expect(h.retry).toHaveBeenCalled();
  });
  it('another account on this phone does not get the answers', async () => {
    person(LISTED); draft(true);
    sessionStorage.setItem(TEACH_DRAFT_KEY, JSON.stringify({ ...kept(), uid: 'someone-else' }));
    open(); await screen.findByText('teach page');
  });
  it('a claim that the account does not edit writes nothing', async () => {
    person({ ...LISTED, profile_id: 'someone-else' }); draft(true); open();
    await heading('One moment');
    expect(fake.writes).toBe(0);
  });
});

describe('a claimed page', () => {
  it('teacher questions first, then the dancer ones; skipping writes nothing and the listed name stays', async () => {
    h.details = { years_teaching: 9, teaching_styles: ['Salsa'] };
    person(LISTED); draft(true); open();
    await skipTeacher();
    await heading('Lead, follow, or both?');
    expect(roleSaves()).toEqual([]);
    expect(fake.writes).toBe(0);
    fireEvent.click(screen.getByTestId('poster-lead-leader')); tap('Continue');
    await heading('How long have you danced?');
    fireEvent.click(screen.getAllByTestId('poster-year')[3]); tap('Continue');
    await heading('Looking for a dance partner?');
    fireEvent.click(screen.getByTestId('poster-partner-no')); tap('Continue');
    await heading('Your page is live');
    expect(fake.current()).toMatchObject({ display_name: 'Carlos Mendes', first_name: null, dance_role: 'Leader', looking_for_partner: false });
    expect(fake.current()?.buyer_roles).toEqual(['dancer', 'teacher']);
    expect(calls('set_my_role_intent_v1')).toEqual([['set_my_role_intent_v1', { p_roles: ['dancer', 'teacher'] }]]);
    expect(calls('set_my_role_declined_v1')).toEqual([['set_my_role_declined_v1', { p_role: 'teacher', p_declined: false }]]);
    expect(calls('ensure_my_teaching_role_v2')).toHaveLength(0);
    // One Back leaves the finished page: no dead presses on the old question entries.
    await goBack(); await screen.findByText('teach page');
  });
  it('saves each teacher answer once: two taps, then the same answer again', async () => {
    person(DONE); draft(true); open();
    await heading('How long have you taught?');
    type('Years teaching', '12');
    act(() => { tap('Continue'); tap('Continue'); });
    await heading('What do you teach?');
    await goBack();
    await heading('How long have you taught?');
    expect((screen.getByLabelText('Years teaching') as HTMLInputElement).value).toBe('12');
    tap('Continue');
    await heading('What do you teach?');
    expect(roleSaves()).toEqual([{ years_teaching: 12 }]);
  });
  it('no signal: the answer stays and Try again saves it', async () => {
    person(DONE); draft(true); open();
    await heading('How long have you taught?');
    h.answers.save_my_role_v1 = OFFLINE;
    type('Years teaching', '12'); tap('Continue');
    await screen.findByText('No signal. Your text is kept.');
    expect((screen.getByLabelText('Years teaching') as HTMLInputElement).value).toBe('12');
    delete h.answers.save_my_role_v1;
    tap('Try again');
    await heading('What do you teach?');
  });
  it('a number we cannot save is said at once and not sent', async () => {
    person(DONE); draft(true); open();
    await heading('How long have you taught?');
    type('Years teaching', '99'); tap('Continue');
    await screen.findByText('A whole number from 0 to 80.');
    expect(roleSaves()).toEqual([]);
  });
  it('reload keeps the step and the ticks; Back is one step and stays on the site', async () => {
    person(DONE); draft(true);
    window.history.replaceState({ idx: 0 }, '', '/teach/questions');
    mount();
    await heading('How long have you taught?'); tap('Skip for now');
    await heading('What do you teach?');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Salsa' }));
    cleanup(); mount();
    await heading('What do you teach?');
    expect(screen.getByRole('checkbox', { name: 'Salsa' }).getAttribute('aria-checked')).toBe('true');
    await goBack(); await heading('How long have you taught?');
    await goBack(); await screen.findByText('teach page');
  });
  it('a step not reached yet cannot be opened by its address', async () => {
    person(DONE); draft(true); open('/teach/questions?step=private');
    await heading('How long have you taught?');
  });
  it('Back while a save runs: the late answer does not move the person', async () => {
    person(DONE); draft(true); open();
    await heading('How long have you taught?'); tap('Skip for now');
    await heading('What do you teach?');
    let land: (v: unknown) => void = () => undefined;
    h.answers.save_my_role_v1 = new Promise((r) => { land = r; });
    fireEvent.click(screen.getByRole('checkbox', { name: 'Salsa' })); tap('Continue');
    await goBack();
    await act(async () => { land(ok({ role: 'teacher', person_id: PID, changed: true, changed_keys: [], details: { teaching_styles: ['Salsa'] } })); await new Promise((r) => setTimeout(r, 30)); });
    await heading('How long have you taught?');
  });
  it('the partner sheet is last and the end fails: the sheet closes and the error shows', async () => {
    h.answers.set_my_role_intent_v1 = OFFLINE;
    person({ ...LISTED, dance_role: 'Leader', dance_started_year: 2015, looking_for_partner: null }); draft(true); open();
    await skipTeacher();
    await heading('Looking for a dance partner?');
    fireEvent.click(screen.getByTestId('poster-partner-yes')); tap('Continue');
    await screen.findByTestId('partner-sheet');
    fireEvent.click(screen.getByTestId('partner-pill-Classes')); fireEvent.click(screen.getByTestId('partner-pill-Either')); fireEvent.click(screen.getByTestId('partner-pill-Any'));
    tap('Save');
    await screen.findByText('No signal. Your text is kept.');
    // The error shows a moment before the address change closes the sheet.
    await waitFor(() => expect(screen.queryByTestId('partner-sheet')).toBeNull());
  });
  it('Yes to a partner: Back closes the sheet; saving it moves on, and Back is the question', async () => {
    person({ ...LISTED, dance_role: 'Leader', dance_started_year: 2015, avatar_url: null }); draft(true); open();
    await skipTeacher();
    await heading('Looking for a dance partner?');
    fireEvent.click(screen.getByTestId('poster-partner-yes')); tap('Continue');
    await screen.findByTestId('partner-sheet');
    await goBack();
    expect(screen.queryByTestId('partner-sheet')).toBeNull();
    tap('Continue');
    await screen.findByTestId('partner-sheet');
    fireEvent.click(screen.getByTestId('partner-pill-Classes')); fireEvent.click(screen.getByTestId('partner-pill-Either')); fireEvent.click(screen.getByTestId('partner-pill-Any'));
    tap('Save');
    await heading('A photo of your face');
    expect(fake.current()).toMatchObject({ looking_for_partner: true, partner_search_role: 'Lead and Follow' });
    await goBack();
    await heading('Looking for a dance partner?');
    expect(screen.queryByTestId('partner-sheet')).toBeNull();
  });
});

describe('not listed', () => {
  const answerAll = async () => {
    await heading('What\u2019s your name?'); tap('Next');
    await heading('How long have you taught?'); type('Years teaching', '4'); tap('Continue');
    await heading('What do you teach?'); tap('Skip for now');
    await heading('Private lessons?'); tap('Skip for now');
    await heading('Lead, follow, or both?'); fireEvent.click(screen.getByTestId('poster-lead-both')); tap('Continue');
    await heading('How long have you danced?'); fireEvent.click(screen.getAllByTestId('poster-year')[5]); tap('Continue');
    await heading('Looking for a dance partner?'); fireEvent.click(screen.getByTestId('poster-partner-no')); tap('Continue');
    await heading('A photo of your face');
    expect(roleSaves()).toEqual([]);
    await act(async () => { tap('+ Add a photo of your face'); });
  };
  it('nothing about teaching is saved before the page exists; no Undo on the finished page', async () => {
    person(NEW); draft(false); open();
    await answerAll();
    await heading('Your page is live');
    expect(h.order.indexOf('ensure_my_teaching_role_v2')).toBeGreaterThan(h.order.indexOf('photo'));
    expect(h.order.indexOf('save_my_role_v1')).toBeGreaterThan(h.order.indexOf('ensure_my_teaching_role_v2'));
    expect(h.order.indexOf('set_my_role_intent_v1')).toBeLessThan(h.order.indexOf('ensure_my_teaching_role_v2'));
    expect(calls('ensure_my_teaching_role_v2')).toEqual([['ensure_my_teaching_role_v2', { p_not_me: false }]]);
    expect(roleSaves()).toEqual([{ years_teaching: 4 }]);
    expect(fake.current()).toMatchObject({ first_name: 'Carlos', surname: 'Mendes', avatar_url: 'https://x/me.jpg' });
    expect(screen.queryByRole('button', { name: 'Not me? Undo this' })).toBeNull();
  });
  it('already listed: offers that page; "not me" finishes with p_not_me true', async () => {
    h.answers.ensure_my_teaching_role_v2 = ok({ ok: true, status: 'possible_duplicate' });
    person(NEW); draft(false); open();
    await answerAll();
    await screen.findByText('teach page');
    expect(window.location.search).toBe('?step=you&id=t9');
    expect(roleSaves()).toEqual([]);
    expect(kept().q.dup).toBe('t9');
    h.answers.ensure_my_teaching_role_v2 = ok({ ok: true, status: 'created' });
    // What TeachPage's "No, not me" does.
    writeTeachDraft({ ...kept(), q: { ...kept().q, dup: null, notMe: true } });
    cleanup();
    window.history.replaceState({ usr: { finish: true } }, '', '/teach/questions'); mount();
    await heading('Your page is live');
    expect(calls('ensure_my_teaching_role_v2').at(-1)).toEqual(['ensure_my_teaching_role_v2', { p_not_me: true }]);
  });
  it('Sign in again on the photo keeps every answer for the same person', async () => {
    person({ ...DONE, avatar_url: null }); draft(false); open();
    await heading('What\u2019s your name?'); tap('Next');
    await heading('How long have you taught?'); type('Years teaching', '4'); tap('Continue');
    await heading('What do you teach?'); tap('Skip for now');
    await heading('Private lessons?'); tap('Skip for now');
    await heading('Looking for a dance partner?'); fireEvent.click(screen.getByTestId('poster-partner-no')); tap('Continue');
    await heading('A photo of your face');
    await act(async () => { tap('Sign in again'); });
    expect(kept()).toMatchObject({ uid: 'u1', q: { years: '4' } });
  });
  it.each([['the same person', 'u1'], ['another account', 'u2']])('Sign in again signs out: nothing is left on the phone, and %s signing in', async (_n, next) => {
    h.onSignOut = () => { clearPersonScopedStorage(); notePerson(null); };
    notePerson('u1');
    person({ ...DONE, avatar_url: null }); draft(false); open();
    await heading('What\u2019s your name?'); tap('Next');
    await heading('How long have you taught?'); type('Years teaching', '4'); tap('Continue');
    await heading('What do you teach?'); tap('Skip for now');
    await heading('Private lessons?'); tap('Skip for now');
    await heading('Looking for a dance partner?'); fireEvent.click(screen.getByTestId('poster-partner-no')); tap('Continue');
    await heading('A photo of your face');
    await act(async () => { tap('Sign in again'); });
    expect(kept()).toBeNull();
    cleanup();
    notePerson(next); h.user = { id: next, email: 'x@b.co' }; open();
    if (next === 'u1') {
      await heading('A photo of your face');
      expect(kept()).toMatchObject({ uid: 'u1', q: { years: '4' } });
    } else {
      await screen.findByText('teach page');
      expect(kept()).toBeNull();
      cleanup(); notePerson('u1'); h.user = { id: 'u1', email: 'a@b.co' }; open();
      await screen.findByText('teach page');
    }
  });
  it('a hand-off written before the id was known says whose it is at once', async () => {
    person(LISTED); draft(true); open();
    await heading('How long have you taught?');
    expect(kept().uid).toBe('u1');
    cleanup(); h.user = { id: 'u2', email: 'x@b.co' }; open();
    await screen.findByText('teach page');
  });
  it('the last save fails: the photo is kept and the button tries again', async () => {
    h.answers.ensure_my_teaching_role_v2 = OFFLINE;
    person(NEW); draft(false); open();
    await answerAll();
    await screen.findByText('No signal. Your text is kept.');
    h.answers.ensure_my_teaching_role_v2 = ok({ ok: true, status: 'exists' });
    tap('Try again');
    await heading('Your page is live');
  });
  it('teacher role switched off = not saved, with Message us', async () => {
    h.answers.ensure_my_teaching_role_v2 = ok({ ok: true, status: 'exists' });
    h.teacher.mockRejectedValue(new Error('Teacher not found'));
    person(DONE); draft(false); open();
    await heading('What\u2019s your name?'); tap('Next');
    await skipTeacher();
    await heading('Not saved');
    expect(screen.getByText('Your teacher page is switched off, so this was not saved.')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Message us/ }).getAttribute('href')).toContain('wa.me');
    expect(screen.queryByText('Your page is live')).toBeNull();
  });
});

describe('the finished page', () => {
  const finish = async () => { person(DONE); draft(true); open(); await skipTeacher(); await heading('Your page is live'); await act(async () => { await new Promise((r) => setTimeout(r, 30)); }); };
  it('only confirms: one button, nothing to share or undo here', async () => {
    await finish();
    expect(screen.getAllByRole('button').map((x) => x.textContent)).toEqual(['Continue']);
    expect(calls('unclaim_my_claim_v1')).toEqual([]);
  });
  it('a reload stays on it and saves nothing again; Continue goes to the teacher area and clears the draft', async () => {
    await finish();
    const before = h.order.filter((c) => c !== 'my_role_details_v1').length;
    cleanup(); mount();
    await heading('Your page is live');
    expect(h.order.filter((c) => c !== 'my_role_details_v1')).toHaveLength(before);
    tap('Continue');
    await screen.findByText('another page');
    expect(window.location.pathname).toBe('/account/t');
    expect(kept()).toBeNull();
  });
});
