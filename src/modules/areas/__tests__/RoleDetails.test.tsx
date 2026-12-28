// @vitest-environment jsdom
/** The teacher and DJ details form: one Save over two stores, every way it can go wrong, and nothing typed is ever lost. */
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
  CityPicker: ({ onChange, value }: { onChange: (id: string) => void; value?: string }) => (
    <div data-testid="stub-city" data-city={value ?? ''}><input aria-label="Your city" /><button type="button" onClick={() => onChange('c2')}>pick Leeds</button></div>
  ),
}));

import TeacherProfilePage from '../teacher/TeacherProfilePage';
import DjProfilePage from '../dj/DjProfilePage';
import DjAreaPage from '../dj/DjAreaPage';
import { flags } from '@/lib/featureFlags';
import { ROLE_ERROR_COPY } from '../shared/errorCopy';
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
        <Route path="/details" element={role === 'dj' ? <DjProfilePage /> : <TeacherProfilePage />} />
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
const open = async (role: Role = 'teacher', at?: string) => { const v = mount(role, at); await screen.findByTestId('save'); return v; };
const sent = (fn: 'save_my_role_v1' | 'save_my_dancer_profile_v2') => h.rpc.mock.calls.filter((c) => c[0] === fn).map((c) => (fn === 'save_my_role_v1' ? c[1].p_patch : c[1].p_payload));
const box = (key: string) => screen.getByTestId(`in-${key}`) as HTMLInputElement;
const type = (key: string, value: string) => fireEvent.change(box(key), { target: { value } });
const saveBtn = () => screen.getByTestId('save') as HTMLButtonElement;
const press = () => fireEvent.click(saveBtn());
const tap = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const where = () => screen.getByTestId('where').textContent;
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
const savedToast = () => screen.queryAllByRole('status').some((r) => r.textContent === 'Saved');

describe('one Save, two stores', () => {
  it('sends each store only its own changes, says Saved, and a second save has nothing to send', async () => {
    await open();
    expect(saveBtn().disabled).toBe(true);
    expect(screen.getByTestId('save-reason').textContent).toBe('Nothing changed yet');
    type('bio', 'I teach in Leeds');
    type('partner_role', 'Both');
    press();
    await waitFor(() => expect(savedToast()).toBe(true));
    expect(sent('save_my_dancer_profile_v2')).toEqual([{ bio: 'I teach in Leeds' }]);
    expect(sent('save_my_role_v1')).toEqual([{ partner_role: 'Both' }]);
    expect(saveBtn().disabled).toBe(true);
    expect(box('bio').value).toBe('I teach in Leeds');
    type('bio', 'New');
    press();
    await waitFor(() => expect(sent('save_my_dancer_profile_v2')).toHaveLength(2));
    expect(sent('save_my_dancer_profile_v2')[1]).toEqual({ bio: 'New' });
    expect(sent('save_my_role_v1')).toHaveLength(1);
  });
  it('typing something and putting it back sends nothing', async () => {
    await open();
    type('bio', 'x');
    type('bio', 'I teach');
    expect(saveBtn().disabled).toBe(true);
  });
  it('a double tap saves once', async () => {
    await open();
    type('partner_role', 'Both');
    press();
    press();
    await waitFor(() => expect(savedToast()).toBe(true));
    expect(sent('save_my_role_v1')).toHaveLength(1);
  });
  it('what is typed while a save runs stays, and still counts as not saved', async () => {
    let done!: (r: Res) => void;
    answers.save_my_role_v1 = new Promise<Res>((r) => { done = r; });
    await open();
    type('partner_role', 'Both');
    press();
    await waitFor(() => expect(sent('save_my_role_v1')).toHaveLength(1));
    type('partner_role', 'Leader');
    await act(async () => { done(ok({ role: 'teacher', person_id: 'p1', changed: true, changed_keys: ['partner_role'], details: { ...DETAILS.teacher, partner_role: 'Both' } })); });
    await settle();
    expect(box('partner_role').value).toBe('Leader');
    expect(saveBtn().disabled).toBe(false);
  });
  it('text typed in a list box and never added is saved too', async () => {
    await open('dj');
    type('genres', ' Kizomba ');
    press();
    await waitFor(() => expect(sent('save_my_role_v1')).toEqual([{ genres: ['Bachata', 'Kizomba'] }]));
    await waitFor(() => expect(box('genres').value).toBe(''));
  });
});

