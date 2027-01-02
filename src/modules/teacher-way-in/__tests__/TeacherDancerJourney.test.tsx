// @vitest-environment jsdom
/** The teacher + dancer journey on /teach/questions: order, counters, a save per question, reload, Back, refusals, the end. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider, createBrowserRouter } from 'react-router-dom';

const h = vi.hoisted(() => ({
  user: null as null | { id: string; email: string },
  loose: vi.fn(),
  rpc: vi.fn(),
  answers: {} as Record<string, unknown>,
  missing: [] as string[],
  details: {} as Record<string, unknown>,
  teacher: vi.fn(),
  order: [] as string[],
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: h.user, authStatus: 'ready', retryAuth: vi.fn(), signOut: vi.fn() }) }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: h.loose }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: h.rpc } }));
vi.mock('@/lib/teacherProfileData', () => ({ TEACHER_NOT_FOUND: 'Teacher not found', fetchTeacherProfile: h.teacher }));
vi.mock('@/hooks/useProfileProgramAppearances', () => ({ useProfileProgramAppearances: () => ({ data: [], isLoading: false, isError: false }) }));
vi.mock('@/modules/person-page/usePersonRoles', () => ({ usePersonSnapshot: () => ({ snapshot: null, answered: true }) }));
vi.mock('@/modules/dancer-app/screens/photo/useFaceSend', () => ({
  useFaceSend: (_p: unknown, onSaved: (here: boolean) => void) => ({
    send: async () => { h.order.push('photo'); await fake.saveMyDancerProfile({ avatar_url: 'https://x/me.jpg' }); put?.(fake.current()!); onSaved(true); },
    stage: 'idle', setStage: () => undefined, working: false, signInAgain: async () => undefined, signOutFailed: false, section: {},
  }),
}));
vi.mock('@/components/profile/FaceUploader', async (orig) => ({ ...(await orig<object>()), FaceUploader: ({ send, frame }: { send: (b: Blob) => Promise<void>; frame: (c: unknown, a: unknown) => JSX.Element }) => frame(null, <button type="button" onClick={() => void send(new Blob())}>Send photo</button>) }));

import { flags } from '@/lib/featureFlags';
import TeachQuestionsPage from '../TeachQuestionsPage';
import { NO_ANSWERS, TEACH_DRAFT_KEY, writeTeachDraft, type JourneyStep } from '../draft';
import { startJourney } from '../journeyDoor';
import { createFakeBackend, type FakeDancerBackend } from '@/modules/dancer-app/api/fakeBackend';
import { CITY_LONDON, makeProfile } from '@/modules/dancer-app/api/fixtures';
import { setFakeBackend } from '@/modules/dancer-app/api/gateRpc';
import { myDancerEditKey } from '@/modules/dancer-app/api/useMyDancerEdit';
import type { MyDancerEdit } from '@/modules/dancer-app/api/types';

let fake: FakeDancerBackend;
let put: ((p: MyDancerEdit) => void) | null = null;
const PID = 'b1000000-0000-4000-8000-000000000001';
const ok = (data: unknown) => ({ data, error: null });
const refused = (message: string) => ({ data: null, error: { message, kind: 'server' } });
const OFFLINE = { data: null, error: { message: 'Failed to fetch', kind: 'network' } };
const BASE = { surname: 'Mendes', display_name: null, based_city_id: CITY_LONDON.id, buyer_roles: [], whatsapp: null, instagram: null, nationality: null, looking_for_partner: false, dance_started_year: null };
/** A new person: only the city is saved. */
const NEW = { ...BASE, first_name: null, surname: null, avatar_url: null, dance_role: null };
/** A page of their own, claimed. */
const MINE = { ...BASE, first_name: 'Carlos', avatar_url: 'https://x/c.jpg', dance_role: 'Leader' as const };

