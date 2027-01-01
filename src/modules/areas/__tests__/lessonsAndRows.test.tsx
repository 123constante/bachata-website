// @vitest-environment jsdom
/** Private lessons as rows of Edit details, what each list row says, and the answers kept over a reload. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

const h = vi.hoisted(() => ({ rpc: vi.fn(), loose: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: (...a: unknown[]) => h.rpc(...a) } }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: (...a: unknown[]) => h.loose(...a) }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1', email: 'me@x.example' }, authStatus: 'ready', isLoading: false, signOut: vi.fn() }) }));
vi.mock('@/modules/dancer-app/shell/DancerBell', () => ({ default: () => null }));

import TeacherProfilePage from '../teacher/TeacherProfilePage';
import { flags } from '@/lib/featureFlags';
import { readRowDraft, writeRowDraft } from '../shared/rowDraft';
import { ROW_GROUPS, rowOf, rowValue, type DetailRow } from '../shared/detailsRows';
import type { Details } from '../shared/roleModel';
import type { Draft } from '../shared/look/words';

const NEW_KEYS: Details = { years_teaching: 6, teaching_styles: ['Bachata'], offers_private: null, private_lesson_types: [], private_lesson_locations: [], private_travel_distance: null, partner_role: null, ask_choice: null, lessons_area: null };
const DONE: Details = { ...NEW_KEYS, offers_private: true, private_lesson_types: ['Couple'], private_lesson_locations: ['Online'], ask_choice: 'whatsapp' };
let details: Details;
let saveAnswer: unknown;
const f = flags as unknown as Record<string, boolean>;
const was = f.teacherDancer;
beforeEach(() => {
  sessionStorage.clear();
  f.teacherDancer = true;
  details = { ...NEW_KEYS };
  saveAnswer = { data: { ok: true, changed_keys: [] }, error: null };
  const answer = async (fn: string) => {
    switch (fn) {
      case 'my_role_details_v1': return { data: { role: 'teacher', person_id: 'p1', details }, error: null };
      case 'my_dancer_edit_v1': return { data: { profile_id: 'p1', first_name: 'Ana', avatar_url: 'https://x.example/a.jpg', based_city_id: 'c1', whatsapp: '+44 7700 900123', favorite_styles: [] }, error: null };
      case 'my_roles_v1': return { data: [{ role: 'teacher', active: true, complete: true }], error: null };
      case 'my_profile_progress_v1': return { data: { percent: 50, required_left: 0, publish_ready: true, steps: [], declined: [] }, error: null };
      case 'my_teacher_lessons_save_v1': return saveAnswer;
      default: return { data: null, error: { message: `unexpected ${fn}` } };
    }
  };
  h.rpc.mockReset().mockImplementation(answer);
  h.loose.mockReset().mockImplementation(answer);
});
afterEach(() => { cleanup(); f.teacherDancer = was; });

const Where = () => <p data-testid="where">{useLocation().pathname}</p>;
const open = (at: string) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[at]}>
      <Routes><Route path="/details/:row?" element={<TeacherProfilePage />} /><Route path="*" element={null} /></Routes>
      <Where />
    </MemoryRouter>
  </QueryClientProvider>,
);
const at = (path: string) => waitFor(() => expect(screen.getByTestId('where').textContent).toBe(path));
const tap = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const save = () => screen.getByTestId('save') as HTMLButtonElement;
const sent = () => [...h.rpc.mock.calls, ...h.loose.mock.calls].filter((c) => c[0] === 'my_teacher_lessons_save_v1').map((c) => Object.values(c[1] as object)[0]);
/** The server holds what was sent, as the real one does. */
const hold = (p: Details) => { details = { ...details, ...p }; };

