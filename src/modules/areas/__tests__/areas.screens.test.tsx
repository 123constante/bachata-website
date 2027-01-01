// @vitest-environment jsdom
/** B-WEB1 screens: dashboard states, diff-first save, refusal copy, wizard routing, 44px targets (both roles). */
import { RoleSubPage } from '../shared/RoleAreaPage';
import { DEFAULT_AREA_PATHS } from '../shared/paths';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import type { ReactElement } from 'react';

const h = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: (...a: unknown[]) => h.rpc(...a) } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1', email: 'me@x.example' }, authStatus: 'ready', isLoading: false }) }));
vi.mock('@/components/account/profiles/ProfileSwitcher', () => ({ default: () => null }));
vi.mock('@/modules/dancer-app/shell/DancerBell', () => ({ default: () => null }));

import TeacherAreaPage from '../teacher/TeacherAreaPage';
import TeacherProfilePage from '../teacher/TeacherProfilePage';
import DjAreaPage from '../dj/DjAreaPage';
import DjProfilePage from '../dj/DjProfilePage';
import { doYouTeachStep, teacherWizardSteps } from '../teacher/wizardSteps';
import { doYouDjStep } from '../dj/wizardSteps';
import { submitRoleWizardStep } from '../shared/roleWizard';
import { ROLE_ERROR_COPY } from '../shared/errorCopy';
import { ROW_GROUPS } from '../shared/detailsRows';
import { DJ_DETAIL_ROWS, TEACHER_DETAIL_ROWS, type DetailRow } from '@/lib/areaPaths';
import type { Role } from '../shared/fieldRegistry';

const DETAILS: Record<Role, Record<string, unknown>> = {
  teacher: { years_teaching: 6, teaching_styles: ['Sensual'], offers_private: null, private_lesson_types: [], private_lesson_locations: [], private_travel_distance: null, partner_role: null },
  dj: { dj_name: 'DJ Luna', genres: [], soundcloud: null, mixcloud: null, pricing: null },
};
const LINEUP = [
  { series_id: 's2', event_name: 'Later Night', slug: 'later-night', date: '2026-12-05', session_title: 'Beginners class' },
  { series_id: 's1', event_name: 'Sooner Social', slug: null, date: '2026-10-30', session_title: null },
];
type Answer = { data: unknown; error: { message: string } | null } | 'hang';
let answers: Record<string, Answer>;
const ok = (data: unknown): Answer => ({ data, error: null });
const fail = (message: string): Answer => ({ data: null, error: { message } });

beforeEach(() => {
  sessionStorage.clear();
  answers = {};
  h.rpc.mockReset().mockImplementation((fn: string, args: { p_role: Role }) => {
    const a = answers[fn];
    if (a === 'hang') return new Promise(() => {});
    if (a) return Promise.resolve(a);
    if (fn === 'my_role_details_v1') return Promise.resolve(ok({ role: args.p_role, person_id: 'p1', details: DETAILS[args.p_role] }));
    if (fn === 'my_lineup_appearances_v1') return Promise.resolve(ok([]));
    // The photo and city of the dancer profile count in the one measure.
    if (fn === 'my_dancer_edit_v1') return Promise.resolve(ok({ profile_id: 'p1', display_name: 'Ana', avatar_url: 'https://x.example/a.jpg', based_city_id: 'c1' }));
    // The role is held (a not-added role shows the status card instead, F1: areas.notAdded.test.tsx).
    if (fn === 'my_roles_v1') return Promise.resolve(ok(['dancer', 'organiser', 'teacher', 'dj'].map((role) => ({ role, active: true, complete: false }))));
    if (fn === 'my_profile_progress_v1') return Promise.resolve(ok({ percent: 50, required_left: 0, publish_ready: true, steps: [], declined: [] }));
    return Promise.resolve(fail(`Could not find the function public.${fn}`));
  });
});
afterEach(cleanup);

const Where = () => <p data-testid="where">{useLocation().pathname}</p>;
function mount(ui: ReactElement, entry = '/') {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}><MemoryRouter initialEntries={[entry]}>{ui}<Where /></MemoryRouter></QueryClientProvider>);
}
const calls = (fn: string) => h.rpc.mock.calls.filter((c) => c[0] === fn);