const person = (over: Partial<MyDancerEdit>) => { fake = createFakeBackend({ profile: makeProfile({ profile_id: PID, ...over }) }); setFakeBackend(fake); };
const draft = (listed: boolean) => writeTeachDraft({ role: 'teaching', listed, profileId: listed ? PID : null, claimId: listed ? 'c1' : null, name: 'Carlos Mendes', city: '' });
const kept = () => JSON.parse(sessionStorage.getItem(TEACH_DRAFT_KEY) ?? 'null');
const sent = (fn: string) => [...h.loose.mock.calls, ...h.rpc.mock.calls].filter(([n]) => n === fn).map(([, a]) => a as Record<string, unknown>);
const lessons = () => sent('my_teacher_lessons_save_v1').map((a) => a.p_patch);
const finishSaves = () => sent('my_profile_finish_save_v2').map((a) => a.p_payload);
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
const pick = (id: string) => fireEvent.click(screen.getByTestId(id));
const tick = (name: string) => fireEvent.click(screen.getByRole('checkbox', { name }));
const heading = (name: string) => screen.findByRole('heading', { name });
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const goBack = () => act(async () => { window.history.back(); await new Promise((r) => setTimeout(r, 30)); });
/** The drawn counter of the screen: "Question 3 of 9" words are the frame's own; the number is what is checked. */
const counter = (text: RegExp) => expect(document.body.textContent).toMatch(text);
const noSkip = () => { expect(screen.queryByRole('button', { name: 'Skip for now' })).toBeNull(); expect(screen.queryByRole('button', { name: 'Not now' })).toBeNull(); };

beforeEach(() => {
  (flags as unknown as Record<string, boolean>).teacherDancer = true;
  sessionStorage.clear(); localStorage.clear(); window.scrollTo = vi.fn() as never;
  h.user = { id: 'u1', email: 'a@b.co' }; h.order = []; h.details = {}; h.missing = [];
  h.answers = {
    my_role_intent_v1: ok({ roles: ['dancer'], declined: ['teacher'] }),
    set_my_role_intent_v1: ok({ roles: ['dancer', 'teacher'], declined: ['teacher'], changed: true }),
    set_my_role_declined_v1: ok({ roles: ['dancer', 'teacher'], declined: [], changed: true }),
    ensure_my_teaching_role_v2: ok({ ok: true, status: 'created' }),
    my_teacher_lessons_save_v1: ok({ ok: true, changed_keys: [] }),
    my_profile_finish_save_v2: ok({ profile_id: PID, missing: [], values: {} }),
    search_unclaimed_teachers_v1: ok([{ id: 't9', name: 'Carlos Mendes', city_name: 'London', photo_url: null }]),
  };
  h.loose.mockReset().mockImplementation(async (fn: string) => { h.order.push(fn); return fn === 'my_profile_missing_v3' && !h.answers[fn] ? ok(h.missing) : h.answers[fn] ?? ok([]); });
  h.rpc.mockReset().mockImplementation(async (fn: string) => h.answers[fn] ?? ok({ role: 'teacher', person_id: PID, details: h.details }));
  h.teacher.mockReset().mockResolvedValue({ id: PID, first_name: 'Carlos', surname: 'Mendes', city: { name: 'London' }, languages: [], teaching_styles: ['Salsa'] });
});
afterEach(() => { cleanup(); setFakeBackend(null); (flags as unknown as Record<string, boolean>).teacherDancer = false; });

describe('which journey', () => {
  it('the database not there yet, or the switch off = the questions of today', async () => {
    h.answers.my_profile_missing_v3 = refused('Could not find the function public.my_profile_missing_v3 without parameters in the schema cache');
    person(MINE); draft(true); open();
    await heading('How long have you taught?'); expect(document.body.textContent).not.toMatch(/Extra 1/);
    cleanup(); draft(true);
    (flags as unknown as Record<string, boolean>).teacherDancer = false; h.loose.mockClear(); open();
    await heading('How long have you taught?');
    expect(sent('my_profile_missing_v3')).toHaveLength(0);
  });
  it('a journey begun on the old page ends there', async () => {
    person(MINE); draft(true);
    writeTeachDraft({ ...kept(), q: { ...NO_ANSWERS, steps: ['private'] } }); open();
    await heading('Private lessons?');
    expect(sent('my_profile_missing_v3')).toHaveLength(0);
  });
  it('no answer from the server: Try again', async () => {
    h.answers.my_profile_missing_v3 = OFFLINE; person(MINE); draft(true); open();
    await screen.findByRole('button', { name: 'Try again' }); h.answers.my_profile_missing_v3 = undefined; tap('Try again');
    await heading('How long have you taught?');
  });
  it('a claim the account does not edit writes nothing', async () => {
    person({ ...MINE, profile_id: 'someone-else' }); draft(true); open();
    await heading('One moment');
    expect(fake.writes).toBe(0);
    expect(sent('set_my_role_intent_v1')).toHaveLength(0);
  });
});

