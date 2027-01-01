// @vitest-environment jsdom
/** The teacher and DJ details: a list, one screen per row, one Save each over two stores, every way it can go wrong, and nothing typed is ever lost. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

type User = { id: string; email: string } | null;
const h = vi.hoisted(() => ({ rpc: vi.fn(), signOut: vi.fn(), user: { id: 'u1', email: 'me@x.example' } as { id: string; email: string } | null, authLoading: false }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: (...a: unknown[]) => h.rpc(...a) } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: h.user, authStatus: 'ready', isLoading: h.authLoading, signOut: h.signOut }) }));
vi.mock('@/components/account/profiles/ProfileSwitcher', () => ({ default: () => null }));
vi.mock('@/modules/dancer-app/shell/DancerBell', () => ({ default: () => null }));
// The uploader and the city list have their own suites: stand-ins say what the form is told.
vi.mock('@/components/profile/AvatarUpload', () => ({
  AvatarUpload: ({ onChange, onBusyChange, allowCouple }: { onChange: (url: string) => void; onBusyChange?: (b: boolean) => void; allowCouple?: boolean }) => (
    <div data-testid="stub-photo" data-couple={String(!!allowCouple)}>
      <button type="button" onClick={() => onBusyChange?.(true)}>start upload</button>
      <button type="button" onClick={() => onBusyChange?.(false)}>upload failed</button>
      <button type="button" onClick={() => { onBusyChange?.(false); onChange('https://x.example/new.jpg'); }}>upload done</button>
      <button type="button" onClick={() => onChange('')}>remove photo</button>
    </div>
  ),
}));
vi.mock('@/components/ui/city-picker', () => ({
  CityPicker: ({ onChange, value, anyCity }: { onChange: (id: string) => void; value?: string; anyCity?: boolean }) => (
    <div data-testid="stub-city" data-city={value ?? ''} data-any={String(!!anyCity)}><input aria-label="Your city" /><button type="button" onClick={() => onChange('c2')}>pick Leeds</button></div>
  ),
}));

import TeacherProfilePage from '../teacher/TeacherProfilePage';
import DjProfilePage from '../dj/DjProfilePage';
import DjAreaPage from '../dj/DjAreaPage';
import { flags } from '@/lib/featureFlags';
import { ROLE_ERROR_COPY, roleErrorMessage } from '../shared/errorCopy';
import type { DetailRow } from '@/lib/areaPaths';
import { refusalFor } from '../teacher/finish/finishModel';
import type { Role } from '../shared/fieldRegistry';

const DETAILS: Record<Role, Record<string, unknown>> = {
  teacher: { years_teaching: 6, teaching_styles: ['Bachata sensual'], offers_private: null, private_lesson_types: [], private_lesson_locations: [], private_travel_distance: null, partner_role: null },
  dj: { dj_name: 'DJ Luna', genres: ['Bachata'], soundcloud: null, mixcloud: null, pricing: null },
};
const DANCER = {
  profile_id: 'p1', display_name: 'Ana Ray', first_name: 'Ana', surname: 'Ray', hide_surname_publicly: false, avatar_url: 'https://x.example/a.jpg', based_city_id: 'c1',
  bio: 'I teach', instagram: null, website_url: null, whatsapp: null, show_whatsapp_publicly: false, favorite_styles: [],
};
type Res = { data: unknown; error: { message: string; details?: string } | null };
const ok = (data: unknown): Res => ({ data, error: null });
const fail = (message: string, details?: string): Res => ({ data: null, error: { message, details } });
type Answer = Res | Promise<Res>;

let answers: Record<string, Answer | undefined>;
let dancer: Record<string, unknown>;
let details: Record<Role, Record<string, unknown>>;
let held: Role[];

beforeEach(() => {
  sessionStorage.clear();
  h.user = { id: 'u1', email: 'me@x.example' };
  h.authLoading = false;
  h.signOut.mockReset().mockResolvedValue('signed-out');
  answers = {};
  dancer = { ...DANCER };
  details = { teacher: { ...DETAILS.teacher }, dj: { ...DETAILS.dj } };
  held = ['teacher', 'dj'];
  h.rpc.mockReset().mockImplementation(async (fn: string, args: { p_role: Role; p_patch: Record<string, unknown>; p_payload: Record<string, unknown> }) => {
    const a = answers[fn];
    if (a) return a;
    switch (fn) {
      case 'my_role_details_v1': return ok({ role: args.p_role, person_id: 'p1', details: details[args.p_role] });
      case 'my_dancer_edit_v1': return ok({ ...dancer });
      case 'my_roles_v1': return ok(['dancer', 'organiser', 'teacher', 'dj'].map((role) => ({ role, active: held.includes(role as Role), complete: false })));
      case 'my_profile_progress_v1': return ok({ percent: 50, required_left: 0, publish_ready: true, steps: [], declined: [] });
      case 'save_my_role_v1':
        details[args.p_role] = { ...details[args.p_role], ...args.p_patch };
        return ok({ role: args.p_role, person_id: 'p1', changed: true, changed_keys: Object.keys(args.p_patch), details: details[args.p_role] });
      case 'save_my_dancer_profile_v2':
        dancer = { ...dancer, ...args.p_payload };
        return ok({ ...dancer });
      default: return fail(`Could not find the function public.${fn}`);
    }
  });
});
afterEach(cleanup);

const Where = () => { const l = useLocation(); return <p data-testid="where">{l.pathname}{l.search}</p>; };
const app = (role: Role, qc: QueryClient, at: string, home: ReactNode = null) => (
  <QueryClientProvider client={qc}>
    <MemoryRouter initialEntries={[at]}>
      <Routes>
        <Route path="/details/:row?" element={role === 'dj' ? <DjProfilePage /> : <TeacherProfilePage />} />
        <Route path="/account/dj" element={home} />
        <Route path="*" element={null} />
      </Routes>
      <Where />
    </MemoryRouter>
  </QueryClientProvider>
);
function mount(role: Role = 'teacher', at = '/details') {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(app(role, qc, at));
  return { again: () => view.rerender(app(role, qc, at)), qc };
}
/** One row's own screen, by its address. */
const open = async (row: DetailRow, role: Role = 'teacher') => { const v = mount(role, `/details/${row}`); await screen.findByTestId('save'); return v; };
/** The list. */
const openList = async (role: Role = 'teacher', at?: string) => { const v = mount(role, at); await screen.findByTestId('measure'); return v; };
/** From the list to a row, the way a person gets there. */
const go = async (row: DetailRow) => { fireEvent.click(await screen.findByTestId(`row-${row}`)); await screen.findByTestId('row-editor'); };
const sent = (fn: 'save_my_role_v1' | 'save_my_dancer_profile_v2') => h.rpc.mock.calls.filter((c) => c[0] === fn).map((c) => (fn === 'save_my_role_v1' ? c[1].p_patch : c[1].p_payload));
const box = (key: string) => screen.getByTestId(`in-${key}`) as HTMLInputElement;
const type = (key: string, value: string) => fireEvent.change(box(key), { target: { value } });
const saveBtn = () => screen.getByTestId('save') as HTMLButtonElement;
const press = () => fireEvent.click(saveBtn());
const tap = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const picked = (name: string) => screen.getByRole('button', { name }).getAttribute('aria-pressed') === 'true';
const where = () => screen.getByTestId('where').textContent;
const rowText = (row: DetailRow) => screen.getByTestId(`row-${row}`).querySelector('em')?.textContent;
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
const savedToast = () => screen.queryAllByRole('status').some((r) => r.textContent === 'Saved');
/** A save goes back to the list, which says so. */
const backOnList = async () => { await waitFor(() => expect(where()).toBe('/details')); await waitFor(() => expect(savedToast()).toBe(true)); };
const pageTag = () => within(screen.getByTestId('teacher-details')).queryByText(/^(Live|Hidden)$/)?.textContent ?? null;
const pickerOn = (run: () => Promise<void>) => async () => {
  const f = flags as unknown as Record<string, boolean>;
  const was = f.teacherDancer;
  f.teacherDancer = true;
  try { await run(); } finally { f.teacherDancer = was; }
};

