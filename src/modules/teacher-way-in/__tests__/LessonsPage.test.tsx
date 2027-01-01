// @vitest-environment jsdom
/** The private lessons picker in the teacher area: from the details page, a save per screen, errors, reload, Back, old database. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Link, RouterProvider, createBrowserRouter } from 'react-router-dom';

const h = vi.hoisted(() => ({ user: { id: 'u1', email: 'a@b.co' }, loose: vi.fn(), rpc: vi.fn(), answers: {} as Record<string, unknown>, details: {} as Record<string, unknown> }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: h.user, authStatus: 'ready', retryAuth: vi.fn(), signOut: vi.fn() }) }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: h.loose }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: h.rpc } }));
vi.mock('@/components/account/profiles/ProfileSwitcher', () => ({ default: () => null }));
vi.mock('@/modules/dancer-app/shell/DancerBell', () => ({ default: () => null }));

import { flags } from '@/lib/featureFlags';
import TeacherProfilePage from '@/modules/areas/teacher/TeacherProfilePage';
import LessonsPage from '../LessonsPage';
import { LESSONS_DRAFT_KEY } from '../lessonsDraft';
import { createFakeBackend } from '@/modules/dancer-app/api/fakeBackend';
import { makeProfile } from '@/modules/dancer-app/api/fixtures';
import { setFakeBackend } from '@/modules/dancer-app/api/gateRpc';
import type { MyDancerEdit } from '@/modules/dancer-app/api/types';

const PID = 'b1000000-0000-4000-8000-000000000001';
const NEW_KEYS = { offers_private: null, lessons_area: null, travel_miles: null, from_price_gbp: null, beginners_welcome: null, no_partner_needed: null, first_lesson_offer: null, first_lesson_text: null, ask_choice: null, partner_role: null, private_lesson_types: null, private_lesson_locations: null };
const ok = (data: unknown) => ({ data, error: null });
const refused = (message: string) => ({ data: null, error: { message, kind: 'server' } });
const OFFLINE = { data: null, error: { message: 'Failed to fetch', kind: 'network' } };
const sent = (fn: string, arg: string) => h.loose.mock.calls.filter(([n]) => n === fn).map(([, a]) => (a as Record<string, unknown>)[arg]);
const lessons = () => sent('my_teacher_lessons_save_v1', 'p_patch');
const contacts = () => sent('my_profile_finish_save_v2', 'p_payload');
const person = (over: Partial<MyDancerEdit>) => setFakeBackend(createFakeBackend({ profile: makeProfile({ profile_id: PID, whatsapp: '+44 7700 900123', instagram: null, ...over }) }));
const Details = () => <><h1>details page</h1><Link to="/account/t/lessons">to the lessons</Link><TeacherProfilePage /></>;
const open = (path = '/account/t/lessons') => {
  window.history.pushState(null, '', path);
  const router = createBrowserRouter([{ path: '/account/t/lessons', element: <LessonsPage /> }, { path: '/account/t/details', element: <Details /> }]);
  return render(<QueryClientProvider client={new QueryClient()}><RouterProvider router={router} /></QueryClientProvider>);
};
const heading = (name: string) => screen.findByRole('heading', { name });
const tap = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const tick = (name: string) => fireEvent.click(screen.getByRole('checkbox', { name }));
const priceBox = () => screen.findByLabelText(/^From, in pounds/);
const step = () => new URLSearchParams(window.location.search).get('step');
const teacherDancer = (on: boolean) => { (flags as unknown as Record<string, boolean>).teacherDancer = on; };

beforeEach(() => {
  teacherDancer(true);
  sessionStorage.clear(); window.scrollTo = vi.fn() as never;
  h.details = { ...NEW_KEYS };
  h.answers = { my_teacher_lessons_save_v1: ok({ ok: true, changed_keys: [] }), my_profile_finish_save_v2: ok({ profile_id: PID, missing: [], values: {} }) };
  h.loose.mockReset().mockImplementation(async (fn: string) => h.answers[fn] ?? ok([]));
  h.rpc.mockReset().mockImplementation(async (fn: string) => h.answers[fn] ?? ok({ role: 'teacher', person_id: PID, details: h.details }));
  // The details page reads these too; the answers above stay the ones a case changes.
  h.answers.my_dancer_edit_v1 = ok({ profile_id: PID, first_name: 'Ana', avatar_url: null, based_city_id: null, favorite_styles: [] });
  h.answers.my_roles_v1 = ok([{ role: 'teacher', active: true, complete: true }]);
  h.answers.my_profile_progress_v1 = ok({ percent: 50, required_left: 0, publish_ready: true, steps: [], declined: [] });
  person({});
});
afterEach(() => { cleanup(); setFakeBackend(null); teacherDancer(false); });

describe('from the teacher details', () => {
  it('each screen saves its own answers, the saved WhatsApp is reused, and it ends on the details page', async () => {
    open('/account/t/details');
    fireEvent.click(await screen.findByText('to the lessons'));
    await heading('Private lessons?');
    fireEvent.click(screen.getByTestId('private-yes')); tap('Continue');
    await screen.findByRole('checkbox', { name: 'Couple' }); expect(step()).toBe('p1');
    tick('Couple'); tick('Online'); tap('Continue');
    await priceBox(); expect(step()).toBe('p2');
    tap('Continue');
    await heading('How do students ask?');
    expect(screen.queryByTestId('ask-whatsapp-value')).toBeNull();
    fireEvent.click(screen.getByTestId('ask-whatsapp'));
    expect(screen.getByTestId('ask-whatsapp-value').textContent).toBe('+44 7700 900123');
    expect(screen.queryByRole('textbox')).toBeNull();
    tap('Continue');
    await heading('details page');
    expect(lessons()).toEqual([{ offers_private: true }, { private_lesson_types: ['Couple'], private_lesson_locations: ['Online'] }, { ask_choice: 'whatsapp' }]);
    expect(contacts()).toEqual([]);
    expect(sessionStorage.getItem(LESSONS_DRAFT_KEY)).toBeNull();
  });
  // The list of Edit details (areas/shared) says what these screens saved.
  const row = async () => (await screen.findByRole('button', { name: /^Private lessons/ })).textContent;
  it('the list reads the new answers only when the server has them and the switch is on', async () => {
    h.details = { ...NEW_KEYS, offers_private: true, private_lesson_types: ['Solo'] };
    open('/account/t/details');
    expect(await row()).toContain('Not finished');
    cleanup(); h.details = { offers_private: true, private_lesson_types: ['Solo'] };
    open('/account/t/details');
    expect(await row()).toContain('Yes');
    cleanup(); h.details = { ...NEW_KEYS, offers_private: true }; teacherDancer(false);
    open('/account/t/details');
    expect(await row()).toContain('Yes');
  });
  it.each<[string, object, string]>([
    ['nothing yet', {}, 'Not added'],
    ['said no', { offers_private: false }, 'No, not now'],
    ['begun', { offers_private: true, private_lesson_types: ['Couple'] }, 'Not finished'],
    ['all of it', { offers_private: true, private_lesson_types: ['Couple'], private_lesson_locations: ['Online'], ask_choice: 'whatsapp' }, 'Yes'],
  ])('the row says what is saved: %s', async (_, over, want) => {
    h.details = { ...NEW_KEYS, ...over };
    h.answers.my_dancer_edit_v1 = ok({ profile_id: PID, first_name: 'Ana', avatar_url: null, based_city_id: null, favorite_styles: [], whatsapp: '+44 7700 900123' });
    open('/account/t/details');
    expect(await row()).toContain(want);
  });
});

describe('on its own address', () => {
  it('old database: the details page, no error', async () => {
    h.details = { offers_private: true, private_lesson_types: ['Solo'] };
    open();
    await heading('details page');
  });
  it('Back while a save runs: the late answer does not move the person again', async () => {
    let answer: (v: unknown) => void = () => undefined;
    open('/account/t/details');
    fireEvent.click(await screen.findByText('to the lessons'));
    await heading('Private lessons?');
    h.answers.my_teacher_lessons_save_v1 = new Promise((r) => { answer = r; });
    fireEvent.click(screen.getByTestId('private-yes')); tap('Continue');
    await waitFor(() => expect(lessons()).toEqual([{ offers_private: true }]));
    await act(async () => { window.history.back(); await new Promise((r) => setTimeout(r, 30)); });
    await heading('details page');
    await act(async () => { answer(ok({ ok: true, changed_keys: [] })); await new Promise((r) => setTimeout(r, 30)); });
    expect(window.location.pathname).toBe('/account/t/details');
    expect(step()).toBeNull();
  });
  it('"No" is saved and ends there', async () => {
    h.details = { ...NEW_KEYS, offers_private: true };
    open(); await heading('Private lessons?');
    fireEvent.click(screen.getByTestId('private-no')); tap('Continue');
    await heading('details page');
    expect(lessons()).toEqual([{ offers_private: false }]);
  });
  it('a failed save keeps the answers, also after a reload', async () => {
    h.details = { ...NEW_KEYS, offers_private: true, private_lesson_locations: ['Online'] };
    h.answers.my_teacher_lessons_save_v1 = OFFLINE;
    open('/account/t/lessons?step=p2');
    fireEvent.change(await priceBox(), { target: { value: '45' } }); tap('Continue');
    await screen.findByRole('button', { name: 'Try again' });
    cleanup(); open('/account/t/lessons?step=p2');
    expect(((await priceBox()) as HTMLInputElement).value).toBe('45');
    h.answers.my_teacher_lessons_save_v1 = ok({ ok: true, changed_keys: [] }); tap('Continue');
    await heading('How do students ask?');
    expect(lessons()).toEqual([{ from_price_gbp: 45 }, { from_price_gbp: 45 }]);
  });
  it('another account on this phone does not get the answers', async () => {
    sessionStorage.setItem(LESSONS_DRAFT_KEY, JSON.stringify({ uid: 'someone', j: { priv: 'yes' } }));
    open('/account/t/lessons?step=p1');
    await heading('Private lessons?');
  });
  it('a saved number the button cannot open is asked for in a box and saved with the choice', async () => {
    person({ whatsapp: '020 7946 0000' });
    h.details = { ...NEW_KEYS, offers_private: true };
    open('/account/t/lessons?step=p3'); await heading('How do students ask?');
    fireEvent.click(screen.getByTestId('ask-whatsapp'));
    const box = screen.getByLabelText('WhatsApp number for students') as HTMLInputElement;
    expect(box.value).toBe('020 7946 0000');
    tap('Continue'); await screen.findByText(/Type the number with its country code/);
    expect(contacts()).toEqual([]);
    fireEvent.change(box, { target: { value: '+44 7700 900123' } }); tap('Continue');
    await heading('details page');
    expect(contacts()).toEqual([{ whatsapp: '+44 7700 900123' }]);
    expect(lessons()).toEqual([{ ask_choice: 'whatsapp' }]);
  });
  it('the teaching role switched off: says so, with Message us', async () => {
    h.answers.my_teacher_lessons_save_v1 = refused('no_teacher_role');
    open(); await heading('Private lessons?');
    fireEvent.click(screen.getByTestId('private-yes')); tap('Continue');
    await screen.findByText(/Your teacher page is switched off/);
    expect(screen.getByRole('link', { name: /Message us/ }).getAttribute('href')).toContain('wa.me');
  });
  it('Back goes one screen back and keeps the ticks; from the first it goes to the details', async () => {
    h.details = { ...NEW_KEYS, offers_private: true };
    open('/account/t/lessons?step=p1');
    await screen.findByRole('checkbox', { name: 'Couple' }); tick('Couple');
    await act(async () => { tap('Back'); });
    await heading('Private lessons?'); tap('Continue');
    await waitFor(() => expect(screen.getByRole('checkbox', { name: 'Couple' }).getAttribute('aria-checked')).toBe('true'));
    tap('Back'); await heading('Private lessons?'); tap('Back');
    await heading('details page');
  });
  it('no answer from the server: Try again', async () => {
    h.answers.my_role_details_v1 = OFFLINE;
    open(); await screen.findByRole('button', { name: 'Try again' });
    h.answers.my_role_details_v1 = undefined; tap('Try again');
    await heading('Private lessons?');
  });
});