const AREAS: [Role, () => ReactElement, string][] = [
  ['teacher', () => <TeacherAreaPage />, '5 left'],
  ['dj', () => <DjAreaPage />, '4 left'],
];
/** The details screens by their address: the list, and one screen per row. */
const Teacher = () => <Routes><Route path="/details/:row?" element={<TeacherProfilePage />} /><Route path="*" element={null} /></Routes>;
const Dj = () => <Routes><Route path="/details/:row?" element={<DjProfilePage />} /><Route path="*" element={null} /></Routes>;
/** role, page, the row with one plain answer, its key, and how to answer it. */
const PROFILES: [Role, () => ReactElement, DetailRow, string, () => void][] = [
  ['teacher', () => <Teacher />, 'dance', 'partner_role', () => fireEvent.click(screen.getByRole('button', { name: 'Both' }))],
  ['dj', () => <Dj />, 'pricing', 'pricing', () => fireEvent.change(screen.getByLabelText('Pricing'), { target: { value: 'Both' } })],
];

const Classes = ({ role }: { role: Role }) => <RoleSubPage role={role} screen="classes" paths={{ ...DEFAULT_AREA_PATHS[role], blocked: { dancerProfile: '/finish-profile', signIn: '/auth' } }} />;

describe.each(AREAS)('%s dashboard', (role, Page, left) => {
  it('loading: the skeleton, no doors; a slow line-up shows its own shimmer', async () => {
    answers.my_role_details_v1 = 'hang';
    answers.my_lineup_appearances_v1 = 'hang';
    mount(<Page />);
    expect(await screen.findByLabelText(/Loading your .* area/)).toBeTruthy();
    expect(screen.queryByTestId('edit')).toBeNull();
    cleanup();
    delete answers.my_role_details_v1;
    mount(<Page />);
    await screen.findByTestId('edit');
    expect(screen.getAllByLabelText('Loading your line-ups').length).toBeGreaterThan(0);
  });
  it('filled details + empty line-up: what is left, My profile, and what to do next', async () => {
    mount(<Page />);
    expect((await screen.findByTestId('measure')).textContent).toBe(left);
    expect(screen.getByTestId('edit').textContent).toContain('My profile');
    // Nothing coming up: one thing to do (send the page, or add what is missing).
    expect(await screen.findByTestId('main')).toBeTruthy();
  });
  it('line-up rows render in server order and open the event page', async () => {
    answers.my_lineup_appearances_v1 = ok(LINEUP);
    mount(<Classes role={role} />);
    const rows = await screen.findAllByTestId('gig');
    // D33: the row with no slug opens nothing.
    expect(rows.map((r) => within(r).queryAllByRole('button').length)).toEqual([2, 0]);
    expect((rows[0]).textContent).toContain('Later Night');
    expect((rows[0]).textContent).toContain('Beginners class');
    expect((rows[1]).textContent).toContain('Sooner Social');
    fireEvent.click(within(rows[0]).getAllByRole('button')[0]);
    expect(screen.getByTestId('where').textContent).toBe('/event/later-night');
  });
  it('error: a missing function shows the calm error state, never a crash; retry re-asks', async () => {
    answers.my_role_details_v1 = fail('Could not find the function public.my_role_details_v1');
    answers.my_lineup_appearances_v1 = fail('Could not find the function public.my_lineup_appearances_v1');
    mount(<Page />);
    expect((await screen.findByTestId('details-error')).textContent).toContain('did not load');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(calls('my_role_details_v1').length).toBe(2));
    await waitFor(() => expect(calls('my_lineup_appearances_v1').length).toBe(2));
  });
  // The drawn home has one plain line for every failed read; the refusal's own sentence is on the details page.
  it('a pinned refusal on load reads as the plain line, never its code', async () => {
    answers.my_role_details_v1 = fail('invalid_role');
    mount(<Page />);
    expect((await screen.findByTestId('details-error')).textContent).toBe('Your page details did not load.');
    expect(document.body.textContent).not.toContain('invalid_role');
  });
  it('asks only for its own role', async () => {
    mount(<Page />);
    await screen.findByTestId('measure');
    expect(h.rpc.mock.calls.filter((c) => !['my_roles_v1', 'my_profile_progress_v1', 'my_dancer_edit_v1'].includes(c[0] as string)).every((c) => (c[1] as { p_role: string }).p_role === role)).toBe(true);
  });
});