describe('one Save, two stores', () => {
  it('each row sends only its own change to its own store, says Saved, and then has nothing to send', async () => {
    await openList();
    await go('bio');
    expect(saveBtn().disabled).toBe(true);
    expect(saveBtn().textContent).toBe('Nothing changed yet');
    type('bio', 'I teach in Leeds');
    press();
    await backOnList();
    expect(sent('save_my_dancer_profile_v2')).toEqual([{ bio: 'I teach in Leeds' }]);
    expect(sent('save_my_role_v1')).toEqual([]);
    await go('dance');
    tap('Both');
    press();
    await backOnList();
    expect(sent('save_my_role_v1')).toEqual([{ partner_role: 'Both' }]);
    expect(rowText('dance')).toBe('Both');
    await go('bio');
    expect(box('bio').value).toBe('I teach in Leeds');
    expect(saveBtn().disabled).toBe(true);
    type('bio', 'New');
    press();
    await waitFor(() => expect(sent('save_my_dancer_profile_v2')).toHaveLength(2));
    expect(sent('save_my_dancer_profile_v2')[1]).toEqual({ bio: 'New' });
    expect(sent('save_my_role_v1')).toHaveLength(1);
  });
  it('typing something and putting it back sends nothing', async () => {
    await open('bio');
    type('bio', 'x');
    expect(saveBtn().disabled).toBe(false);
    type('bio', 'I teach');
    expect(saveBtn().disabled).toBe(true);
    press();
    await settle();
    expect(sent('save_my_dancer_profile_v2')).toEqual([]);
  });
  it('a double tap saves once; the button is busy while it runs', async () => {
    let done!: (r: Res) => void;
    answers.save_my_role_v1 = new Promise<Res>((r) => { done = r; });
    await open('dance');
    tap('Both');
    press();
    press();
    await waitFor(() => expect(saveBtn().textContent).toBe('Saving\u2026'));
    expect(saveBtn().disabled).toBe(true);
    await act(async () => { done(ok({ role: 'teacher', person_id: 'p1', changed: true, changed_keys: ['partner_role'], details: { ...DETAILS.teacher, partner_role: 'Both' } })); });
    await backOnList();
    expect(sent('save_my_role_v1')).toHaveLength(1);
  });
  it('what is typed while a save runs stays on the screen, and still counts as not saved', async () => {
    let done!: (r: Res) => void;
    answers.save_my_role_v1 = new Promise<Res>((r) => { done = r; });
    await open('dance');
    tap('Both');
    press();
    await waitFor(() => expect(sent('save_my_role_v1')).toHaveLength(1));
    tap('Leader');
    await act(async () => { done(ok({ role: 'teacher', person_id: 'p1', changed: true, changed_keys: ['partner_role'], details: { ...DETAILS.teacher, partner_role: 'Both' } })); });
    await settle();
    expect(where()).toBe('/details/dance');
    expect([picked('Leader'), picked('Both')]).toEqual([true, false]);
    expect(saveBtn().disabled).toBe(false);
    answers.save_my_role_v1 = undefined;
    press();
    await backOnList();
    expect(sent('save_my_role_v1')).toEqual([{ partner_role: 'Both' }, { partner_role: 'Leader' }]);
  });
  it('text typed in a list box and never added is saved too', async () => {
    await open('music', 'dj');
    type('genres', ' Kizomba ');
    press();
    await waitFor(() => expect(sent('save_my_role_v1')).toEqual([{ genres: ['Bachata', 'Kizomba'] }]));
    await backOnList();
    await go('music');
    expect(box('genres').value).toBe('');
  });
  it.each([['styles', 'teacher', 'Bachata sensual', 'teaching_styles', 'Tick at least one style.'], ['music', 'dj', 'Remove Bachata', 'genres', 'Add the music you play.']] as const)('%s emptied: refused as drawn, nothing is sent', async (row, role, button, key, said) => {
    await open(row, role);
    tap(button);
    press();
    expect((await screen.findByTestId(`err-${key}`)).textContent).toBe(said);
    expect(sent('save_my_role_v1')).toEqual([]);
    expect(where()).toBe(`/details/${row}`);
  });
});