describe('what the phone remembers after the tab is closed', () => {
  const closeTab = () => { cleanup(); sessionStorage.clear(); };
  it('styles ticked before there is a teaching role are still ticked', async () => {
    person({ ...MINE, whatsapp: '+44 7700 900123' }); draft(false); open();
    await heading('What do you teach?'); tick('Salsa');
    closeTab(); draft(false); open();
    await heading('What do you teach?');
    expect(screen.getByRole('checkbox', { name: 'Salsa' }).getAttribute('aria-checked')).toBe('true');
    tap('Next'); await heading('How long have you taught?');
    expect(lessons()).toEqual([{ teaching_styles: ['Salsa'] }]);
  });
  it('years skipped and "No" to private lessons are not asked again', async () => {
    person({ ...MINE, whatsapp: '+44 7700 900123' }); h.details = { teaching_styles: ['Salsa'] }; draft(true); open();
    await heading('How long have you taught?'); tap('Skip for now');
    await heading('Private lessons?'); pick('private-no'); tap('Continue');
    await heading('Your page is live');
    closeTab(); h.details = { teaching_styles: ['Salsa'], offers_private: false }; draft(true); open();
    await heading('Your page is live');
  });
  it('"not finished" is only noted while the server cannot know: no teaching role yet', async () => {
    const mark = () => localStorage.getItem('teach.pending:u1');
    h.missing = ['whatsapp']; person(MINE); draft(true); open();
    await heading('What is your WhatsApp?'); expect(mark()).toBeNull();
    closeTab(); draft(false); open();
    await heading('What is your WhatsApp?'); expect(mark()).not.toBeNull();
    // The basics are done: the role is made, the server's list is enough from here.
    fireEvent.change(screen.getByPlaceholderText('+44 7700 900123'), { target: { value: '+44 7700 900123' } }); h.missing = []; tap('Continue');
    await heading('What do you teach?'); tick('Salsa'); tap('Next');
    await heading('How long have you taught?');
    expect(sent('ensure_my_teaching_role_v2')).toHaveLength(1);
    expect(mark()).toBeNull();
  });
});

describe('the last check gets no answer: Try again, never "Your page is live"', () => {
  it.each<[string, () => void, () => void]>([
    ['the missing list', () => { h.answers.my_profile_missing_v3 = OFFLINE; }, () => { h.answers.my_profile_missing_v3 = undefined; }],
    ['the public page', () => { h.teacher.mockRejectedValue(new Error('Failed to fetch')); }, () => { h.teacher.mockResolvedValue({ id: PID, first_name: 'Carlos', surname: 'Mendes', city: { name: 'London' }, languages: [], teaching_styles: ['Salsa'] }); }],
  ])('%s', async (_n, down, up) => {
    person({ ...MINE, whatsapp: '+44 7700 900123' }); h.details = { teaching_styles: ['Salsa'], offers_private: true, ask_choice: 'whatsapp' }; draft(true); open();
    await heading('How long have you taught?'); down(); type('Years teaching', '4'); tap('Continue');
    await screen.findByRole('button', { name: 'Try again' });
    expect(screen.queryByRole('heading', { name: 'Your page is live' })).toBeNull();
    up(); tap('Try again');
    await heading('Your page is live');
    // The answer itself went once.
    expect(lessons()).toEqual([{ years_teaching: 4 }]);
  });
});