describe.each(PROFILES)('%s profile edit', (role, Page, row, key, answer) => {
  it('the list holds every drawn row and calls none of them needed once the photo and city are there', async () => {
    mount(<Page />, '/details');
    await screen.findByTestId('measure');
    const rows = screen.getAllByTestId(/^row-/).map((x) => x.getAttribute('data-testid')!.slice(4));
    expect(rows).toEqual(ROW_GROUPS[role].flat());
    expect(document.querySelectorAll('[data-need]')).toHaveLength(0);
    expect(document.body.textContent).not.toMatch(/optional/i);
  });
  it.each(ROW_GROUPS[role].flat())('%s: one orange button; untouched it is off, says why and sends nothing', async (r) => {
    mount(<Page />, `/details/${r}`);
    const save = (await screen.findByTestId('save')) as HTMLButtonElement;
    expect(document.querySelectorAll('.th-go')).toHaveLength(1);
    expect(save.disabled).toBe(true);
    expect(save.textContent).toBe('Nothing changed yet'); // D109: the short reason, pinned as a literal
    fireEvent.click(save);
    expect(calls('save_my_role_v1')).toHaveLength(0);
    expect(calls('save_my_dancer_profile_v2')).toHaveLength(0);
  });
  it('one changed key sends exactly that key', async () => {
    answers.save_my_role_v1 = ok({ role, person_id: 'p1', changed: true, changed_keys: [key], details: { ...DETAILS[role], [key]: 'Both' } });
    mount(<Page />, `/details/${row}`);
    await screen.findByTestId('save');
    answer();
    fireEvent.click(screen.getByTestId('save'));
    await waitFor(() => expect(calls('save_my_role_v1')).toHaveLength(1));
    expect(calls('save_my_role_v1')[0][1]).toEqual({ p_role: role, p_patch: { [key]: 'Both' } });
    // Back on the list, which says so.
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/details'));
    expect(screen.getByText('Saved')).toBeTruthy();
  });
  it.each(['rate_limited', 'invalid_text', 'not_signed_in'] as const)('server refusal %s shows its sentence', async (code) => {
    answers.save_my_role_v1 = fail(code);
    mount(<Page />, `/details/${row}`);
    await screen.findByTestId('save');
    answer();
    fireEvent.click(screen.getByTestId('save'));
    expect((await screen.findByTestId('save-error')).textContent).toContain(ROLE_ERROR_COPY[code]);
  });
  // A Go live gap link carries ?returnTo= (the event): Back goes there, never to the area page; an off-site one is dropped.
  it.each([
    ['/account/o/events/s1', '/account/o/events/s1'],
    ['//evil.example', null],
    [null, null],
  ])('returnTo %s -> Back to %s', async (rt, to) => {
    mount(<Page />, rt ? `/details?returnTo=${encodeURIComponent(rt)}` : '/details');
    await screen.findByTestId('measure');
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByTestId('where').textContent).toBe(to ?? (role === 'dj' ? '/account/dj' : '/account/t'));
  });
});

it('a value over the limit is refused on the phone, and nothing is sent', async () => {
  mount(<Dj />, '/details/soundcloud');
  fireEvent.change(await screen.findByLabelText('SoundCloud'), { target: { value: 'https://a b' } });
  fireEvent.click(screen.getByTestId('save'));
  expect(await screen.findByText(ROLE_ERROR_COPY.invalid_link)).toBeTruthy();
  expect(calls('save_my_role_v1')).toHaveLength(0);
});