describe('when a save fails', () => {
  it('the dancer store refuses: the field is marked and keeps its text; a fix clears it and only that row is sent again', async () => {
    answers.save_my_dancer_profile_v2 = fail('invalid_url', 'website_url');
    await open('website');
    type('website', 'https://nope.example');
    press();
    const error = await screen.findByTestId('save-error');
    expect(error.textContent).toContain('Check the answer marked above, then save again. Everything you typed is kept.');
    expect(screen.getByTestId('err-website').textContent).toBe('Start your website with https://');
    await waitFor(() => expect(document.activeElement).toBe(box('website')));
    expect(box('website').value).toBe('https://nope.example');
    expect(savedToast()).toBe(false);
    expect(where()).toBe('/details/website');
    answers.save_my_dancer_profile_v2 = undefined;
    type('website', 'https://ana.example');
    expect(screen.queryByTestId('err-website')).toBeNull();
    expect(screen.queryByTestId('save-error')).toBeNull();
    press();
    await backOnList();
    expect(sent('save_my_dancer_profile_v2').at(-1)).toEqual({ website_url: 'https://ana.example' });
    expect(sent('save_my_role_v1')).toEqual([]);
  });
  it('the role store fails: an earlier row stays saved, and Save again sends only this one', async () => {
    await openList();
    await go('bio');
    type('bio', 'Hello');
    press();
    await backOnList();
    answers.save_my_role_v1 = fail('rate_limited');
    await go('dance');
    tap('Both');
    press();
    const error = await screen.findByTestId('save-error');
    expect(error.textContent).toBe(ROLE_ERROR_COPY.rate_limited);
    expect(picked('Both')).toBe(true);
    answers.save_my_role_v1 = undefined;
    press();
    await backOnList();
    expect(sent('save_my_dancer_profile_v2')).toHaveLength(1);
    expect(sent('save_my_role_v1').at(-1)).toEqual({ partner_role: 'Both' });
  });
  it.each([
    ['bio', 'We could not reach the server. Check your connection and try again. Everything you typed is kept.'],
    ['dance', roleErrorMessage(new Error('Failed to fetch'))],
  ] as const)('no signal on %s: one plain message, what was typed is kept, Save works again', async (row, said) => {
    answers.save_my_dancer_profile_v2 = fail('Failed to fetch');
    answers.save_my_role_v1 = fail('Failed to fetch');
    await open(row);
    if (row === 'bio') type('bio', 'Hello');
    else tap('Both');
    press();
    expect((await screen.findByTestId('save-error')).textContent).toBe(said);
    expect(said).toContain('Check your connection');
    expect(row === 'bio' ? box('bio').value === 'Hello' : picked('Both')).toBe(true);
    expect(saveBtn().disabled).toBe(false);
  });
  it.each([
    ['bio', 'bio', 'x'.repeat(281), 'Your bio is 281 characters. Shorten it to 280 or fewer.', 'short'],
    ['years', 'years_teaching', '99', ROLE_ERROR_COPY.invalid_years, '9'],
  ] as const)('a bad answer on %s is caught before anything is sent, gets the cursor, and the message goes once it is changed', async (row, key, bad, said, good) => {
    await open(row);
    type(key, bad);
    press();
    expect((await screen.findByTestId(`err-${key}`)).textContent).toBe(said);
    await waitFor(() => expect(document.activeElement).toBe(box(key)));
    expect(sent('save_my_role_v1')).toEqual([]);
    expect(sent('save_my_dancer_profile_v2')).toEqual([]);
    type(key, good);
    expect(screen.queryByTestId(`err-${key}`)).toBeNull();
  });
});

describe('the red box goes when it is no longer true', () => {
  const refused = async () => {
    answers.save_my_dancer_profile_v2 = fail('boom');
    await open('bio');
    type('bio', 'Hello');
    press();
    await screen.findByTestId('save-error');
  };
  it('changing the detail that failed clears it', async () => {
    await refused();
    type('bio', 'Hello again');
    expect(screen.queryByTestId('save-error')).toBeNull();
  });
  it('putting it back clears it', async () => {
    await refused();
    type('bio', 'I teach');
    expect(screen.queryByTestId('save-error')).toBeNull();
    expect(saveBtn().disabled).toBe(true);
  });
  it('nothing else does: it stays until the detail is changed', async () => {
    await refused();
    fireEvent.click(screen.getByTestId('back'));
    fireEvent.click(await screen.findByTestId('discard-keep'));
    expect(screen.getByTestId('save-error')).toBeTruthy();
    expect(box('bio').value).toBe('Hello');
  });
  it('typing the box again clears a refused number and its message', async () => {
    dancer = { ...dancer, whatsapp: '+44 7700 900123' };
    answers.save_my_dancer_profile_v2 = fail('invalid_phone');
    await open('whatsapp');
    type('whatsapp', '+44 7700 900999');
    press();
    await screen.findByTestId('save-error');
    type('whatsapp', '+44 7700 900123');
    expect(screen.queryByTestId('save-error')).toBeNull();
    expect(screen.queryByTestId('err-whatsapp')).toBeNull();
  });
});

describe('a clear mistake is marked before anything is sent', () => {
  it.each([
    ['instagram', 'not a name!', refusalFor('invalid_handle').text],
    ['website', 'nope', refusalFor('invalid_url', 'website_url').text],
    ['whatsapp', '12345', 'Use the number with its country code, like +44 7700 900123.'],
  ] as const)('%s', async (key, bad, said) => {
    await open(key);
    type(key, bad);
    press();
    expect((await screen.findByTestId(`err-${key}`)).textContent).toBe(said);
    expect(sent('save_my_dancer_profile_v2')).toEqual([]);
    expect(box(key).value).toBe(bad);
  });
});

