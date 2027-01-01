// @vitest-environment jsdom
/**
 * EVERY QUESTION OF THE TEACHER JOURNEY with no signal, a reload and a second save, and THE STORED SHAPES of production
 * (counts-only survey, 2026-12-28) through every place that shows or saves them. The photo question sends through
 * useFaceSend, which has its own tests (screens/photo/__tests__).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider, createBrowserRouter } from 'react-router-dom';

const h = vi.hoisted(() => ({
  user: null as null | { id: string; email: string },
  offline: false,
  saves: [] as string[],
  details: {} as Record<string, unknown>,
}));
const PID = 'b1000000-0000-4000-8000-000000000001';
const MADRID = 'c1000000-0000-4000-8000-000000000002'; // fixtures: CITY_MADRID
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: h.user, authStatus: 'ready', retryAuth: vi.fn(), signOut: vi.fn() }) }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({
  rpcLoose: async (fn: string) => {
    if (h.offline) return { data: null, error: { message: 'Failed to fetch', kind: 'network' } };
    if (/_save_v/.test(fn)) h.saves.push(fn);
    const answers: Record<string, unknown> = {
      my_teacher_lessons_save_v1: { ok: true, changed_keys: [] },
      my_profile_finish_save_v2: { profile_id: PID, missing: [], values: {} },
      search_cities_any_v1: [{ city_id: MADRID, city_name: 'Madrid' }],
    };
    return { data: answers[fn] ?? [], error: null };
  },
}));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: async () => ({ data: { role: 'teacher', person_id: PID, details: h.details }, error: null }) } }));
vi.mock('@/lib/teacherProfileData', () => ({ TEACHER_NOT_FOUND: 'Teacher not found', fetchTeacherProfile: async () => ({ id: PID, first_name: 'Carlos', surname: 'Mendes', city: null, languages: [], teaching_styles: ['Salsa'] }) }));
vi.mock('@/hooks/useProfileProgramAppearances', () => ({ useProfileProgramAppearances: () => ({ data: [], isLoading: false, isError: false }) }));
vi.mock('@/modules/person-page/usePersonRoles', () => ({ usePersonSnapshot: () => ({ snapshot: null, answered: true }) }));

import { flags } from '@/lib/featureFlags';
import TeachQuestionsPage from '../TeachQuestionsPage';
import { writeTeachDraft, type JourneyAnswers, type JourneyStep } from '../draft';
import { ORDER, lessonFields, lessonPatch, lessonsAnswer, planJourney, stylesPatch } from '../journeyState';
import { drawnTaught, lessonsOf, whatsappLine } from '../lessonsView';
import { afterSave } from '../lessonSave';
import { LESSON_KINDS, LESSON_PLACES } from '../privateAsk';
import { createFakeBackend } from '@/modules/dancer-app/api/fakeBackend';
import { CITY_LONDON, makeProfile } from '@/modules/dancer-app/api/fixtures';
import { setFakeBackend } from '@/modules/dancer-app/api/gateRpc';

const setFlag = (on: boolean) => { (flags as unknown as Record<string, boolean>).teacherDancer = on; };
const mount = () => {
  const router = createBrowserRouter([{ path: '/teach/questions', element: <TeachQuestionsPage /> }, { path: '/teach', element: <p>teach page</p> }, { path: '*', element: <p>another page</p> }]);
  return render(<QueryClientProvider client={new QueryClient()}><RouterProvider router={router} /></QueryClientProvider>);
};
const tap = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const pick = (id: string) => fireEvent.click(screen.getByTestId(id));
const on = (el: HTMLElement) => expect(el.getAttribute('aria-checked') ?? el.getAttribute('aria-pressed')).toBe('true');
const box = (label: string) => screen.getByLabelText(label) as HTMLInputElement;
const type = (label: string, value: string) => fireEvent.change(box(label), { target: { value } });
const goBack = () => act(async () => { window.history.back(); await new Promise((r) => setTimeout(r, 30)); });
const kept = () => JSON.parse(sessionStorage.getItem('teach.draft') ?? 'null');

type Case = {
  step: JourneyStep; title: string; /** Its button (default Continue). */ next?: string; plan: JourneyStep[]; answer: () => unknown; shown: () => void;
  j?: JourneyAnswers; details?: Record<string, unknown>; profile?: Parameters<typeof makeProfile>[0];
};
const YES = { answer: 'yes' as const, kinds: [], role: null, years: null, details: '' };
const LESSONS = { offers_private: true, private_lesson_types: ['Couple'], private_lesson_locations: ['Your home'] };
const CASES: Case[] = [
  { step: 'name', title: 'What\u2019s your name?', next: 'Next', plan: ['name', 'years'], profile: { first_name: null, surname: null }, answer: () => type('Your name', 'Marina Vale'), shown: () => expect(box('Your name').value).toBe('Marina Vale') },
  { step: 'city', title: 'Where do you live?', next: 'Next', plan: ['city', 'years'], answer: async () => { tap('Change city'); fireEvent.click(await screen.findByRole('button', { name: 'Madrid' })); }, shown: () => expect(screen.getByTestId('teach-city-picked').textContent).toBe('Madrid') },
  { step: 'styles', title: 'What do you teach?', next: 'Next', plan: ['styles', 'years'], answer: () => fireEvent.click(screen.getByRole('checkbox', { name: 'Salsa' })), shown: () => on(screen.getByRole('checkbox', { name: 'Salsa' })) },
  { step: 'lead', title: 'Lead, follow, or both?', plan: ['lead', 'years'], answer: () => pick('poster-lead-both'), shown: () => on(screen.getByTestId('poster-lead-both')) },
  { step: 'nation', title: 'Where are your roots?', plan: ['nation', 'years'], answer: async () => fireEvent.click(await screen.findByText('Spain')), shown: () => expect(kept().j.nation).toBe('ES') },
  { step: 'dyears', title: 'How long have you danced?', plan: ['dyears', 'years'], answer: () => fireEvent.click(screen.getAllByTestId('poster-year')[3]), shown: () => on(screen.getAllByTestId('poster-year')[3]) },
  { step: 'partner', title: 'Looking for a dance partner?', plan: ['partner', 'years'], answer: () => pick('poster-partner-no'), shown: () => on(screen.getByTestId('poster-partner-no')) },
  { step: 'wa', title: 'What is your WhatsApp?', plan: ['wa', 'years'], profile: { whatsapp: null }, answer: () => fireEvent.change(screen.getByPlaceholderText('+44 7700 900123'), { target: { value: '+44 7700 900456' } }), shown: () => expect((screen.getByPlaceholderText('+44 7700 900123') as HTMLInputElement).value).toBe('+44 7700 900456') },
  { step: 'years', title: 'How long have you taught?', plan: ['years', 'private'], answer: () => type('Years teaching', '12'), shown: () => expect(box('Years teaching').value).toBe('12') },
  { step: 'private', title: 'Private lessons?', plan: ['private'], answer: () => pick('private-yes'), shown: () => on(screen.getByTestId('private-yes')) },
  { step: 'p1', title: 'Who and where?', plan: ['private'], j: { priv: 'yes' }, details: { offers_private: true }, answer: () => { fireEvent.click(screen.getByRole('checkbox', { name: 'Couple' })); fireEvent.click(screen.getByRole('checkbox', { name: 'Your home' })); }, shown: () => { on(screen.getByRole('checkbox', { name: 'Couple' })); on(screen.getByRole('checkbox', { name: 'Your home' })); } },
  { step: 'p2', title: 'Area and price', plan: ['private'], j: { priv: 'yes' }, details: LESSONS, answer: () => { type('Area you cover', 'Leeds'); type('From, in pounds an hour (optional)', '60'); }, shown: () => { expect(box('Area you cover').value).toBe('Leeds'); expect(box('From, in pounds an hour (optional)').value).toBe('60'); } },
  { step: 'p3', title: 'How do students ask?', plan: ['partner', 'private'], j: { priv: 'yes', partner: YES }, details: LESSONS, answer: () => pick('ask-whatsapp'), shown: () => on(screen.getByTestId('ask-whatsapp')) },
  { step: 'psheet', title: 'Your ideal partner', plan: ['partner'], j: { partner: YES }, profile: { looking_for_partner: true }, answer: () => fireEvent.change(screen.getByTestId('partner-details'), { target: { value: 'Tuesdays' } }), shown: () => expect((screen.getByTestId('partner-details') as HTMLInputElement).value).toBe('Tuesdays') },
];