describe('the whole journey of a new person', () => {
  it('the required questions counted, the country optional, then the extras; each answer is saved when its question is left', async () => {
    h.missing = ['first_name', 'dance_role', 'photo', 'nationality', 'start_year', 'partner'];
    person(NEW); draft(false); open();
    await heading('What\u2019s your name?'); noSkip(); counter(/1 of 7/); h.missing = []; tap('Next');
    await heading('Lead, follow, or both?'); noSkip(); counter(/2 of 7/);
    expect(sent('set_my_role_intent_v1')).toHaveLength(1);
    expect(fake.current()).toMatchObject({ first_name: 'Carlos', surname: 'Mendes' });
    expect(fake.current()?.buyer_roles).toContain('teacher');
    // No teaching role yet: nothing about teaching is sent, and no page is made.
    expect(lessons()).toEqual([]); expect(sent('ensure_my_teaching_role_v2')).toHaveLength(0);
    pick('poster-lead-both'); tap('Continue');
    await heading('A photo of your face'); noSkip(); counter(/3 of 7/);
    await act(async () => { tap('+ Add a photo of your face'); });
    await heading('Where are your roots?'); counter(/Optional/); expect(screen.getByRole('button', { name: 'Skip for now' })).toBeTruthy();
    expect(sent('ensure_my_teaching_role_v2')).toEqual([{ p_not_me: false }]);
    fireEvent.click(await screen.findByText('Spain')); tap('Continue');
    await heading('How long have you danced?'); noSkip(); counter(/4 of 7/);
    expect(finishSaves()).toEqual([{ nationality: 'ES' }]);
    fireEvent.click(screen.getAllByTestId('poster-year')[3]); tap('Continue');
    await heading('Looking for a dance partner?'); noSkip(); counter(/5 of 7/); pick('poster-partner-yes'); tap('Continue');
    await heading('What is your WhatsApp?'); noSkip(); counter(/6 of 7/);
    expect(finishSaves()[1]).toEqual({ looking_for_partner: true });
    fireEvent.change(screen.getByPlaceholderText('+44 7700 900123'), { target: { value: '020 7946 0000' } }); tap('Continue');
    await screen.findByText('Type the number with its country code, like +44 7700 900123.');
    fireEvent.change(screen.getByPlaceholderText('+44 7700 900123'), { target: { value: '07700 900123' } });
    type('Instagram name (optional)', '@carlos.m'); tap('Continue');
    await heading('What do you teach?'); noSkip(); counter(/7 of 7/); tick('Salsa'); tap('Next');
    await heading('How long have you taught?'); counter(/Extra 1 of 3/);
    expect(lessons()).toEqual([{ teaching_styles: ['Salsa'] }]);
    // A teacher's number shows on their page.
    expect(finishSaves()[2]).toEqual({ whatsapp: '+447700900123', show_whatsapp_publicly: true, instagram: 'carlos.m' });
    type('Years teaching', '4'); tap('Continue');
    await heading('Private lessons?'); counter(/Extra 2 of 3/); pick('private-yes'); tap('Continue');
    await heading('Who and where?'); counter(/Extra 2 of 3/); tick('Couple'); tick('Your home'); tap('Lead'); tap('Continue');
    await heading('Area and price'); type('Area you cover', 'Leeds'); tap('5'); type('From, in pounds an hour (optional)', '60'); tap('Continue');
    await heading('How do students ask?'); pick('ask-whatsapp');
    expect(screen.getByTestId('ask-whatsapp-value').textContent).toBe('+447700900123'); tap('Continue');
    await heading('Your ideal partner'); counter(/Extra 3 of 3/); pick('partner-pill-Classes'); tap('Continue');
    await heading('Your page is live');
    expect(lessons().slice(1)).toEqual([
      { years_teaching: 4 }, { offers_private: true },
      { private_lesson_types: ['Couple'], private_lesson_locations: ['Your home'], partner_role: 'Leader' },
      { lessons_area: 'Leeds', travel_miles: 5, from_price_gbp: 60 }, { ask_choice: 'whatsapp' },
    ]);
    expect(finishSaves()).toHaveLength(3);
    expect(fake.current()?.partner_practice_goals).toHaveLength(1);
    // One role, asked for once.
    expect(sent('ensure_my_teaching_role_v2')).toHaveLength(1);
    expect(sent('set_my_role_intent_v1')).toHaveLength(1);
    await goBack(); await screen.findByText('teach page');
  }, 20000);
});

describe('"I don\u2019t dance yet"', () => {
  it('is not offered; a year is asked for', async () => {
    h.missing = ['start_year']; person({ ...MINE, nationality: 'ES', dance_started_year: null }); h.details = { teaching_styles: ['Salsa'], years_teaching: 3 }; draft(true); open();
    await heading('How long have you danced?');
    expect(screen.queryByTestId('poster-year-none')).toBeNull();
    expect(screen.queryByText(/dance yet|dancing yet/i)).toBeNull();
    fireEvent.click(screen.getAllByTestId('poster-year')[2]); h.missing = []; tap('Continue');
    await heading('Private lessons?');
    expect(fake.calls.filter((c) => c.fn === 'saveMyDancerProfile')).toHaveLength(1);
    expect(JSON.stringify(finishSaves())).not.toContain('not_dancing_yet');
  });
});