describe('a role chosen and not saved yet: Save works with nothing changed', () => {
  const chosen = (role: Role) => {
    held = [];
    answers.my_profile_progress_v1 = ok({ percent: 50, required_left: 0, publish_ready: true, declined: [], steps: [{ area: role, field: 'x', required: false, done: false }] });
  };
  const ADD_ONE = 'Add one DJ detail, such as your DJ name, to show your page';
  const ensured = () => h.rpc.mock.calls.filter((c) => c[0] === 'ensure_my_teaching_role_v1').length;
  const status = (s: string) => { answers.ensure_my_teaching_role_v1 = ok({ ok: true, status: s }); };

  it('teacher: switches the role on, then says Saved and Live; nothing else is sent', async () => {
    chosen('teacher');
    status('created');
    await open('city');
    expect(saveBtn().disabled).toBe(false);
    expect(saveBtn().textContent).toBe('Save and show my page');
    const e = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(e);
    expect(e.defaultPrevented).toBe(false);
    held = ['teacher'];
    press();
    await backOnList();
    expect(ensured()).toBe(1);
    expect(pageTag()).toBe('Live');
    expect([...sent('save_my_role_v1'), ...sent('save_my_dancer_profile_v2')]).toEqual([]);
    await go('city');
    expect(saveBtn().disabled).toBe(true);
  });
  it.each<[string, string, RegExp, 'Message us' | null]>([
    ['exists but still off = an admin switched it off', 'exists', /switched off/, 'Message us'],
    ['possible duplicate', 'possible_duplicate', /already be listed as a teacher/, 'Message us'],
    ['not a teacher', 'not_teacher', /could not switch your teacher page on/, 'Message us'],
    ['created but still off', 'created', /not on yet/, null],
  ])('teacher, %s: a plain message, never Saved', async (_n, s, said, link) => {
    chosen('teacher');
    status(s);
    await open('city');
    press();
    const error = await screen.findByTestId('save-error');
    expect(error.textContent).toMatch(said);
    expect(!!within(error).queryByRole('link', { name: 'Message us' })).toBe(link !== null);
    expect(savedToast()).toBe(false);
    expect(saveBtn().disabled).toBe(false);
  });
  it('teacher, no photo and no city: the list marks both, no Save promises to show the page, and nothing is asked', async () => {
    chosen('teacher');
    status('incomplete');
    dancer = { ...dancer, avatar_url: null, based_city_id: null };
    await openList();
    expect([rowText('photo'), rowText('city')]).toEqual(['Needed', 'Needed']);
    expect(screen.getByTestId('hidden-line').textContent).toBe('Needed before your page is live');
    await go('bio');
    expect([saveBtn().textContent, saveBtn().disabled]).toEqual(['Nothing changed yet', true]);
    type('bio', 'My first bio');
    expect(saveBtn().textContent).toBe('Save');
    press();
    await backOnList();
    expect(pageTag()).toBe('Hidden');
    expect(ensured()).toBe(0);
  });
  it('teacher, photo and city are there but the profile is not finished: the way to finish it', async () => {
    chosen('teacher');
    status('incomplete');
    await open('city');
    press();
    fireEvent.click(within(await screen.findByTestId('save-error')).getByRole('button', { name: 'Finish your dancer profile' }));
    expect(where()).toBe('/finish-profile');
  });
  it('teacher, no signal: says it is not on yet, never Saved', async () => {
    chosen('teacher');
    answers.ensure_my_teaching_role_v1 = fail('Failed to fetch');
    await open('city');
    press();
    expect((await screen.findByTestId('save-error', {}, { timeout: 4000 })).textContent).toMatch(/not on yet/);
    expect(savedToast()).toBe(false);
  });
  it('teacher, the sign-in ran out: says so and offers Sign in', async () => {
    chosen('teacher');
    await open('city');
    answers.ensure_my_teaching_role_v1 = fail('JWT expired');
    answers.my_roles_v1 = fail('JWT expired');
    press();
    const error = await screen.findByTestId('save-error', {}, { timeout: 4000 });
    expect(error.textContent).toContain('You are signed out.');
    expect(within(error).getByRole('button', { name: 'Sign in' })).toBeTruthy();
  });
  it('teacher, only the bio saved and the server switched the role on: live at once, no second call', async () => {
    chosen('teacher');
    await openList();
    expect(pageTag()).toBe('Hidden');
    await go('bio');
    type('bio', 'My first bio');
    held = ['teacher'];
    press();
    await backOnList();
    expect(pageTag()).toBe('Live');
    expect(ensured()).toBe(0);
  });
  it('teacher, only the bio saved and the role still off: switches it on too', async () => {
    chosen('teacher');
    status('possible_duplicate');
    await open('bio');
    type('bio', 'My first bio');
    press();
    const error = await screen.findByTestId('save-error');
    expect(error.textContent).toContain('Saved: Short bio.');
    expect(error.textContent).toContain('already be listed');
    expect(box('bio').value).toBe('My first bio');
    expect(savedToast()).toBe(false);
  });
  it('DJ, only the bio saved: the roles are read again, so the header is true at once', async () => {
    chosen('dj');
    await open('bio', 'dj');
    type('bio', 'My first bio');
    held = ['dj'];
    press();
    await backOnList();
    await waitFor(() => expect(pageTag()).toBe('Live'));
  });
  it('DJ: the list says what to add; an untouched Save is off and sends nothing; a real detail then saves', async () => {
    chosen('dj');
    details.dj = { ...details.dj, dj_name: null };
    await openList('dj');
    expect(screen.getByTestId('hidden-line').textContent).toBe(ADD_ONE);
    await go('pricing');
    expect([saveBtn().textContent, saveBtn().disabled]).toEqual(['Nothing changed yet', true]);
    press();
    await settle();
    expect([...sent('save_my_role_v1'), ...sent('save_my_dancer_profile_v2')]).toEqual([]);
    type('pricing', 'From 100');
    expect(saveBtn().textContent).toBe('Save and show my page');
    held = ['dj'];
    press();
    await backOnList();
    expect(sent('save_my_role_v1')).toEqual([{ pricing: 'From 100' }]);
    expect(pageTag()).toBe('Live');
  });
  it('DJ with a DJ name already there: the filled box alone saves nothing, a change does', async () => {
    chosen('dj');
    await open('dj-name', 'dj');
    expect(box('dj_name').value).toBe('DJ Luna');
    expect(saveBtn().disabled).toBe(true);
    type('dj_name', 'DJ Sol');
    expect([saveBtn().textContent, saveBtn().disabled]).toEqual(['Save and show my page', false]);
  });
  it('DJ, only the bio saved and the page still off: the bio is saved, and the list says what switches the page on', async () => {
    chosen('dj');
    details.dj = { ...details.dj, dj_name: null };
    await open('bio', 'dj');
    type('bio', 'My first bio');
    expect(saveBtn().textContent).toBe('Save');
    press();
    await backOnList();
    expect(pageTag()).toBe('Hidden');
    expect(screen.getByTestId('hidden-line').textContent).toBe(ADD_ONE);
    expect(sent('save_my_dancer_profile_v2')).toEqual([{ bio: 'My first bio' }]);
  });
  it('DJ, first detail saved: Save stays shut until the page is known to be on', async () => {
    chosen('dj');
    await open('pricing', 'dj');
    let late!: (r: Res) => void;
    answers.my_roles_v1 = new Promise<Res>((r) => { late = r; });
    type('pricing', 'From 100');
    press();
    await waitFor(() => expect(sent('save_my_role_v1')).toHaveLength(1));
    await settle();
    expect(saveBtn().disabled).toBe(true);
    expect(savedToast()).toBe(false);
    await act(async () => { late(ok([{ role: 'dj', active: true, complete: false }])); });
    await backOnList();
    expect(pageTag()).toBe('Live');
    await go('pricing');
    expect(saveBtn().disabled).toBe(true);
  });
  it('DJ, first detail saved but the roles cannot be read again: Saved, no error', async () => {
    chosen('dj');
    await open('pricing', 'dj');
    answers.my_roles_v1 = fail('Failed to fetch');
    type('pricing', 'From 100');
    press();
    await backOnList();
    expect(screen.queryByTestId('save-error')).toBeNull();
    await go('pricing');
    expect(saveBtn().disabled).toBe(true);
  });
  it.each(['teacher', 'dj'] as const)('%s, a detail saved but an admin switched the page off: says so, never a plain Saved', async (role) => {
    chosen(role);
    await open(role === 'dj' ? 'pricing' : 'dance', role);
    if (role === 'dj') type('pricing', 'Both');
    else tap('Both');
    press();
    const error = await screen.findByTestId('save-error');
    expect(error.textContent).toContain('Saved: ');
    expect(error.textContent).toContain(`Your ${role === 'dj' ? 'DJ' : 'teacher'} page is switched off.`);
    expect(within(error).getByRole('link', { name: 'Message us' })).toBeTruthy();
    expect(savedToast()).toBe(false);
  });
  it('teacher, the answer to switching on is lost but the page is on: Saved, no error', async () => {
    chosen('teacher');
    answers.ensure_my_teaching_role_v1 = fail('Failed to fetch');
    await open('city');
    held = ['teacher'];
    press();
    await waitFor(() => expect(savedToast()).toBe(true), { timeout: 4000 });
    expect(ensured()).toBeGreaterThan(0);
    expect(screen.queryByTestId('save-error')).toBeNull();
    expect(pageTag()).toBe('Live');
  });
});