beforeEach(() => {
  setFlag(true);
  sessionStorage.clear(); localStorage.clear(); window.scrollTo = vi.fn() as never;
  h.user = { id: 'u1', email: 'a@b.co' }; h.offline = false; h.saves = [];
});
afterEach(() => { cleanup(); setFakeBackend(null); setFlag(false); });

const start = (c: Case, uid = 'u1') => {
  const fake = createFakeBackend({ profile: makeProfile({
    profile_id: PID, first_name: 'Carlos', surname: 'Mendes', display_name: null, based_city_id: CITY_LONDON.id, avatar_url: 'https://x/c.jpg', dance_role: 'Leader',
    buyer_roles: ['dancer', 'teacher'], whatsapp: '+44 7700 900123', instagram: null, nationality: null, looking_for_partner: false, dance_started_year: null, ...c.profile,
  }) });
  const save = fake.saveMyDancerProfile;
  fake.saveMyDancerProfile = async (delta) => {
    if (h.offline) throw new Error('Failed to fetch');
    h.saves.push('dancer');
    return save(delta);
  };
  setFakeBackend(fake);
  h.details = { teaching_styles: c.step === 'styles' ? [] : ['Salsa'], ...c.details };
  writeTeachDraft({ role: 'teaching', listed: true, profileId: PID, claimId: 'c1', name: 'Carlos Mendes', city: '', uid, j: { intent: true, plan: c.plan, far: c.step, ...c.j } });
  window.history.pushState(null, '', `/teach/questions?step=${c.step}`);
  mount();
};
const heading = (name: string) => screen.findByRole('heading', { name });
const gone = (name: string) => waitFor(() => expect(screen.queryByRole('heading', { name })).toBeNull());
const failOnce = async (c: Case) => {
  start(c);
  await heading(c.title);
  await c.answer();
  h.offline = true;
  tap(c.next ?? 'Continue');
  await screen.findByText('No signal. Your text is kept.');
  expect(screen.getByRole('heading', { name: c.title })).toBeTruthy();
  c.shown();
  expect(h.saves).toEqual([]);
  h.offline = false;
};