describe('the country and a refused name', () => {
  it('"Skip for now" sends nothing, and the next visit does not ask it', async () => {
    h.missing = ['partner']; person({ ...MINE, whatsapp: '+44 7700 900123' }); h.details = { teaching_styles: ['Salsa'], years_teaching: 3 }; draft(true); open();
    await heading('Where are your roots?'); tap('Skip for now');
    await heading('Looking for a dance partner?');
    expect(finishSaves()).toEqual([]);
    cleanup(); sessionStorage.clear(); draft(true); open();
    await heading('Looking for a dance partner?');
    expect(screen.queryByText('Where are your roots?')).toBeNull();
  });
  it('the server keeps the old name: says so and stays', async () => {
    h.missing = ['first_name', 'dance_role']; person({ ...MINE, first_name: 'Carlos', dance_role: null }); draft(false); open();
    const real = fake.saveMyDancerProfile.bind(fake);
    fake.saveMyDancerProfile = async (d) => ({ ...(await real({ ...d, first_name: 'Carlos' })), first_name: 'Carlos' });
    await heading('What\u2019s your name?');
    fireEvent.change(screen.getAllByRole('textbox')[0], { target: { value: 'Xxbad' } }); tap('Next');
    await screen.findByText('That name did not pass our rules, so we kept Carlos. Try another.');
    expect((screen.getAllByRole('textbox')[0] as HTMLInputElement).value).toBe('Xxbad');
  });
});

describe('a journey kept half-done in the old order (teach was the third question)', () => {
  const OLD: JourneyStep[] = ['name', 'city', 'styles', 'lead', 'face', 'nation', 'wa', 'years', 'private'];
  it.each<[JourneyStep, string]>([['styles', 'Lead, follow, or both?'], ['lead', 'Lead, follow, or both?'], ['face', 'A photo of your face'], ['wa', 'What is your WhatsApp?']])('stopped at %s: on from the first one not passed', async (far, want) => {
    h.missing = ['dance_role', 'photo', 'nationality']; person({ ...MINE, dance_role: null, avatar_url: null }); draft(false);
    writeTeachDraft({ ...kept(), uid: 'u1', q: NO_ANSWERS, j: { plan: OLD, far, intent: true, styles: ['Salsa'] } });
    open(`/teach/questions?step=${far}`);
    await heading(want);
  });
});