describe('the six situations', () => {
  it.each(['/details', '/details/bio'])('signed out at %s: one state, one action that comes straight back; nothing is read', async (at) => {
    h.user = null;
    mount('teacher', `${at}?returnTo=%2Faccount%2Fo`);
    const card = await screen.findByTestId('blocked');
    expect(card.textContent).toContain('You are signed out');
    expect(h.rpc.mock.calls.filter((c) => c[0] !== 'my_profile_progress_v1')).toEqual([]);
    fireEvent.click(within(card).getByRole('button', { name: 'Sign in' }));
    const to = new URL(where()!, 'https://x.example');
    expect([to.pathname, to.searchParams.get('returnTo')]).toEqual(['/auth', `${at}?returnTo=%2Faccount%2Fo`]);
  });
  it('signed out while saving: a plain message, the answer is kept', async () => {
    answers.save_my_role_v1 = fail('not_signed_in');
    await open('dance');
    tap('Both');
    press();
    expect((await screen.findByTestId('save-error')).textContent).toContain('You are signed out. Sign in again. Everything you typed is kept.');
    expect(picked('Both')).toBe(true);
  });
  it('the sign-in ran out (JWT expired): says so, Sign in signs out first, and the typed text comes back with no Discard sheet', async () => {
    answers.save_my_dancer_profile_v2 = fail('JWT expired');
    const v = await open('bio');
    type('bio', 'Typed before');
    press();
    const error = await screen.findByTestId('save-error');
    expect(error.textContent).toContain('You are signed out. Sign in again. Everything you typed is kept.');
    // The link in the email opens a new page, without what was typed: say to use the code.
    expect(error.textContent).toContain('Use the code we email you, not the link.');
    // Another change does not hide the way back in.
    type('bio', 'Typed before and after');
    // Signing out clears this tab's storage too.
    h.signOut.mockImplementation(async () => { h.user = null; sessionStorage.clear(); v.qc.clear(); v.again(); return 'signed-out'; });
    fireEvent.click(within(screen.getByTestId('save-error')).getByRole('button', { name: 'Sign in' }));
    await screen.findByTestId('blocked');
    expect(screen.queryByTestId('discard-sheet')).toBeNull();
    expect(h.signOut).toHaveBeenCalledTimes(1);
    answers = {};
    h.user = { id: 'u1', email: 'me@x.example' };
    v.again();
    await screen.findByTestId('save');
    expect(box('bio').value).toBe('Typed before and after');
    press();
    await waitFor(() => expect(sent('save_my_dancer_profile_v2').at(-1)).toEqual({ bio: 'Typed before and after' }));
  });
  it('Sign in that cannot sign out (no signal): says so, the answer and the button stay', async () => {
    answers.save_my_role_v1 = fail('JWT expired');
    await open('dance');
    tap('Both');
    press();
    await screen.findByTestId('save-error');
    h.signOut.mockResolvedValue('failed');
    fireEvent.click(within(screen.getByTestId('save-error')).getByRole('button', { name: 'Sign in' }));
    await waitFor(() => expect(screen.getByTestId('save-error').textContent).toMatch(/Check your connection.*Use the code we email you, not the link\./));
    expect(within(screen.getByTestId('save-error')).getByRole('button', { name: 'Sign in' })).toBeTruthy();
    expect(picked('Both')).toBe(true);
  });
  it.each([
    ['bio', 'bio', 'Half a sentence', 'Half a sentence', 'save_my_dancer_profile_v2', { bio: 'Half a sentence' }],
    ['music', 'genres', 'Kizomba', '', 'save_my_role_v1', { genres: ['Bachata', 'Kizomba'] }],
  ] as const)('the sign-in ends while typing on %s: the same person gets it back; another person never does', async (row, key, typed, shown, fn, patch) => {
    const v = await open(row, 'dj');
    type(key, typed);
    const swap = async (u: User) => { h.user = u; v.again(); await settle(); };
    await swap(null);
    expect(screen.getByTestId('blocked')).toBeTruthy();
    await swap({ id: 'u1', email: 'me@x.example' });
    await screen.findByTestId('save');
    // Text in a list box comes back as an item.
    expect(box(key).value).toBe(shown);
    expect(screen.getByTestId('save-error').textContent).toContain('What you typed is still here');
    press();
    await waitFor(() => expect(sent(fn)).toEqual([patch]));
    await backOnList();
    await go(row);
    type(key, 'Mine again');
    await swap({ id: 'u2', email: 'other@x.example' });
    await screen.findByTestId('save');
    expect(box(key).value).not.toBe('Mine again');
    expect(screen.queryByText('Mine again')).toBeNull();
  });
  it('a reload gives back what was typed on this row, to this person only; a saved row starts clean', async () => {
    await open('bio');
    type('bio', 'Before the reload');
    cleanup();
    await open('bio');
    expect(box('bio').value).toBe('Before the reload');
    expect(saveBtn().disabled).toBe(false);
    cleanup();
    await open('website');
    expect(box('website').value).toBe('');
    cleanup();
    h.user = { id: 'u2', email: 'other@x.example' };
    await open('bio');
    expect(box('bio').value).toBe('I teach');
  });
  it.each(['my_role_details_v1', 'my_dancer_edit_v1'])('no signal on %s: an error with Try again, never an empty form', async (fn) => {
    answers[fn] = fail('Failed to fetch');
    mount('teacher', '/details/bio');
    const card = await screen.findByTestId('error');
    expect(card.textContent).toContain('Your details did not load');
    expect(screen.queryByTestId('save')).toBeNull();
    answers[fn] = undefined;
    fireEvent.click(within(card).getByRole('button', { name: 'Try again' }));
    await screen.findByTestId('save');
    expect(box('bio').value).toBe('I teach');
  });
  it.each(['my_role_details_v1', 'my_dancer_edit_v1'])('no signal on %s: the list shows the error too, no row, no Live', async (fn) => {
    answers[fn] = fail('Failed to fetch');
    mount();
    expect((await screen.findByTestId('error')).textContent).toContain('Your details did not load');
    expect(screen.queryByTestId('row-bio')).toBeNull();
    expect(pageTag()).toBeNull();
  });
  it.each(['/details', '/details/bio'])('still loading at %s: the shimmer, nothing to fill in', async (at) => {
    for (const fn of ['my_role_details_v1', 'my_dancer_edit_v1']) {
      answers = { [fn]: new Promise<Res>(() => {}) };
      mount('teacher', at);
      expect(await screen.findByLabelText('Loading your Teacher details')).toBeTruthy();
      await settle();
      expect(screen.queryByTestId('save')).toBeNull();
      expect(screen.queryByTestId('row-bio')).toBeNull();
      cleanup();
    }
  });
  it('the sign-in is still being checked: the shimmer, not "signed out"', async () => {
    h.user = null;
    h.authLoading = true;
    mount();
    expect(await screen.findByLabelText('Loading your Teacher details')).toBeTruthy();
    expect(screen.queryByTestId('blocked')).toBeNull();
  });
  it('Back and a reload ask first when something is typed; Keep editing keeps it, Discard leaves', async () => {
    await openList();
    await go('bio');
    type('bio', 'Typed');
    const e = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(e);
    expect(e.defaultPrevented).toBe(true);
    fireEvent.click(screen.getByTestId('back'));
    fireEvent.click(await screen.findByTestId('discard-keep'));
    expect(box('bio').value).toBe('Typed');
    expect(where()).toBe('/details/bio');
    fireEvent.click(screen.getByTestId('back'));
    fireEvent.click(await screen.findByTestId('discard-leave'));
    await waitFor(() => expect(where()).toBe('/details'));
    expect(sent('save_my_dancer_profile_v2')).toEqual([]);
    expect(savedToast()).toBe(false);
  });
  it('Private lessons asks before it lets a picked answer go', pickerOn(async () => {
    details.teacher = { ...details.teacher, ask_choice: null };
    await openList();
    await go('lessons');
    fireEvent.click(screen.getByText('No, not now'));
    fireEvent.click(screen.getByTestId('back'));
    expect(await screen.findByTestId('discard-sheet')).toBeTruthy();
    expect(where()).toBe('/details/lessons');
  }));
  it('no dancer profile: one state that sends the person to finish it', async () => {
    answers.my_role_details_v1 = fail('no_profile');
    answers.my_dancer_edit_v1 = fail('no_profile');
    mount();
    const card = await screen.findByTestId('blocked');
    fireEvent.click(within(card).getByRole('button', { name: 'Finish your dancer profile' }));
    expect(where()).toBe('/finish-profile');
  });
  it.each([['teacher', '/account/t'], ['dj', '/account/dj']] as const)('%s not added: goes to the area page, no form', async (role, to) => {
    for (const at of ['/details', '/details/bio']) {
      held = [];
      mount(role, at);
      await waitFor(() => expect(where()).toBe(to));
      expect(screen.queryByTestId('save')).toBeNull();
      expect(screen.queryByTestId('row-bio')).toBeNull();
      cleanup();
    }
  });
  it('a person who is both saves each role on its own', async () => {
    await openList('dj');
    expect(screen.queryByTestId('row-styles')).toBeNull();
    await go('pricing');
    type('pricing', 'From 100');
    press();
    await waitFor(() => expect(sent('save_my_role_v1')).toEqual([{ pricing: 'From 100' }]));
    expect(h.rpc.mock.calls.filter((c) => c[0] === 'save_my_role_v1')[0][1].p_role).toBe('dj');
    expect(details.teacher).toEqual(DETAILS.teacher);
  });
});