describe.each(CASES)('$step: $title', (c) => {
  it('no signal: the answer stays, Try again saves it once; a second Continue sends nothing new', async () => {
    await failOnce(c);
    act(() => { tap('Try again'); });
    await gone(c.title);
    expect(h.saves).toHaveLength(1);
    if (c.step === 'psheet') return; // the last question: the finished page is next
    await goBack(); await heading(c.title); tap(c.next ?? 'Continue'); await gone(c.title);
    // The partner answer always goes: a stored "no" is also the default of a person never asked. The same answer, twice, is safe.
    expect(h.saves).toHaveLength(c.step === 'partner' ? 2 : 1);
  });
  it('no signal, then the tab is loaded again: same question, same answer', async () => {
    await failOnce(c);
    cleanup(); mount();
    await heading(c.title);
    await waitFor(c.shown);
    tap(c.next ?? 'Continue'); await gone(c.title);
    expect(h.saves).toHaveLength(1);
  });
});

describe('whose answers', () => {
  it.each<[string, { id: string; email: string } | null]>([['signed out', null], ['another account', { id: 'u2', email: 'c@d.co' }]])('%s: /teach, nothing is saved', async (_n, user) => {
    h.user = user;
    start(CASES[8]);
    await screen.findByText('teach page');
    expect(h.saves).toEqual([]);
  });
});