describe('when a save fails', () => {
  it('the dancer part is refused: the rest is saved, the field is marked, and Save again sends only that part', async () => {
    answers.save_my_dancer_profile_v2 = fail('invalid_url', 'website_url');
    await open();
    type('website', 'https://nope.example');
    type('partner_role', 'Both');
    press();
    const error = await screen.findByTestId('save-error');
    expect(error.textContent).toContain('Saved: Role you dance when teaching.');
    expect(error.textContent).toContain('Not saved: Website.');
    expect(screen.getByTestId('err-website').textContent).toBe('Start your website with https://');
    await waitFor(() => expect(document.activeElement).toBe(box('website')));
    expect(box('website').value).toBe('https://nope.example');
    expect(savedToast()).toBe(false);
    answers.save_my_dancer_profile_v2 = undefined;
    type('website', 'https://ana.example');
    expect(screen.queryByTestId('err-website')).toBeNull();
    press();
    await waitFor(() => expect(savedToast()).toBe(true));
    expect(sent('save_my_dancer_profile_v2').at(-1)).toEqual({ website_url: 'https://ana.example' });
    expect(sent('save_my_role_v1')).toHaveLength(1);
    expect(screen.queryByTestId('save-error')).toBeNull();
  });
  it('the role part fails: the dancer part is saved, and Save again sends only the role part', async () => {
    answers.save_my_role_v1 = fail('rate_limited');
    await open();
    type('bio', 'Hello');
    type('partner_role', 'Both');
    press();
    const error = await screen.findByTestId('save-error');
    expect(error.textContent).toContain('Saved: Short bio.');
    expect(error.textContent).toContain('Not saved: Role you dance when teaching.');
    expect(error.textContent).toContain(ROLE_ERROR_COPY.rate_limited);
    expect(box('partner_role').value).toBe('Both');
    answers.save_my_role_v1 = undefined;
    press();
    await waitFor(() => expect(savedToast()).toBe(true));
    expect(sent('save_my_dancer_profile_v2')).toHaveLength(1);
    expect(sent('save_my_role_v1').at(-1)).toEqual({ partner_role: 'Both' });
  });
  it('no signal: both parts fail, one plain message, everything typed is kept', async () => {
    answers.save_my_dancer_profile_v2 = fail('Failed to fetch');
    answers.save_my_role_v1 = fail('Failed to fetch');
    await open();
    type('bio', 'Hello');
    type('partner_role', 'Both');
    press();
    expect((await screen.findByTestId('save-error')).textContent).toBe('We could not reach the server. Check your connection and try again. Everything you typed is kept.');
    expect([box('bio').value, box('partner_role').value]).toEqual(['Hello', 'Both']);
    expect(saveBtn().disabled).toBe(false);
  });
  it('a bad answer is caught before anything is sent, and the first one in the form gets the cursor', async () => {
    await open();
    type('partner_role', 'Both');
    type('years_teaching', '99');
    type('bio', 'x'.repeat(281));
    press();
    expect((await screen.findByTestId('err-bio')).textContent).toBe('Your bio is 281 characters. Shorten it to 280 or fewer.');
    expect(screen.getByTestId('err-years_teaching').textContent).toBe(ROLE_ERROR_COPY.invalid_years);
    await waitFor(() => expect(document.activeElement).toBe(box('bio')));
    expect(sent('save_my_role_v1')).toEqual([]);
    expect(sent('save_my_dancer_profile_v2')).toEqual([]);
    type('bio', 'short');
    expect(screen.queryByTestId('err-bio')).toBeNull();
    expect(screen.getByTestId('err-years_teaching')).toBeTruthy();
  });
});