describe('a claimed page', () => {
  it('only what is missing; skipping an extra sends nothing for it', async () => {
    h.missing = ['whatsapp'];
    person(MINE); draft(true); open();
    await heading('What is your WhatsApp?'); counter(/1 of 1/);
    fireEvent.change(screen.getByPlaceholderText('+44 7700 900123'), { target: { value: '+44 7700 900123' } }); h.missing = []; tap('Continue');
    await heading('How long have you taught?'); counter(/Extra 1 of 2/); type('Years teaching', '7'); tap('Skip for now');
    await heading('Private lessons?'); noSkip(); pick('private-yes'); tap('Continue');
    // "Skip for now" on a part jumps past all three: only the Yes was sent.
    await heading('Who and where?'); tick('Couple'); tap('Skip for now');
    await heading('Your page is live');
    expect(lessons()).toEqual([{ offers_private: true }]);
    expect(sent('ensure_my_teaching_role_v2')).toHaveLength(0);
  });
  it('nothing left to ask: the finished page', async () => {
    h.details = { years_teaching: 3, offers_private: true, ask_choice: 'whatsapp' };
    person({ ...MINE, whatsapp: '+44 7700 900123' }); h.details.teaching_styles = ['Salsa']; draft(true); open();
    await heading('Your page is live');
    expect(sent('set_my_role_intent_v1')).toHaveLength(1);
  });
  it('a failed save keeps the answer and Try again sends it once', async () => {
    person({ ...MINE, whatsapp: '+44 7700 900123' }); h.details = { teaching_styles: ['Salsa'] }; draft(true); open();
    await heading('How long have you taught?');
    h.answers.my_teacher_lessons_save_v1 = OFFLINE;
    type('Years teaching', '12'); tap('Continue');
    await screen.findByText('No signal. Your text is kept.');
    expect((screen.getByLabelText('Years teaching') as HTMLInputElement).value).toBe('12');
    h.answers.my_teacher_lessons_save_v1 = ok({ ok: true, changed_keys: [] }); h.loose.mockClear();
    act(() => { tap('Try again'); tap('Continue'); });
    await heading('Private lessons?');
    expect(lessons()).toEqual([{ years_teaching: 12 }]);
    // Back and Continue again: already saved, nothing sent.
    await goBack(); await heading('How long have you taught?'); tap('Continue'); await heading('Private lessons?');
    expect(lessons()).toHaveLength(1);
  });
  it('a failed save on a list or number question has Try again too', async () => {
    h.missing = ['partner']; person({ ...MINE, whatsapp: '+44 7700 900123', looking_for_partner: null }); h.details = { teaching_styles: ['Salsa'] }; draft(true); open();
    await heading('Where are your roots?');
    h.answers.my_profile_finish_save_v2 = OFFLINE;
    fireEvent.click(await screen.findByText('Spain')); tap('Continue');
    await screen.findByText('No signal. Your text is kept.');
    h.answers.my_profile_finish_save_v2 = ok({ profile_id: PID, missing: [], values: {} });
    tap('Try again'); await heading('Looking for a dance partner?');
  });
  it('reload returns to the same question with the answers; the list is not read again', async () => {
    person({ ...MINE, whatsapp: '+44 7700 900123' }); h.details = { teaching_styles: ['Salsa'], years_teaching: 3 }; draft(true);
    window.history.replaceState({ idx: 0 }, '', '/teach/questions'); mount();
    await heading('Private lessons?'); pick('private-yes'); tap('Continue');
    await heading('Who and where?'); tick('Couple'); tick('My studio');
    h.loose.mockClear(); cleanup(); mount();
    await heading('Who and where?');
    expect(screen.getByRole('checkbox', { name: 'Couple' }).getAttribute('aria-checked')).toBe('true');
    expect(sent('my_profile_missing_v3')).toHaveLength(0);
    await goBack(); await heading('Private lessons?');
    expect(screen.getByTestId('private-yes').getAttribute('aria-checked')).toBe('true');
    await goBack(); await screen.findByText('teach page');
  });
  it('the server still misses one at the end: it is asked once more, never a third time', async () => {
    person({ ...MINE, whatsapp: '+44 7700 900123' }); h.details = { teaching_styles: ['Salsa'], years_teaching: 3 }; draft(true); open();
    await heading('Private lessons?'); h.missing = ['partner']; pick('private-no'); tap('Continue');
    await heading('Looking for a dance partner?'); counter(/1 of 1/); pick('poster-partner-no'); tap('Continue');
    await heading('Your page is live');
    expect(finishSaves()).toEqual([{ looking_for_partner: false }]);
  });
  it('left, looked at other pages and came in again by a door: the finished page, not a page from before', async () => {
    person({ ...MINE, whatsapp: '+44 7700 900123' }); h.details = { teaching_styles: ['Salsa'] }; draft(true);
    // The first try began at place 2; since then place 2 is a teacher's page.
    writeTeachDraft({ ...kept(), uid: 'u1', q: { ...NO_ANSWERS, from: 2 } });
    window.history.replaceState({ idx: 0 }, '', '/');
    ['/teachers', '/a-teacher', '/teachers'].forEach((p, i) => window.history.pushState({ idx: i + 1 }, '', p));
    const href = startJourney({ uid: 'u1', way: 'add', back: '/teachers' }, { hasRole: true, missing: [] });
    window.history.pushState({ idx: 4 }, '', href); mount();
    await heading('How long have you taught?'); type('Years teaching', '4'); tap('Continue');
    await heading('Private lessons?'); pick('private-no'); tap('Continue');
    // The jump back over the questions lands a moment later.
    await act(async () => { await vi.waitFor(() => expect((window.history.state as { idx: number }).idx).not.toBe(5)); await new Promise((r) => setTimeout(r, 30)); });
    expect(window.location.pathname).toBe('/teach/questions');
    expect((window.history.state as { idx: number }).idx).toBe(4);
    await heading('Your page is live');
  });
  it('the teaching role was switched off: the finished screen says so', async () => {
    h.answers.my_teacher_lessons_save_v1 = refused('no_teacher_role'); h.answers.ensure_my_teaching_role_v2 = ok({ ok: true, status: 'incomplete' });
    person({ ...MINE, whatsapp: '+44 7700 900123' }); h.details = { teaching_styles: ['Salsa'] }; draft(true); open();
    await heading('How long have you taught?'); type('Years teaching', '4'); tap('Continue');
    await heading('Not saved');
  });
});