// ---- the stored shapes ------------------------------------------------------------------------
type Shape = { name: string; d: Record<string, unknown>; asks: JourneyStep[]; kinds?: string[]; places?: string[]; teaches?: string | null; answer?: 'yes' | null };
const SHAPES: Shape[] = [
  { name: 'no teacher details row', d: {}, asks: ['years', 'private'] },
  { name: 'lessons off, nothing filled (27 of 37)', d: { offers_private: false, private_lesson_types: null, private_lesson_locations: [], years_teaching: null, partner_role: null }, asks: ['years', 'private'] },
  { name: 'lessons on, kinds as one long word', d: { offers_private: true, private_lesson_types: ['Couples, Solo, Wedding Dance, Choreography'], private_lesson_locations: null, years_teaching: 8, partner_role: 'Both' }, asks: ['private'], teaches: 'Both', answer: 'yes' },
  { name: 'lessons on, old kinds and old places', d: { offers_private: true, private_lesson_types: ['Couples', 'Solo', 'Wedding Dance'], private_lesson_locations: ['Studios', 'Private booked spaces'], years_teaching: 12, partner_role: 'Leader' }, asks: ['private'], teaches: 'Lead', answer: 'yes' },
  { name: 'lessons on, nothing filled', d: { offers_private: true, private_lesson_types: null, private_lesson_locations: null, years_teaching: 40, partner_role: 'Follower' }, asks: ['private'], teaches: 'Follow', answer: 'yes' },
  { name: 'lessons not answered', d: { offers_private: null, private_lesson_types: [], private_lesson_locations: [], years_teaching: 0 }, asks: ['private'] },
  { name: 'lessons off, old answers left behind', d: { offers_private: false, private_lesson_types: ['Solo'], private_lesson_locations: ['home'], partner_role: 'couple', years_teaching: 3 }, asks: ['private'] },
  { name: 'new answers, complete', d: { offers_private: true, private_lesson_types: ['Couple'], private_lesson_locations: ['Your home'], ask_choice: 'whatsapp', years_teaching: 3 }, asks: [], kinds: ['Couple'], places: ['Your home'], answer: 'yes' },
];
const list = (v: unknown) => (Array.isArray(v) ? (v as string[]) : []);
const pageRow = (d: Record<string, unknown>, whatsapp: string | null) => ({
  offers_private: (d.offers_private ?? null) as boolean | null, whatsapp, instagram: null, ask_choice: (d.ask_choice ?? null) as string | null,
  lessons: {
    kinds: list(d.private_lesson_types), places: list(d.private_lesson_locations), teaches: (d.partner_role ?? null) as string | null, lessons_area: null, travel_miles: null,
    from_price_gbp: null, first_lesson_offer: null, first_lesson_text: null, beginners_welcome: null, no_partner_needed: null,
  },
});

describe.each(SHAPES)('stored shape: $name', (s) => {
  const d: Record<string, unknown> = { ...s.d, teaching_styles: ['Bachata', 'Salsa', 'Latin Commercial Heels'] };
  it('asks only what is blank and shows only what the boxes can hold', () => {
    expect(planJourney([], { details: d, whatsapp: null }, true)).toEqual(s.asks);
    expect(lessonsAnswer({}, d)).toBe(s.answer ?? null);
    expect(lessonFields({}, d)).toMatchObject({ kinds: s.kinds ?? [], places: s.places ?? [], teaches: s.teaches ?? null, area: '', price: '', miles: null });
  });
  it('left untouched, no question sends anything', () => {
    for (const step of ORDER) expect(lessonPatch(step, {}, d, typeof d.years_teaching === 'number' ? d.years_teaching : null)).toEqual({});
    expect(stylesPatch({}, d)).toEqual({});
  });
  it('a new tick keeps every old word', () => {
    const j: JourneyAnswers = { kinds: [LESSON_KINDS[0]], places: [LESSON_PLACES[0]], styles: ['Salsa', 'Kizomba'] };
    const after = afterSave(d, { ...lessonPatch('p1', j, d), ...stylesPatch(j, d) });
    const old = (all: unknown, fixed: readonly string[]) => list(all).filter((w) => !fixed.includes(w));
    expect(after.private_lesson_types).toEqual(expect.arrayContaining([LESSON_KINDS[0], ...old(d.private_lesson_types, LESSON_KINDS)]));
    expect(after.private_lesson_locations).toEqual(expect.arrayContaining([LESSON_PLACES[0], ...old(d.private_lesson_locations, LESSON_PLACES)]));
    expect(after.teaching_styles).toEqual(expect.arrayContaining(['Kizomba', 'Latin Commercial Heels']));
  });
  it('the public page and the question agree on private lessons; no blank words', () => {
    const lessons = lessonsOf(pageRow(d, '+44 7700 900123'));
    if (lessons) expect(lessonsAnswer({}, d)).toBe('yes');
    else expect(d.offers_private === true && list(d.private_lesson_types).length + list(d.private_lesson_locations).length > 0).toBe(false);
    expect(lessons?.teaches ?? null).toBe(lessons ? drawnTaught(d.partner_role) : null);
    // An ask button only with a way chosen: never one that goes nowhere.
    expect(!!lessons?.ask).toBe(!!lessons && d.ask_choice === 'whatsapp');
  });
});

it.each<[string | null, string | null]>([[null, null], ['  ', null], ['+44 7700 900123', '+44 7700 900123']])('WhatsApp line for %j', (saved, label) => {
  expect(whatsappLine(pageRow({}, saved))?.label ?? null).toBe(label);
});