describe('after a save, and after leaving', () => {
  it('the first save of a role chosen at sign-up: the header says live at once, and home reads everything again and says Live', async () => {
    held = [];
    answers.my_profile_progress_v1 = ok({ percent: 50, required_left: 0, publish_ready: true, declined: [], steps: [{ area: 'dj', field: 'x', required: false, done: false }] });
    answers.my_lineup_appearances_v1 = ok([]);
    // An answer already read counts as fresh, so only what the save marks is read again.
    render(app('dj', new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } }), '/details', <DjAreaPage />));
    await screen.findByTestId('measure');
    expect(pageTag()).toBe('Hidden');
    const progressReads = () => h.rpc.mock.calls.filter((c) => c[0] === 'my_profile_progress_v1').length;
    const before = progressReads();
    await go('pricing');
    type('pricing', 'From 100');
    held = ['dj'];
    press();
    await backOnList();
    expect(pageTag()).toBe('Live');
    fireEvent.click(screen.getByTestId('back'));
    expect(await screen.findByText('Your page is live')).toBeTruthy();
    expect(screen.getByTestId('measure').textContent).toBe('2 left');
    await waitFor(() => expect(progressReads()).toBeGreaterThan(before));
  });
  it('a read that left before the save and answers after it never puts the old answers back', async () => {
    const { qc } = await open('pricing', 'dj');
    let late!: (r: Res) => void;
    answers.my_role_details_v1 = new Promise<Res>((r) => { late = r; });
    act(() => { void qc.refetchQueries({ queryKey: ['my-role-details'] }); });
    // Only that one read is late: the list asks again after the save, and gets the new answer.
    answers.my_role_details_v1 = undefined;
    type('pricing', 'From 100');
    press();
    await waitFor(() => expect(sent('save_my_role_v1')).toHaveLength(1));
    await waitFor(() => expect(where()).toBe('/details'));
    await act(async () => { late(ok({ role: 'dj', person_id: 'p1', details: DETAILS.dj })); });
    await settle();
    expect(rowText('pricing')).toBe('From 100');
  });
  it('answers thrown away with Discard stay thrown away when the page is opened again', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    // The real address bar: that is how the form tells a choice to leave from an ended sign-in.
    const visit = async () => {
      window.history.pushState(null, '', '/details/bio');
      render(<QueryClientProvider client={qc}><BrowserRouter><Routes><Route path="/details/:row?" element={<TeacherProfilePage />} /></Routes><Where /></BrowserRouter></QueryClientProvider>);
      await screen.findByTestId('save');
    };
    await visit();
    type('bio', 'Thrown away');
    fireEvent.click(screen.getByTestId('back'));
    fireEvent.click(await screen.findByTestId('discard-leave'));
    await waitFor(() => expect(where()).toBe('/details'));
    cleanup();
    await visit();
    expect(box('bio').value).toBe('I teach');
    expect(screen.queryByTestId('save-error')).toBeNull();
  });
});