it('list input: add, refuse a duplicate with a reason, remove', async () => {
  mount(<Teacher />, '/details/lessons');
  const input = await screen.findByLabelText('Kinds of private lesson', { selector: 'input' });
  const items = () => screen.queryAllByRole('button', { name: /^Remove / }).map((b) => b.getAttribute('aria-label'));
  fireEvent.change(input, { target: { value: 'Couples' } });
  fireEvent.keyDown(input, { key: 'Enter' });
  fireEvent.change(input, { target: { value: 'couples' } });
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(screen.getByText('couples is already in the list.')).toBeTruthy();
  expect(items()).toEqual(['Remove Couples']);
  fireEvent.change(input, { target: { value: 'Solo' } });
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(items()).toEqual(['Remove Couples', 'Remove Solo']);
  fireEvent.click(screen.getByRole('button', { name: 'Remove Couples' }));
  expect(items()).toEqual(['Remove Solo']);
});

it('styles tick list: add your own, refuse a duplicate with a reason, untick', async () => {
  mount(<Teacher />, '/details/styles');
  const input = await screen.findByLabelText('Add your own style');
  const pressed = () => screen.getByRole('group', { name: 'Dance styles' }).querySelectorAll('[aria-pressed="true"]');
  fireEvent.change(input, { target: { value: 'bachata sensual' } });
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(screen.getByText('bachata sensual is already ticked.')).toBeTruthy();
  expect(pressed()).toHaveLength(1);
  fireEvent.change(input, { target: { value: 'Dominican' } });
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(pressed()).toHaveLength(2);
  fireEvent.click(screen.getByRole('button', { name: 'Bachata sensual' }));
  expect(pressed()).toHaveLength(1);
});

describe('wizard steps', () => {
  it.each([
    [doYouTeachStep, 'teacher', false, true],
    [doYouTeachStep, 'teacher', true, false],
    [doYouDjStep, 'dj', false, true],
  ] as const)('%#: the yes/no step calls set_my_role_declined_v1 (No = declined true)', async (step, role, answer, declined) => {
    answers.set_my_role_declined_v1 = ok({ roles: ['dancer'], declined: [], changed: true });
    await submitRoleWizardStep(step, answer);
    expect(calls('set_my_role_declined_v1')[0][1]).toEqual({ p_role: role, p_declined: declined });
    expect(calls('save_my_role_v1')).toHaveLength(0);
  });
  it('a field step saves exactly its one key', async () => {
    answers.save_my_role_v1 = ok({ role: 'teacher', person_id: 'p1', changed: true, changed_keys: ['years_teaching'], details: DETAILS.teacher });
    await submitRoleWizardStep(teacherWizardSteps[0], 9);
    expect(calls('save_my_role_v1')[0][1]).toEqual({ p_role: 'teacher', p_patch: { years_teaching: 9 } });
  });
  it('a field step offers Skip and refuses a bad value without answering', () => {
    const onAnswer = vi.fn();
    const onSkip = vi.fn();
    const { Component, field } = teacherWizardSteps[0];
    mount(<Component field={field} value={null} required={false} saving={false} error={null} onAnswer={onAnswer} onSkip={onSkip} />);
    fireEvent.change(screen.getByLabelText('Years teaching'), { target: { value: '99' } });
    fireEvent.click(screen.getByTestId('step-continue'));
    expect(onAnswer).not.toHaveBeenCalled();
    expect(screen.getByText(ROLE_ERROR_COPY.invalid_years)).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Years teaching'), { target: { value: '12' } });
    fireEvent.click(screen.getByTestId('step-continue'));
    expect(onAnswer).toHaveBeenCalledWith(12);
    fireEvent.change(screen.getByLabelText('Years teaching'), { target: { value: '' } });
    fireEvent.click(screen.getByTestId('step-skip'));
    expect(onSkip).toHaveBeenCalled();
  });
  it('the yes/no step answers on the tap; unanswered it offers only Skip for now', () => {
    const onAnswer = vi.fn();
    const { Component, field } = doYouDjStep;
    mount(<Component field={field} value={null} required={false} saving={false} error={null} onAnswer={onAnswer} onSkip={vi.fn()} />);
    expect(screen.queryByTestId('step-continue')).toBeNull();
    expect(screen.getByTestId('step-skip').textContent).toBe('Skip for now');
    fireEvent.click(screen.getByRole('button', { name: 'No' }));
    expect(onAnswer).toHaveBeenCalledWith(false);
  });
  it('unlock lines promise nothing but the next questions', () => {
    for (const s of [doYouTeachStep, doYouDjStep]) expect(s.unlockLine).toMatch(/^Yes lets you add your .* details next\. Only .* (is|are) needed before your events can go live\.$/);
  });
});