describe('private lessons, one thing per screen', () => {
  it('Yes, then the three screens; the last one saves Yes with it, and the list says Yes', async () => {
    open('/details');
    fireEvent.click(await screen.findByTestId('row-lessons'));
    tap('Yes, I give private lessons');
    fireEvent.click(await screen.findByTestId('row-who'));
    await at('/details/who');
    tap('Couple'); tap('Online');
    hold({ private_lesson_types: ['Couple'], private_lesson_locations: ['Online'] });
    fireEvent.click(save());
    await at('/details/lessons');
    expect(sent()).toEqual([{ private_lesson_types: ['Couple'], private_lesson_locations: ['Online'] }]);
    fireEvent.click(await screen.findByTestId('row-ask'));
    await at('/details/ask');
    tap('WhatsApp');
    hold({ ask_choice: 'whatsapp', offers_private: true });
    fireEvent.click(save());
    await at('/details/lessons');
    expect(sent()[1]).toEqual({ ask_choice: 'whatsapp', offers_private: true });
    expect(await screen.findByText('Private lessons are on')).toBeTruthy();
    tap('Back');
    await at('/details');
    expect((await screen.findByTestId('row-lessons')).textContent).toContain('Yes');
  });
  it('Yes with a screen not filled in: says which one, and sends nothing', async () => {
    open('/details/lessons');
    await screen.findByTestId('save');
    tap('Yes, I give private lessons');
    fireEvent.click(save());
    expect((await screen.findByTestId('save-error')).textContent).toContain('Fill in Who and where? first.');
    expect(sent()).toEqual([]);
  });
  it('No is saved on its own, with one write for two taps', async () => {
    open('/details/lessons');
    await screen.findByTestId('save');
    tap('No, not now');
    hold({ offers_private: false });
    const b = save();
    fireEvent.click(b); fireEvent.click(b);
    await at('/details');
    expect(sent()).toEqual([{ offers_private: false }]);
    expect((await screen.findByTestId('row-lessons')).textContent).toContain('No, not now');
  });
  it('no signal: says so, keeps the answer, and Save works again', async () => {
    saveAnswer = { data: null, error: { message: 'Failed to fetch' } };
    open('/details/lessons');
    await screen.findByTestId('save');
    tap('No, not now');
    fireEvent.click(save());
    expect((await screen.findByTestId('save-error')).textContent).toContain('Check your connection');
    expect(screen.getByRole('button', { name: 'No, not now' }).getAttribute('aria-pressed')).toBe('true');
    expect(save().disabled).toBe(false);
  });
  it('the teaching role switched off: says so, with Message us', async () => {
    saveAnswer = { data: null, error: { message: 'no_teacher_role' } };
    open('/details/lessons');
    await screen.findByTestId('save');
    tap('No, not now');
    fireEvent.click(save());
    expect((await screen.findByTestId('save-error')).textContent).toContain('Your teacher page is switched off.');
    expect(screen.getByRole('link', { name: 'Message us' })).toBeTruthy();
  });
  it('the part inside the page holds the edit: leaving asks (the page form itself is clean)', async () => {
    open('/details/lessons');
    await screen.findByTestId('save');
    tap('No, not now');
    tap('Back');
    expect(await screen.findByTestId('discard-sheet')).toBeTruthy();
    fireEvent.click(screen.getByTestId('discard-leave'));
    await at('/details');
    expect(sent()).toEqual([]);
  });
  it('a reload keeps the picked answers', async () => {
    open('/details/who');
    await screen.findByTestId('save');
    tap('Couple');
    cleanup();
    open('/details/who');
    await screen.findByTestId('save');
    expect(screen.getByRole('button', { name: 'Couple' }).getAttribute('aria-pressed')).toBe('true');
  });
});