describe('the red box goes when it is no longer true', () => {
  const refused = async () => {
    answers.save_my_dancer_profile_v2 = fail('boom');
    await open();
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
  it('changing another detail does not', async () => {
    await refused();
    type('partner_role', 'Both');
    expect(screen.getByTestId('save-error')).toBeTruthy();
  });
  it('"Keep the old number" clears a refused number and its box', async () => {
    dancer = { ...dancer, whatsapp: '+44 7700 900123' };
    answers.save_my_dancer_profile_v2 = fail('invalid_phone');
    await open();
    tap('Use a different one');
    type('whatsapp', '+44 7700 900999');
    press();
    await screen.findByTestId('save-error');
    tap('Keep the old number');
    expect(screen.queryByTestId('save-error')).toBeNull();
    expect(screen.queryByTestId('err-whatsapp')).toBeNull();
  });
});

describe('every clear mistake is marked in one try', () => {
  it('Instagram, website and WhatsApp together, and nothing is sent', async () => {
    await open();
    type('instagram', 'not a name!');
    type('website', 'nope');
    type('whatsapp', '12345');
    press();
    expect((await screen.findByTestId('err-instagram')).textContent).toBe(refusalFor('invalid_handle').text);
    expect(screen.getByTestId('err-website').textContent).toBe(refusalFor('invalid_url', 'website_url').text);
    expect(screen.getByTestId('err-whatsapp').textContent).toBe('Use the number with its country code, like +44 7700 900123.');
    expect(sent('save_my_dancer_profile_v2')).toEqual([]);
    expect([box('instagram').value, box('website').value, box('whatsapp').value]).toEqual(['not a name!', 'nope', '12345']);
  });
});

describe('a role chosen and not saved yet: Save works with nothing changed', () => {
  const chosen = (role: Role) => {
    held = [];
    answers.my_profile_progress_v1 = ok({ percent: 50, required_left: 0, publish_ready: true, declined: [], steps: [{ area: role, field: 'x', required: false, done: false }] });
  };
  const ADD_ONE = 'Add one DJ detail, such as your DJ name, then save.';
  const ensured = () => h.rpc.mock.calls.filter((c) => c[0] === 'ensure_my_teaching_role_v1').length;
  const status = (s: string) => { answers.ensure_my_teaching_role_v1 = ok({ ok: true, status: s }); };

  it('teacher: switches the role on, then says Saved and page live; nothing else is sent', async () => {
    chosen('teacher');
    status('created');
    await open();
    expect(saveBtn().disabled).toBe(false);
    expect(screen.queryByTestId('save-reason')).toBeNull();
    const e = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(e);
    expect(e.defaultPrevented).toBe(false);
    held = ['teacher'];
    press();
    await waitFor(() => expect(savedToast()).toBe(true));
    expect(ensured()).toBe(1);
    expect(screen.getByTestId('measure').textContent).toContain('page live');
    expect([...sent('save_my_role_v1'), ...sent('save_my_dancer_profile_v2')]).toEqual([]);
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
    await open();
    press();
    const error = await screen.findByTestId('save-error');
    expect(error.textContent).toMatch(said);
    expect(!!within(error).queryByRole('link', { name: 'Message us' })).toBe(link !== null);
    expect(savedToast()).toBe(false);
    expect(saveBtn().disabled).toBe(false);
  });
  it('teacher, the profile is not finished: marks what is missing', async () => {
    chosen('teacher');
    status('incomplete');
    dancer = { ...dancer, avatar_url: null, based_city_id: null };
    await open();
    press();
    expect((await screen.findByTestId('err-photo')).textContent).toBe('Please add a photo.');
    expect(screen.getByTestId('err-city').textContent).toBe('Please pick your city.');
    expect(savedToast()).toBe(false);
  });
  it('teacher, photo and city are there but the profile is not finished: the way to finish it', async () => {
    chosen('teacher');
    status('incomplete');
    await open();
    press();
    fireEvent.click(within(await screen.findByTestId('save-error')).getByRole('button', { name: 'Finish your dancer profile' }));
    expect(where()).toBe('/finish-profile');
  });
  it('teacher, no signal: says it is not on yet, never Saved', async () => {
    chosen('teacher');
    answers.ensure_my_teaching_role_v1 = fail('Failed to fetch');
    await open();
    press();
    expect((await screen.findByTestId('save-error', {}, { timeout: 4000 })).textContent).toMatch(/not on yet/);
    expect(savedToast()).toBe(false);
  });
  it('teacher, the sign-in ran out: says so and offers Sign in', async () => {
    chosen('teacher');
    await open();
    answers.ensure_my_teaching_role_v1 = fail('JWT expired');
    answers.my_roles_v1 = fail('JWT expired');
    press();
    const error = await screen.findByTestId('save-error', {}, { timeout: 4000 });
    expect(error.textContent).toContain('You are signed out.');
    expect(within(error).getByRole('button', { name: 'Sign in' })).toBeTruthy();
  });
  it('teacher, only the bio saved and the server switched the role on: live at once, no second call', async () => {
    chosen('teacher');
    await open();
    expect(screen.getByTestId('measure').textContent).toContain('page hidden');
    type('bio', 'My first bio');
    held = ['teacher'];
    press();
    await waitFor(() => expect(screen.getByTestId('measure').textContent).toContain('page live'));
    await waitFor(() => expect(savedToast()).toBe(true));
    expect(ensured()).toBe(0);
  });
  it('teacher, only the bio saved and the role still off: switches it on too', async () => {
    chosen('teacher');
    status('possible_duplicate');
    await open();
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
    await open('dj');
    type('bio', 'My first bio');
    held = ['dj'];
    press();
    await waitFor(() => expect(screen.getByTestId('measure').textContent).toContain('page live'));
  });
  it('DJ: nothing is sent; it says what to add, in place, and a real detail then saves', async () => {
    chosen('dj');
    details.dj = { ...details.dj, dj_name: null };
    await open('dj');
    expect(saveBtn().disabled).toBe(false);
    press();
    expect((await screen.findByTestId('err-dj_name')).textContent).toBe(ADD_ONE);
    await waitFor(() => expect(document.activeElement).toBe(box('dj_name')));
    expect(savedToast()).toBe(false);
    expect([...sent('save_my_role_v1'), ...sent('save_my_dancer_profile_v2')]).toEqual([]);
    type('pricing', 'From 100');
    expect(screen.queryByTestId('err-dj_name')).toBeNull();
    press();
    await waitFor(() => expect(sent('save_my_role_v1')).toEqual([{ pricing: 'From 100' }]));
  });
  it('DJ with a DJ name already there: the words fit a filled box', async () => {
    chosen('dj');
    await open('dj');
    expect(box('dj_name').value).toBe('DJ Luna');
    press();
    expect((await screen.findByTestId('err-dj_name')).textContent).toBe('Add or change one DJ detail, then save.');
    type('pricing', 'From 100');
    expect(screen.queryByTestId('err-dj_name')).toBeNull();
  });
  it('DJ, only the bio saved and the page still off: the bio is saved, and it says what switches the page on', async () => {
    chosen('dj');
    details.dj = { ...details.dj, dj_name: null };
    await open('dj');
    type('bio', 'My first bio');
    press();
    const error = await screen.findByTestId('save-error');
    expect(error.textContent).toBe('Saved: Short bio. Your DJ page is not on yet.');
    expect(screen.getByTestId('err-dj_name').textContent).toBe(ADD_ONE);
    expect(savedToast()).toBe(false);
    expect(sent('save_my_dancer_profile_v2')).toEqual([{ bio: 'My first bio' }]);
  });
  it('DJ, first detail saved: Save stays shut until the page is known to be on, then has nothing to do', async () => {
    chosen('dj');
    await open('dj');
    let late!: (r: Res) => void;
    answers.my_roles_v1 = new Promise<Res>((r) => { late = r; });
    type('pricing', 'From 100');
    press();
    await waitFor(() => expect(sent('save_my_role_v1')).toHaveLength(1));
    await settle();
    expect(saveBtn().disabled).toBe(true);
    await act(async () => { late(ok([{ role: 'dj', active: true, complete: false }])); });
    await waitFor(() => expect(savedToast()).toBe(true));
    expect(saveBtn().disabled).toBe(true);
    expect(screen.queryByTestId('err-dj_name')).toBeNull();
  });
  it('DJ, first detail saved but the roles cannot be read again: Saved, and Save has nothing to do', async () => {
    chosen('dj');
    await open('dj');
    answers.my_roles_v1 = fail('Failed to fetch');
    type('pricing', 'From 100');
    press();
    await waitFor(() => expect(savedToast()).toBe(true));
    expect(saveBtn().disabled).toBe(true);
    expect(screen.queryByTestId('save-error')).toBeNull();
  });
  it.each(['teacher', 'dj'] as const)('%s, a detail saved but an admin switched the page off: says so, never a plain Saved', async (role) => {
    chosen(role);
    await open(role);
    type(role === 'dj' ? 'pricing' : 'partner_role', 'Both');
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
    await open();
    held = ['teacher'];
    press();
    await waitFor(() => expect(savedToast()).toBe(true), { timeout: 4000 });
    expect(ensured()).toBeGreaterThan(0);
    expect(screen.queryByTestId('save-error')).toBeNull();
    expect(screen.getByTestId('measure').textContent).toContain('page live');
  });
});

describe('the six situations', () => {
  it('signed out: one state, one action that comes straight back; nothing is read', async () => {
    h.user = null;
    mount('teacher', '/details?returnTo=%2Faccount%2Fo');
    const card = await screen.findByTestId('blocked');
    expect(card.textContent).toContain('You are signed out');
    expect(h.rpc.mock.calls.filter((c) => c[0] !== 'my_profile_progress_v1')).toEqual([]);
    fireEvent.click(within(card).getByRole('button', { name: 'Sign in' }));
    const to = new URL(where()!, 'https://x.example');
    expect([to.pathname, to.searchParams.get('returnTo')]).toEqual(['/auth', '/details?returnTo=%2Faccount%2Fo']);
  });
  it('signed out while saving: a plain message, the text is kept', async () => {
    answers.save_my_role_v1 = fail('not_signed_in');
    await open();
    type('partner_role', 'Both');
    press();
    expect((await screen.findByTestId('save-error')).textContent).toContain('You are signed out. Sign in again. Everything you typed is kept.');
    expect(box('partner_role').value).toBe('Both');
  });
  it('the sign-in ran out (JWT expired): says so, Sign in signs out first, and the typed text comes back with no Discard sheet', async () => {
    answers.save_my_dancer_profile_v2 = fail('JWT expired');
    answers.save_my_role_v1 = fail('JWT expired');
    const v = await open();
    type('bio', 'Typed before');
    type('partner_role', 'Both');
    press();
    const error = await screen.findByTestId('save-error');
    expect(error.textContent).toContain('You are signed out. Sign in again. Everything you typed is kept.');
    // The link in the email opens a new page, without what was typed: say to use the code.
    expect(error.textContent).toContain('Use the code we email you, not the link.');
    // Another change does not hide the way back in.
    type('bio', 'Typed before and after');
    h.signOut.mockImplementation(async () => { h.user = null; v.qc.clear(); v.again(); return 'signed-out'; });
    fireEvent.click(within(screen.getByTestId('save-error')).getByRole('button', { name: 'Sign in' }));
    await screen.findByTestId('blocked');
    expect(screen.queryByTestId('discard-sheet')).toBeNull();
    expect(h.signOut).toHaveBeenCalledTimes(1);
    answers = {};
    h.user = { id: 'u1', email: 'me@x.example' };
    v.again();
    await screen.findByTestId('save');
    expect([box('bio').value, box('partner_role').value]).toEqual(['Typed before and after', 'Both']);
    press();
    await waitFor(() => expect(sent('save_my_dancer_profile_v2').at(-1)).toEqual({ bio: 'Typed before and after' }));
  });
  it('Sign in that cannot sign out (no signal): says so, the text and the button stay', async () => {
    answers.save_my_role_v1 = fail('JWT expired');
    await open();
    type('partner_role', 'Both');
    press();
    await screen.findByTestId('save-error');
    h.signOut.mockResolvedValue('failed');
    fireEvent.click(within(screen.getByTestId('save-error')).getByRole('button', { name: 'Sign in' }));
    await waitFor(() => expect(screen.getByTestId('save-error').textContent).toMatch(/Check your connection.*Use the code we email you, not the link\./));
    expect(within(screen.getByTestId('save-error')).getByRole('button', { name: 'Sign in' })).toBeTruthy();
    expect(box('partner_role').value).toBe('Both');
  });
  it('the sign-in ends while typing: the same person gets the typed text back; another person never does', async () => {
    const v = await open('dj');
    type('bio', 'Half a sentence');
    type('genres', 'Kizomba');
    const swap = async (u: User) => { h.user = u; v.again(); await settle(); };
    await swap(null);
    expect(screen.getByTestId('blocked')).toBeTruthy();
    await swap({ id: 'u1', email: 'me@x.example' });
    await screen.findByTestId('save');
    expect(box('bio').value).toBe('Half a sentence');
    expect(screen.getByTestId('save-error').textContent).toContain('What you typed is still here');
    press();
    await waitFor(() => expect(sent('save_my_role_v1')).toEqual([{ genres: ['Bachata', 'Kizomba'] }]));
    expect(sent('save_my_dancer_profile_v2')).toEqual([{ bio: 'Half a sentence' }]);
    type('bio', 'Mine again');
    await swap({ id: 'u2', email: 'other@x.example' });
    await screen.findByTestId('save');
    expect(box('bio').value).not.toBe('Mine again');
  });
  it.each(['my_role_details_v1', 'my_dancer_edit_v1'])('no signal on %s: an error with Try again, never an empty form', async (fn) => {
    answers[fn] = fail('Failed to fetch');
    mount();
    const card = await screen.findByTestId('error');
    expect(card.textContent).toContain('Your details did not load');
    expect(screen.queryByTestId('save')).toBeNull();
    answers[fn] = undefined;
    fireEvent.click(within(card).getByRole('button', { name: 'Try again' }));
    await screen.findByTestId('save');
    expect(box('bio').value).toBe('I teach');
  });
  it.each(['my_role_details_v1', 'my_dancer_edit_v1'])('still loading %s: the shimmer, no form to fill in', async (fn) => {
    answers[fn] = new Promise<Res>(() => {});
    mount();
    expect(await screen.findByLabelText('Loading your Teacher details')).toBeTruthy();
    await settle();
    expect(screen.queryByTestId('save')).toBeNull();
  });
  it('the sign-in is still being checked: the shimmer, not "signed out"', async () => {
    h.user = null;
    h.authLoading = true;
    mount();
    expect(await screen.findByLabelText('Loading your Teacher details')).toBeTruthy();
    expect(screen.queryByTestId('blocked')).toBeNull();
  });
  it('Back and a reload ask first when something is typed; Keep editing keeps it, Discard leaves', async () => {
    await open();
    type('bio', 'Typed');
    const e = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(e);
    expect(e.defaultPrevented).toBe(true);
    fireEvent.click(screen.getByTestId('back'));
    fireEvent.click(await screen.findByTestId('discard-keep'));
    expect(box('bio').value).toBe('Typed');
    expect(where()).toBe('/details');
    fireEvent.click(screen.getByTestId('back'));
    fireEvent.click(await screen.findByTestId('discard-leave'));
    await waitFor(() => expect(where()).toBe('/account/t'));
    expect(sent('save_my_dancer_profile_v2')).toEqual([]);
  });
  it('Private lessons is one of the ways out that ask', async () => {
    const f = flags as unknown as Record<string, boolean>;
    const was = f.teacherDancer;
    f.teacherDancer = true;
    details.teacher = { ...details.teacher, ask_choice: null };
    await open();
    type('bio', 'Typed');
    fireEvent.click(screen.getByTestId('lessons'));
    f.teacherDancer = was;
    expect(await screen.findByTestId('discard-sheet')).toBeTruthy();
  });
  it('no dancer profile: one state that sends the person to finish it', async () => {
    answers.my_role_details_v1 = fail('no_profile');
    answers.my_dancer_edit_v1 = fail('no_profile');
    mount();
    const card = await screen.findByTestId('blocked');
    fireEvent.click(within(card).getByRole('button', { name: 'Finish your dancer profile' }));
    expect(where()).toBe('/finish-profile');
  });
  it.each([['teacher', '/account/t'], ['dj', '/account/dj']] as const)('%s not added: goes to the area page, no form', async (role, to) => {
    held = [];
    mount(role);
    await waitFor(() => expect(where()).toBe(to));
    expect(screen.queryByTestId('save')).toBeNull();
  });
  it('a person who is both saves each role on its own', async () => {
    await open('dj');
    expect(screen.queryByTestId('styles')).toBeNull();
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
    await screen.findByTestId('save');
    expect(screen.getByTestId('measure').textContent).toContain('page hidden');
    const progressReads = () => h.rpc.mock.calls.filter((c) => c[0] === 'my_profile_progress_v1').length;
    const before = progressReads();
    type('pricing', 'From 100');
    held = ['dj'];
    press();
    await waitFor(() => expect(screen.getByTestId('measure').textContent).toContain('page live'));
    fireEvent.click(screen.getByTestId('back'));
    expect(within(await screen.findByTestId('page-card')).getByText('Live')).toBeTruthy();
    expect(screen.getByTestId('measure').textContent).toBe('5 of 7 details added');
    await waitFor(() => expect(progressReads()).toBeGreaterThan(before));
  });
  it('a read that left before the save and answers after it never puts the old answers back', async () => {
    const { qc } = await open('dj');
    let late!: (r: Res) => void;
    answers.my_role_details_v1 = new Promise<Res>((r) => { late = r; });
    act(() => { void qc.refetchQueries({ queryKey: ['my-role-details'] }); });
    type('pricing', 'From 100');
    press();
    await waitFor(() => expect(savedToast()).toBe(true));
    await act(async () => { late(ok({ role: 'dj', person_id: 'p1', details: DETAILS.dj })); });
    await settle();
    expect(box('pricing').value).toBe('From 100');
  });
  it('answers thrown away with Discard stay thrown away when the page is opened again', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    // The real address bar: that is how the form tells a choice to leave from an ended sign-in.
    const visit = async () => {
      window.history.pushState(null, '', '/details');
      render(<QueryClientProvider client={qc}><BrowserRouter><Routes><Route path="/details" element={<TeacherProfilePage />} /><Route path="*" element={<Where />} /></Routes></BrowserRouter></QueryClientProvider>);
      await screen.findByTestId('save');
    };
    await visit();
    type('bio', 'Thrown away');
    fireEvent.click(screen.getByTestId('back'));
    fireEvent.click(await screen.findByTestId('discard-leave'));
    await waitFor(() => expect(where()).toBe('/account/t'));
    cleanup();
    await visit();
    expect(box('bio').value).toBe('I teach');
    expect(screen.queryByTestId('save-error')).toBeNull();
  });
});