// jsdom has no layout, so the 44px rule is checked on the size classes every tap target carries.
const TARGET = /(?:^|\s)(?:min-)?h-\[(4[4-9]|[5-9]\d|\d{3})px\]/;
// The drawn home sizes its controls in teacherArea.css, so those heights are read from the file itself.
const CSS = readFileSync('src/modules/areas/shared/look/teacherArea.css', 'utf8');
// Edit details and its one-row screens have their own sizes.
const EDIT_CSS = readFileSync('src/modules/areas/shared/look/editDetails.css', 'utf8');
const HIGH = '[^}]*?[ ;](?:min-)?height: (4[4-9]|[5-9]\\d|\\d{3})px';
const tall = (cls: string) => TARGET.test(cls) || cls.split(/\s+/).some((c) =>
  (/^th3?-/.test(c) && new RegExp(`^(?::where\\(\\.th\\)|\\.th\\[data-look\\]) \\.${c}(?:, [^{]*)? \\{${HIGH}`, 'm').test(CSS))
  || (/^te-/.test(c) && new RegExp(`^\\.th \\.${c} \\{${HIGH}`, 'm').test(EDIT_CSS)));
/** The shared photo uploader writes its sizes on the element. */
const inline = (el: Element) => parseFloat((el as HTMLElement).style.height) >= 44;
/** A list row is sized through its list (.te-rows button). */
const inRows = (el: Element) => !!el.closest('.te-rows') && new RegExp(`^\\.th \\.te-rows button \\{${HIGH}`, 'm').test(EDIT_CSS);
describe.each([
  ['teacher dashboard', () => <TeacherAreaPage />],
  ['dj dashboard', () => <DjAreaPage />],
  ['teacher profile', () => <Teacher />, '/details'],
  ['dj profile', () => <Dj />, '/details'],
  ...TEACHER_DETAIL_ROWS.map((r) => [`teacher profile, ${r}`, () => <Teacher />, `/details/${r}`] as [string, () => ReactElement, string]),
  ...DJ_DETAIL_ROWS.map((r) => [`dj profile, ${r}`, () => <Dj />, `/details/${r}`] as [string, () => ReactElement, string]),
] as [string, () => ReactElement, string?][])('%s: every tap target is at least 44px', (_name, Page, at) => {
  it('buttons, links and inputs', async () => {
    answers.my_lineup_appearances_v1 = ok(LINEUP);
    answers.my_role_details_v1 = ok({ role: _name.startsWith('dj') ? 'dj' : 'teacher', person_id: 'p1', details: _name.startsWith('dj') ? { ...DETAILS.dj, genres: ['Bachata'] } : DETAILS.teacher });
    const { container } = mount(<Page />, at);
    await waitFor(() => expect(container.querySelector('[role="status"]:not([aria-live])')).toBeNull());
    await waitFor(() => expect(container.querySelectorAll('button, a, input, textarea').length).toBeGreaterThan(1));
    const targets = Array.from(container.querySelectorAll('button, a, input:not([hidden]), textarea'));
    expect(targets.length).toBeGreaterThan(1);
    // The cross on a list item is sized through its item (.th-item button).
    expect(CSS).toMatch(/^:where\(\.th\) \.th-item button \{ width: 44px; height: 44px;/m);
    for (const el of targets) expect({ el: el.outerHTML.slice(0, 80), ok: !!el.closest('.th-item') || inRows(el) || inline(el) || tall(el.getAttribute('class') ?? '') }).toMatchObject({ ok: true });
  });
});