describe('what each list row says', () => {
  const more = { details: NEW_KEYS, picker: true, cityName: 'Leeds', lessonsYes: false, contacts: { whatsapp: '+44 7700 900123', instagram: null } };
  it.each<[DetailRow, 'teacher' | 'dj', Draft, Partial<typeof more>, string, boolean]>([
    ['photo', 'teacher', {}, {}, 'Needed', true],
    ['photo', 'dj', {}, {}, 'Not added', false],
    ['photo', 'teacher', { photo: 'x' }, {}, 'Added', false],
    ['city', 'teacher', { city: 'c1' }, {}, 'Leeds', false],
    ['city', 'teacher', { city: 'c1' }, { cityName: null }, 'Added', false],
    ['city', 'teacher', { city: '' }, {}, 'Needed', true],
    ['styles', 'teacher', { teaching_styles: ['Bachata', 'Salsa'] }, {}, 'Bachata, Salsa', false],
    ['styles', 'teacher', { teaching_styles: [] }, {}, 'Not added', false],
    ['bio', 'dj', { bio: null }, {}, 'Not added', false],
    ['surname', 'dj', { hide_surname: true }, {}, 'Yes', false],
    ['surname', 'dj', { hide_surname: false }, {}, 'No', false],
    ['lessons', 'teacher', {}, {}, 'Not added', false],
    ['lessons', 'teacher', {}, { lessonsYes: true }, 'Not finished', false],
    ['lessons', 'teacher', {}, { details: { ...NEW_KEYS, private_lesson_types: ['Couple'] } }, 'Not finished', false],
    ['lessons', 'teacher', {}, { details: { ...NEW_KEYS, offers_private: false } }, 'No, not now', false],
    ['lessons', 'teacher', {}, { details: { ...NEW_KEYS, offers_private: false }, lessonsYes: true }, 'Not finished', false],
    ['lessons', 'teacher', {}, { details: DONE }, 'Yes', false],
    ['lessons', 'teacher', {}, { details: DONE, contacts: { whatsapp: null, instagram: null } }, 'Not finished', false],
    ['lessons', 'teacher', {}, { details: { offers_private: true }, picker: false }, 'Yes', false],
    ['lessons', 'teacher', {}, { details: {}, picker: false }, 'Not added', false],
  ])('%s (%s) %j %j: %s', (row, role, draft, over, text, need) => {
    expect(rowValue(row, role, draft, { ...more, ...over })).toEqual({ text, need });
  });
  it('an address names a row of its own area only', () => {
    for (const role of ['teacher', 'dj'] as const) for (const r of ROW_GROUPS[role].flat()) expect(rowOf(role, r)).toBe(r);
    expect([rowOf('teacher', 'BIO'), rowOf('teacher', 'dj-name'), rowOf('dj', 'styles'), rowOf('dj', undefined), rowOf('teacher', 'x')]).toEqual(['bio', null, null, null, null]);
  });
});

describe('the answers kept over a reload', () => {
  it('come back to the same person and screen only, and go when told', () => {
    writeRowDraft('u1', 'teacher:bio', { bio: 'a' });
    writeRowDraft('u1', 'teacher:years', { years_teaching: '9' });
    expect(readRowDraft('u1', 'teacher:bio')).toEqual({ bio: 'a' });
    expect(readRowDraft('u1', 'dj:bio')).toBeNull();
    expect(readRowDraft('u2', 'teacher:bio')).toBeNull();
    expect(readRowDraft(undefined, 'teacher:bio')).toBeNull();
    writeRowDraft('u1', 'teacher:bio', null);
    expect([readRowDraft('u1', 'teacher:bio'), readRowDraft('u1', 'teacher:years')]).toEqual([null, { years_teaching: '9' }]);
    writeRowDraft('u1', 'teacher:years', null);
    expect(sessionStorage.length).toBe(0);
  });
  it.each(['nonsense', '{"uid":"u1"}', '{"uid":"u1","slots":null}', '{"uid":"u1","slots":{"teacher:bio":"text"}}'])('a broken store reads as nothing typed: %s', (raw) => {
    sessionStorage.setItem('teach.rows', raw);
    expect(readRowDraft('u1', 'teacher:bio')).toBeNull();
  });
});