describe('Back goes where the person came from', () => {
  it.each([
    ['/details?returnTo=%2Faccount%2Fo%2Fevents%2Fs1', '/account/o/events/s1'],
    ['/details?returnTo=%2F%2Fevil.example', '/account/t'],
    ['/details', '/account/t'],
  ])('%s', async (at, to) => {
    await openList('teacher', at);
    tap('Back');
    await waitFor(() => expect(where()).toBe(to));
  });
  it('a row opened by its address goes to the list, and keeps the way back to the event', async () => {
    mount('teacher', '/details/bio?returnTo=%2Faccount%2Fo%2Fevents%2Fs1');
    await screen.findByTestId('save');
    tap('Back');
    await waitFor(() => expect(where()).toBe('/details?returnTo=%2Faccount%2Fo%2Fevents%2Fs1'));
    tap('Back');
    await waitFor(() => expect(where()).toBe('/account/o/events/s1'));
  });
  it.each([['teacher', 'nope'], ['teacher', 'dj-name'], ['dj', 'styles']] as const)('%s, an address that is no row (%s): the list', async (role, slug) => {
    await openList(role, `/details/${slug}`);
    expect(where()).toBe('/details');
  });
});

describe('a row opened from the home', () => {
  const fromHome = async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/account/t', { pathname: '/details/bio', state: { opened: true, fromHome: true } }]}>
          <Routes><Route path="/details/:row?" element={<TeacherProfilePage />} /><Route path="*" element={null} /></Routes>
          <Where />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    await screen.findByTestId('save');
  };
  it('Back goes back to the home', async () => {
    await fromHome();
    tap('Back');
    await waitFor(() => expect(where()).toBe('/account/t'));
  });
  it('Save goes back to the home too, and the list does not say Saved when it is opened later', async () => {
    await fromHome();
    type('bio', 'New');
    press();
    await waitFor(() => expect(where()).toBe('/account/t'));
    expect(sent('save_my_dancer_profile_v2')).toEqual([{ bio: 'New' }]);
    cleanup();
    await openList();
    expect(savedToast()).toBe(false);
  });
});