describe('the end', () => {
  const CASE = { ...MINE, whatsapp: '+44 7700 900123' };
  it('P1058: reloaded before the Back over the questions landed: it still ends on `next`', async () => {
    person(CASE); h.details = { teaching_styles: ['Salsa'], years_teaching: 3 };
    const asked = '/account/t/details/styles';
    const href = startJourney({ uid: 'u1', way: 'visit', back: asked, next: asked }, { hasRole: true, missing: [] });
    writeTeachDraft({ ...kept(), uid: 'u1', q: { ...NO_ANSWERS, from: 4, done: { off: false } } });
    window.history.pushState({ idx: 4, key: 'a' }, '', href); window.history.pushState({ idx: 5, key: 'b' }, '', href); mount();
    await screen.findByText('another page');
    expect(window.location.pathname).toBe(asked);
    expect(kept()).toBeNull();
  });
  it('P979: back to the screen they asked for, with its return address, and the draft is gone', async () => {
    person(CASE); h.details = { teaching_styles: ['Salsa'], years_teaching: 3 };
    const asked = '/account/t/details/styles?returnTo=%2Fevent%2Fe1';
    const href = startJourney({ uid: 'u1', way: 'visit', back: asked, next: asked }, { hasRole: true, missing: [] });
    window.history.pushState(null, '', href); mount();
    await heading('Private lessons?'); pick('private-no'); tap('Continue');
    await screen.findByText('another page');
    expect(window.location.pathname + window.location.search).toBe(asked);
    expect(kept()).toBeNull();
  });
  // Found on the one-link walk: the Back that drops the question entries raced the jump to `next`.
  it('after more than one question it still ends on `next`, not on a question that never loads', async () => {
    person(CASE); h.details = { teaching_styles: ['Salsa'] };
    const asked = '/claim/person/abc?next=pages';
    const href = startJourney({ uid: 'u1', way: 'link', back: '/claim/person/abc', next: asked }, { hasRole: true, missing: [] });
    window.history.pushState(null, '', href); mount();
    await heading('How long have you taught?'); type('Years teaching', '4'); tap('Continue');
    await heading('Private lessons?'); pick('private-no'); tap('Continue');
    await screen.findByText('another page');
    await act(async () => { await new Promise((r) => setTimeout(r, 100)); });
    expect(window.location.pathname + window.location.search).toBe(asked);
    expect(kept()).toBeNull();
  });
  it.each([['part 1', 'p1', 'Who and where?'], ['part 2', 'p2', 'Area and price'], ['part 3', 'p3', 'How do students ask?']])('"Skip for now" on %s jumps past all three and sends nothing', async (_n, step, title) => {
    person(CASE); h.details = { teaching_styles: ['Salsa'], years_teaching: 3, offers_private: true, private_lesson_types: ['Couple'], private_lesson_locations: ['Online'] }; draft(true);
    writeTeachDraft({ ...kept(), uid: 'u1', q: NO_ANSWERS, j: { plan: ['private'], far: step as JourneyStep, intent: true, priv: 'yes' } });
    open(`/teach/questions?step=${step}`);
    await heading(title); tap('Skip for now');
    await heading('Your page is live');
    expect(lessons()).toEqual([]);
  });
  it('"No, I do not teach": the No is saved, no role is made, and it says so', async () => {
    h.answers.my_role_intent_v1 = ok({ roles: ['dancer'], declined: [] });
    h.answers.set_my_role_declined_v1 = OFFLINE;
    person(CASE); draft(false); open();
    await heading('What do you teach?'); tick('Salsa'); tap('No, I do not teach');
    await screen.findByRole('button', { name: 'Try again' });
    h.answers.set_my_role_declined_v1 = ok({ roles: ['dancer'], declined: ['teacher'], changed: true });
    tap('Try again'); // sends the No again, never the ticked style
    await heading('Not a teacher');
    expect(lessons()).toEqual([]);
    expect(sent('set_my_role_declined_v1').at(-1)).toEqual({ p_role: 'teacher', p_declined: true });
    expect(sent('ensure_my_teaching_role_v2')).toEqual([]);
  });
  it('lead or follow with nothing picked: says so and saves nothing', async () => {
    h.missing = ['dance_role'];
    person({ ...CASE, dance_role: null }); draft(true); open('/teach/questions?step=lead');
    await heading('Lead, follow, or both?'); tap('Continue');
    await screen.findByText('Pick Leader, Follower or Both to continue.');
    expect(fake.writes).toBe(0);
  });
  it('lead or follow with storage blocked: the pick still shows and passes the question', async () => {
    h.missing = ['dance_role'];
    person({ ...CASE, dance_role: null }); draft(true); open('/teach/questions?step=lead');
    await heading('Lead, follow, or both?');
    const real = Storage.prototype.setItem;
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, k: string, v: string) {
      if (k.startsWith('da-poster-draft')) throw new Error('blocked');
      real.call(this, k, v);
    });
    try {
      pick('poster-lead-both'); tap('Continue');
      await vi.waitFor(() => expect(fake.current()?.dance_role).toBe('Lead and Follow'));
      expect(screen.queryByText('Pick Leader, Follower or Both to continue.')).toBeNull();
    } finally {
      spy.mockRestore();
    }
  });
  it('lead or follow saved elsewhere after the pick: the newer one wins', async () => {
    h.missing = ['dance_role'];
    person({ ...CASE, dance_role: null }); draft(true); open('/teach/questions?step=lead');
    await heading('Lead, follow, or both?'); pick('poster-lead-both');
    await act(async () => { person({ ...CASE, dance_role: 'Follower' }); put!(fake.current()!); await new Promise((r) => setTimeout(r, 10)); });
    tap('Continue');
    // The question is left only once its save has answered: an earlier check can read the role before it is sent.
    await vi.waitFor(() => expect(screen.queryByTestId('poster-lead-both')).toBeNull());
    expect(fake.current()?.dance_role).toBe('Follower');
  });
  it('the No saved but the rest of it failed: a later "yes" is still sent', async () => {
    h.answers.my_role_intent_v1 = ok({ roles: ['dancer', 'teacher'], declined: [] });
    person({ ...CASE, buyer_roles: ['dancer', 'teacher'] }); draft(false);
    writeTeachDraft({ ...kept(), j: { intent: true } }); open();
    await heading('What do you teach?'); tick('Salsa');
    h.answers.set_my_role_declined_v1 = ok({ roles: ['dancer', 'teacher'], declined: ['teacher'], changed: true });
    const save = vi.spyOn(fake, 'setMyBuyerRoles').mockRejectedValueOnce(new Error('Failed to fetch'));
    tap('No, I do not teach');
    await screen.findByRole('button', { name: 'Try again' });
    expect(save).toHaveBeenCalledTimes(1);
    expect(kept().j.intent).toBe(false);
    h.answers.my_role_intent_v1 = ok({ roles: ['dancer', 'teacher'], declined: ['teacher'] });
    tap('Next'); await heading('How long have you taught?');
    expect(sent('set_my_role_declined_v1').at(-1)).toEqual({ p_role: 'teacher', p_declined: false });
    expect(kept().j.intent).toBe(true);
  });
});