describe('Back goes where the person came from', () => {
  it.each([
    ['/details?returnTo=%2Faccount%2Fo%2Fevents%2Fs1', 'Back', '/account/o/events/s1'],
    ['/details?returnTo=%2F%2Fevil.example', 'Back to Teacher', '/account/t'],
    ['/details', 'Back to Teacher', '/account/t'],
  ])('%s', async (at, name, to) => {
    await open('teacher', at);
    fireEvent.click(screen.getByRole('button', { name }));
    await waitFor(() => expect(where()).toBe(to));
  });
});

describe('photo and city', () => {
  it('while a photo uploads, Back and Save wait; a failed upload frees them and keeps the old photo', async () => {
    await open();
    type('bio', 'Typed');
    fireEvent.click(screen.getByTestId('photo'));
    expect(screen.getByTestId('stub-photo').getAttribute('data-couple')).toBe('true');
    tap('start upload');
    expect(saveBtn().disabled).toBe(true);
    expect((screen.getByTestId('back') as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByTestId('photo-close') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText('Wait for your photo to finish uploading.')).toBeTruthy();
    fireEvent.click(screen.getByTestId('back'));
    expect(where()).toBe('/details');
    // A link out asks instead of cutting the upload off.
    fireEvent.click(screen.getByTestId('site-home-link'));
    fireEvent.click(await screen.findByTestId('discard-keep'));
    tap('upload failed');
    expect(saveBtn().disabled).toBe(false);
    expect((screen.getByTestId('back') as HTMLButtonElement).disabled).toBe(false);
    press();
    await waitFor(() => expect(sent('save_my_dancer_profile_v2')).toEqual([{ bio: 'Typed' }]));
  });
  it('a new photo is saved with everything else; Remove keeps the stored one and says why', async () => {
    await open();
    fireEvent.click(screen.getByTestId('photo'));
    tap('remove photo');
    expect(screen.getByTestId('err-photo').textContent).toBe('Your page needs a photo, so this one stays until you pick another.');
    expect(saveBtn().disabled).toBe(true);
    tap('upload done');
    expect(screen.queryByTestId('err-photo')).toBeNull();
    press();
    await waitFor(() => expect(sent('save_my_dancer_profile_v2')).toEqual([{ avatar_url: 'https://x.example/new.jpg' }]));
  });
  it('DJ: Remove keeps the stored photo, and never says the page needs one', async () => {
    await open('dj');
    fireEvent.click(screen.getByTestId('photo'));
    tap('remove photo');
    expect(screen.getByTestId('err-photo').textContent).toBe('Your photo stays until you pick another.');
    expect(saveBtn().disabled).toBe(true);
  });
  it('a city typed and not picked is not an answer, and the form says to pick one; a picked one is saved', async () => {
    dancer = { ...dancer, based_city_id: null };
    await open();
    fireEvent.change(screen.getByLabelText('Your city'), { target: { value: 'Lee' } });
    expect(saveBtn().disabled).toBe(true);
    expect(screen.getByText('Type your city, then pick it from the list.')).toBeTruthy();
    expect(screen.getByTestId('measure').textContent).toContain('page hidden');
    tap('pick Leeds');
    press();
    await waitFor(() => expect(sent('save_my_dancer_profile_v2')).toEqual([{ based_city_id: 'c2' }]));
    await waitFor(() => expect(screen.getByTestId('measure').textContent).toContain('page live'));
  });
});

describe('WhatsApp: a stored number goes public only on a plain yes', () => {
  it('found, not public: untouched sends nothing; "Yes, use it" shows it', async () => {
    dancer = { ...dancer, whatsapp: '+44 7700 900123' };
    await open();
    expect(screen.getByTestId('wa-ask').textContent).toContain('+44 7700 900123');
    expect(saveBtn().disabled).toBe(true);
    tap('Yes, use it');
    press();
    await waitFor(() => expect(sent('save_my_dancer_profile_v2')).toEqual([{ show_whatsapp_publicly: true }]));
  });
  it('already public: "Use a different one" hides the old number; a new one goes public only after Yes', async () => {
    dancer = { ...dancer, whatsapp: '+44 7700 900123', show_whatsapp_publicly: true };
    await open();
    expect(screen.getByText('This number is on your public page now.')).toBeTruthy();
    tap('Use a different one');
    expect(screen.getByText('Your old number will be hidden when you save.')).toBeTruthy();
    press();
    await waitFor(() => expect(sent('save_my_dancer_profile_v2')).toEqual([{ show_whatsapp_publicly: false }]));
  });
  it('already public, a different number typed and no yes: saved hidden', async () => {
    dancer = { ...dancer, whatsapp: '+44 7700 900123', show_whatsapp_publicly: true };
    await open();
    tap('Use a different one');
    type('whatsapp', '+44 7700 900999');
    press();
    await waitFor(() => expect(sent('save_my_dancer_profile_v2')).toEqual([{ whatsapp: '+44 7700 900999', show_whatsapp_publicly: false }]));
  });
});

describe('WhatsApp: a number typed the UK way', () => {
  it('07700 900124 is sent with its country code', async () => {
    await open();
    type('whatsapp', '07700 900124');
    press();
    await waitFor(() => expect(sent('save_my_dancer_profile_v2')).toEqual([{ whatsapp: '+447700900124' }]));
  });
  it('refused by the server: the box is marked with what to type, and keeps the number', async () => {
    answers.save_my_dancer_profile_v2 = fail('invalid_phone');
    await open();
    type('whatsapp', '+999 1234 5678');
    press();
    expect((await screen.findByTestId('err-whatsapp')).textContent).toBe('Use the number with its country code, like +44 7700 900123.');
    expect(box('whatsapp').value).toBe('+999 1234 5678');
  });
});

describe('what the form shows', () => {
  it('lessons: said no is never headed "Add private lessons"', async () => {
    const f = flags as unknown as Record<string, boolean>;
    const was = f.teacherDancer;
    f.teacherDancer = true;
    details.teacher = { ...details.teacher, ask_choice: null, offers_private: false };
    await open();
    f.teacherDancer = was;
    const row = screen.getByTestId('lessons').textContent;
    expect(row).toContain('You said you do not give private lessons.');
    expect(row).not.toContain('Add private lessons');
  });
  it('the account email is shown to its owner, cannot be typed over, and is never sent', async () => {
    await open();
    expect(screen.getByTestId('account-email').textContent).toBe('me@x.example');
    expect(screen.queryByTestId('in-email')).toBeNull();
  });
  it('hide my surname saves on its own; tapping the same answer again keeps it', async () => {
    await open();
    const group = screen.getByText('Hide my surname on my public page').closest('.th-field') as HTMLElement;
    fireEvent.click(within(group).getByRole('button', { name: 'No' }));
    expect(saveBtn().disabled).toBe(true);
    fireEvent.click(within(group).getByRole('button', { name: 'Yes' }));
    press();
    await waitFor(() => expect(sent('save_my_dancer_profile_v2')).toEqual([{ hide_surname_publicly: true }]));
  });
  it('Dancers see: the typed DJ name, else the own name, else the first name when the surname is hidden', async () => {
    await open('dj');
    const line = () => screen.queryByTestId('dancers-see')?.textContent ?? null;
    expect(line()).toContain('Dancers see DJ Luna.');
    type('dj_name', 'DJ Carlos');
    expect(line()).toContain('Dancers see DJ Carlos. On every line-up where you DJ. Leave it empty to use your own name.');
    for (const blank of ['', '   ']) {
      type('dj_name', blank);
      expect(line()).toContain('Dancers see Ana Ray.');
    }
    cleanup();
    dancer = { ...dancer, hide_surname_publicly: true };
    details.dj = { ...details.dj, dj_name: null };
    await open('dj');
    expect(line()).toContain('Dancers see Ana.');
    expect(line()).not.toContain('Ray');
  });
  it('no name at all: no line', async () => {
    dancer = { ...dancer, display_name: null, first_name: null, surname: null };
    details.dj = { ...details.dj, dj_name: null };
    await open('dj');
    expect(screen.queryByTestId('dancers-see')).toBeNull();
  });
});