describe('photo and city', () => {
  it('while a photo uploads, Back and Save wait; a failed upload frees them and keeps the old photo', async () => {
    await open('photo');
    expect(screen.getByTestId('stub-photo').getAttribute('data-couple')).toBe('true');
    tap('upload done');
    expect(saveBtn().disabled).toBe(false);
    tap('start upload');
    expect(saveBtn().disabled).toBe(true);
    expect((screen.getByTestId('back') as HTMLButtonElement).disabled).toBe(true);
    expect(saveBtn().textContent).toBe('Wait for your photo to finish uploading.');
    fireEvent.click(screen.getByTestId('back'));
    expect(where()).toBe('/details/photo');
    tap('upload failed');
    expect(saveBtn().disabled).toBe(false);
    expect((screen.getByTestId('back') as HTMLButtonElement).disabled).toBe(false);
    press();
    await waitFor(() => expect(sent('save_my_dancer_profile_v2')).toEqual([{ avatar_url: 'https://x.example/new.jpg' }]));
  });
  it('an upload cut off by closing the tab is warned about; one that failed leaves nothing to save', async () => {
    await open('photo');
    const warned = () => { const e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; };
    expect(warned()).toBe(false);
    tap('start upload');
    expect(warned()).toBe(true);
    tap('upload failed');
    expect(warned()).toBe(false);
    expect(saveBtn().disabled).toBe(true);
  });
  it('a new photo is saved; Remove keeps the stored one and says why', async () => {
    await open('photo');
    tap('remove photo');
    expect(screen.getByTestId('err-photo').textContent).toBe('Your page needs a photo, so this one stays until you pick another.');
    expect(saveBtn().disabled).toBe(true);
    tap('upload done');
    expect(screen.queryByTestId('err-photo')).toBeNull();
    press();
    await waitFor(() => expect(sent('save_my_dancer_profile_v2')).toEqual([{ avatar_url: 'https://x.example/new.jpg' }]));
  });
  it('DJ: Remove keeps the stored photo, and never says the page needs one', async () => {
    await open('photo', 'dj');
    tap('remove photo');
    expect(screen.getByTestId('err-photo').textContent).toBe('Your photo stays until you pick another.');
    expect(saveBtn().disabled).toBe(true);
  });
  it('the city list searches every city, not only the switched-on ones', async () => {
    dancer = { ...dancer, based_city_id: null };
    await open('city');
    expect(screen.getByTestId('stub-city').getAttribute('data-any')).toBe('true');
  });
  it('a saved city shows as picked; Change city opens the search', async () => {
    dancer = { ...dancer, city_name: 'London' };
    await open('city');
    expect(screen.getByTestId('city-picked').textContent).toBe('London');
    expect(screen.queryByTestId('stub-city')).toBeNull();
    tap('Change city');
    expect(screen.getByTestId('stub-city')).toBeTruthy();
    expect(saveBtn().disabled).toBe(true);
  });
  it('a city typed and not picked is not an answer, and the screen says to pick one; a picked one is saved', async () => {
    dancer = { ...dancer, based_city_id: null };
    await openList();
    expect(pageTag()).toBe('Hidden');
    await go('city');
    fireEvent.change(screen.getByLabelText('Your city'), { target: { value: 'Lee' } });
    expect(saveBtn().disabled).toBe(true);
    expect(screen.getByText('Type your city, then pick it from the list.')).toBeTruthy();
    tap('pick Leeds');
    press();
    await waitFor(() => expect(sent('save_my_dancer_profile_v2')).toEqual([{ based_city_id: 'c2' }]));
    await backOnList();
    expect(pageTag()).toBe('Live');
  });
});

describe('WhatsApp: one box, "Students see this on your page"', () => {
  const stored = '+44 7700 900123';
  it('a stored number fills the box; untouched sends nothing', async () => {
    dancer = { ...dancer, whatsapp: stored };
    await open('whatsapp');
    expect(box('whatsapp').value).toBe(stored);
    expect(screen.getByText('Students see this on your page.')).toBeTruthy();
    expect(screen.queryByTestId('wa-ask')).toBeNull();
    expect(saveBtn().disabled).toBe(true);
  });
  it('a DJ is never told about students', async () => {
    await open('whatsapp', 'dj');
    expect(screen.getByTestId('row-editor').textContent).toContain('see this on your page.');
    expect(screen.getByTestId('row-editor').textContent).not.toMatch(/student/i);
  });
  it('emptied: the number is removed', async () => {
    dancer = { ...dancer, whatsapp: stored, show_whatsapp_publicly: true };
    await open('whatsapp');
    type('whatsapp', '');
    press();
    await waitFor(() => expect(sent('save_my_dancer_profile_v2')).toEqual([{ whatsapp: null, show_whatsapp_publicly: false }]));
  });
});


describe('WhatsApp: a number typed the UK way', () => {
  it('07700 900124 is sent with its country code', async () => {
    await open('whatsapp');
    type('whatsapp', '07700 900124');
    press();
    await waitFor(() => expect(sent('save_my_dancer_profile_v2')).toEqual([{ whatsapp: '+447700900124', show_whatsapp_publicly: true }]));
  });
  it('refused by the server: the box is marked with what to type, and keeps the number', async () => {
    answers.save_my_dancer_profile_v2 = fail('invalid_phone');
    await open('whatsapp');
    type('whatsapp', '+999 1234 5678');
    press();
    expect((await screen.findByTestId('err-whatsapp')).textContent).toBe('Use the number with its country code, like +44 7700 900123.');
    expect(box('whatsapp').value).toBe('+999 1234 5678');
  });
});

describe('what the screens show', () => {
  it('lessons: said no reads as no, never as not added', pickerOn(async () => {
    details.teacher = { ...details.teacher, ask_choice: null, offers_private: false };
    await openList();
    expect(rowText('lessons')).toBe('No, not now');
  }));
  it('the account email is shown to its owner, cannot be typed over, and is never sent', async () => {
    await openList();
    expect(screen.getByTestId('account-email').textContent).toBe('me@x.example');
    expect(screen.queryByTestId('in-email')).toBeNull();
    expect(screen.queryByTestId('row-email')).toBeNull();
  });
  it('hide my surname saves on its own; tapping the same answer again keeps it', async () => {
    await open('surname');
    const group = screen.getByRole('group', { name: 'Hide my surname' });
    fireEvent.click(within(group).getByRole('button', { name: 'No' }));
    expect(saveBtn().disabled).toBe(true);
    fireEvent.click(within(group).getByRole('button', { name: 'Yes' }));
    press();
    await waitFor(() => expect(sent('save_my_dancer_profile_v2')).toEqual([{ hide_surname_publicly: true }]));
  });
  it('Dancers see: the typed DJ name, else the own name, else the first name when the surname is hidden', async () => {
    await open('dj-name', 'dj');
    const line = () => screen.queryByTestId('dancers-see')?.textContent ?? null;
    expect(line()).toContain('Dancers see DJ Luna.');
    type('dj_name', 'DJ Carlos');
    expect(line()).toContain('Dancers see DJ Carlos. On every line-up where you DJ. Leave it empty to use your own name.');
    for (const blank of ['', '   ']) {
      type('dj_name', blank);
      expect(line()).toContain('Dancers see Ana Ray.');
    }
    cleanup();
    sessionStorage.clear();
    dancer = { ...dancer, hide_surname_publicly: true };
    details.dj = { ...details.dj, dj_name: null };
    await open('dj-name', 'dj');
    expect(line()).toContain('Dancers see Ana.');
    expect(line()).not.toContain('Ray');
  });
  it('no name at all: no line', async () => {
    dancer = { ...dancer, display_name: null, first_name: null, surname: null };
    details.dj = { ...details.dj, dj_name: null };
    await open('dj-name', 'dj');
    expect(screen.queryByTestId('dancers-see')).toBeNull();
  });
});
