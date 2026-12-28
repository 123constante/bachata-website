// @vitest-environment jsdom
/** The teacher and DJ details form: one Save over two stores, every way it can go wrong, and nothing typed is ever lost. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

type User = { id: string; email: string } | null;
const h = vi.hoisted(() => ({ rpc: vi.fn(), user: { id: 'u1', email: 'me@x.example' } as { id: string; email: string } | null, authLoading: false }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: (...a: unknown[]) => h.rpc(...a) } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: h.user, authStatus: 'ready', isLoading: h.authLoading }) }));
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
    type('website', 'nope');
    type('partner_role', 'Both');
    press();
    const error = await screen.findByTestId('save-error');
    expect(error.textContent).toContain('Saved: Role you dance when teaching.');
    expect(error.textContent).toContain('Not saved: Website.');
    expect(screen.getByTestId('err-website').textContent).toBe('Start your website with https://');
    await waitFor(() => expect(document.activeElement).toBe(box('website')));
    expect(box('website').value).toBe('nope');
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
    expect((await screen.findByTestId('save-error')).textContent).toContain(ROLE_ERROR_COPY.not_signed_in);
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

describe('what the form shows', () => {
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