describe('already listed under the same name', () => {
  it('offers that page; "not me" goes on from the same question with p_not_me true', async () => {
    h.answers.ensure_my_teaching_role_v2 = ok({ ok: true, status: 'possible_duplicate' });
    h.missing = ['photo', 'nationality'];
    person({ ...MINE, avatar_url: null, whatsapp: '+44 7700 900123' }); draft(false); open();
    await heading('A photo of your face'); await act(async () => { tap('+ Add a photo of your face'); });
    await screen.findByText('teach page');
    expect(window.location.search).toContain('t9');
    expect(kept().q.dup).toBe('t9'); expect(lessons()).toEqual([]);
    cleanup();
    h.answers.ensure_my_teaching_role_v2 = ok({ ok: true, status: 'created' });
    writeTeachDraft({ ...kept(), q: { ...kept().q, dup: null, notMe: true } });
    window.history.pushState({ usr: { finish: true }, idx: 3 }, '', '/teach/questions'); mount();
    await heading('Where are your roots?');
    expect(sent('ensure_my_teaching_role_v2').at(-1)).toEqual({ p_not_me: true });
    fireEvent.click(await screen.findByText('Spain')); tap('Continue');
    await heading('What do you teach?'); tick('Salsa'); tap('Next');
    await heading('How long have you taught?');
    expect(lessons()).toEqual([{ teaching_styles: ['Salsa'] }]);
  });
});
