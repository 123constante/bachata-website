// @vitest-environment jsdom
import { StrictMode, useEffect } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  user: null as { id: string } | null, rpc: vi.fn(), upload: vi.fn(), town: vi.fn(), postcode: vi.fn(), ask: vi.fn(), workspace: vi.fn(), setTime: vi.fn(), home: vi.fn(), raffle: vi.fn(),
  db: new Map<string, Blob>(),
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: h.user, isLoading: false }) }));
vi.mock('@/lib/termsConsent', async (real) => ({ ...(await real<object>()), acceptTerms: vi.fn() }));
vi.mock('@/services/venuePublicService', () => ({ fetchPublicVenuesList: vi.fn(async () => []) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  rpc: h.rpc, functions: { invoke: vi.fn() },
  auth: { getSession: async () => ({ data: { session: h.user ? { access_token: 't', user: h.user } : null } }) },
} }));
vi.mock('../../shared/components/EmailCodeProof', () => ({ EmailCodeProof: ({ onProven }: { onProven: () => void }) => <button type="button" onClick={onProven}>Prove</button> }));
vi.mock('../../doors/doorApi', () => ({ uploadPicture: h.upload }));
vi.mock('../../p3/events/raffle/raffleApi', () => ({ setRaffleSeries: h.raffle }));
vi.mock('../../shared/towns', () => ({ searchTowns: h.town }));
vi.mock('../../shared/venueAdd', async (real) => ({ ...(await real<object>()), lookupPostcode: h.postcode }));
vi.mock('../../shared/selfServeApi', async (real) => ({ ...(await real<object>()), requestOrganiserAccess: h.ask, fetchSeriesWorkspace: h.workspace, runOccurrenceCommand: h.setTime, fetchOrganiserHome: h.home }));
vi.mock('../phoneDraft', async (real) => ({ ...(await real<object>()), keptPhoto: async (s: string) => h.db.get(s) ?? null, dropPhotos: async () => h.db.clear() }));

import CoursePage from '../CoursePage';
import { BLANK, type Answers } from '../answers';
import { loadDraft, saveDraft } from '../phoneDraft';
import { NO_PUB, coursePart, oddTimes, pickTown, refusalOf, type Pub } from '../publishModel';
import { newDraft, step, type CourseDraft } from '../step';

const FULL: Answers = { ...BLANK, name: 'Tuesday Steps', days: [1], t1s: '19:30', t1e: '20:30', n: 6, start: '2099-01-13', venue: 'Example Hall', venueId: 'v1', amt: '60', pay: ['Cash'], photo: true, book: 'Yes, book first' };
const PAGE = { id: 'p1', name: 'Page One', slug: 'one', live: true };
const NEW: Partial<Answers> = { pname: 'Maria Silva', town: 'London', pic: true };
const LIVE = { ok: true, status: 'live', series_id: 's1', event_id: 'e1', organiser_id: 'p1', organiser_created: false };
const keep = (patch: Partial<CourseDraft> = {}, a: Partial<Answers> = {}, pub: Partial<Pub> = {}) => {
  const d = { ...newDraft(), s: 'check', hist: ['type'], photoFrom: 'own' as const, ...patch, a: { ...FULL, ...a }, pub: { ...NO_PUB, ...pub } };
  saveDraft(d);
  return d.key;
};
type Args = { p_draft_key: string; p_draft: Record<string, Record<string, unknown>> | null; p_publish: boolean };
let pages: unknown[];
let onSave: (a: Args) => unknown;
let onDetails: (a: Record<string, unknown>) => unknown;
let onExtras: () => unknown;
const extrasSent = () => h.rpc.mock.calls.filter(([f]) => f === 'course_everyone_extras_v1').map(([, a]) => a as unknown);
const saves = () => h.rpc.mock.calls.filter(([f]) => f === 'course_everyone_save_v1').map(([, a]) => a as Args);
const goes = () => saves().filter((a) => a.p_publish);
const details = () => h.rpc.mock.calls.filter(([f]) => f === 'course_everyone_details_v1').map(([, a]) => (a as { p_details: unknown }).p_details);
const ui = (reload = true) => (
  <StrictMode><QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[{ pathname: '/add-course', state: reload ? { ce: 0 } : null }]}>
      <Routes><Route path="/add-course" element={<CoursePage />} /><Route path="*" element={<p>elsewhere</p>} /></Routes>
    </MemoryRouter>
  </QueryClientProvider></StrictMode>
);
let phone: (n: number) => void;
function Phone() { const nav = useNavigate(); useEffect(() => { phone = nav; }); return null; }
/** The page as the second step of a visit, so the phone's own Back can be pressed; or as opened by "Carry on". */
const visit = (state: object) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[{ pathname: '/add-course', state: { ce: 0 } }, { pathname: '/add-course', state }]} initialIndex={1}>
      <Phone /><Routes><Route path="/add-course" element={<CoursePage />} /></Routes>
    </MemoryRouter>
  </QueryClientProvider>,
);
const tap = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
/** The button says Publish once the one page is read. */
const publishTap = async () => fireEvent.click(await screen.findByRole('button', { name: 'Publish' }));
const on = (id: string) => waitFor(() => expect(document.querySelector('[data-screen]')?.getAttribute('data-screen')).toBe(id));
const says = (t: string | RegExp) => screen.findByText(t);

beforeEach(() => {
  h.user = { id: 'u1' }; pages = [PAGE];
  h.db.clear(); h.db.set('own', new Blob(['o'], { type: 'image/webp' })); h.db.set('page', new Blob(['p'], { type: 'image/webp' }));
  onSave = (a) => (a.p_publish ? LIVE : { ok: true, status: 'draft' });
  onDetails = () => ({ ok: true });
  onExtras = () => ({ ok: true, changed: true });
  h.rpc.mockReset().mockImplementation(async (fn: string, a: never) => {
    if (fn === 'course_everyone_state_v1') return { data: { ok: true, reads_on: true, pages }, error: null };
    if (fn === 'course_everyone_save_v1') return { data: await onSave(a), error: null };
    if (fn === 'course_everyone_details_v1') return { data: await onDetails(a), error: null };
    if (fn === 'course_everyone_extras_v1') return { data: onExtras(), error: null };
    return { data: null, error: null };
  });
  h.upload.mockReset().mockResolvedValue({ url: 'https://img.example/c.webp' });
  h.town.mockReset().mockResolvedValue([{ id: 'geo:lon', name: 'London', code: 'GB' }]);
  h.postcode.mockReset().mockResolvedValue({ ok: true, reason: '', value: { name: '', street: '3 New Road', city: 'London', postcode: 'E1 6AN', lat: 51.5, lng: -0.07, country: 'GB' } });
  h.ask.mockReset().mockResolvedValue({});
  h.workspace.mockReset(); h.setTime.mockReset().mockResolvedValue({ ok: true });
  h.home.mockReset().mockResolvedValue({ today: '', organisers: [] });
  h.raffle.mockReset().mockResolvedValue(true);
  vi.stubGlobal('scrollTo', vi.fn());
  URL.createObjectURL = vi.fn(() => 'blob:x'); URL.revokeObjectURL = vi.fn();
});
afterEach(() => { cleanup(); localStorage.clear(); vi.restoreAllMocks(); });

describe('publish', () => {
  it('one page: save, upload, save with the photo, publish; then the draft is a new empty one', async () => {
    const key = keep();
    render(ui()); await on('check'); await publishTap(); await on('live');
    expect(saves().map((s) => [s.p_draft_key === key, !!s.p_draft?.course.default_cover_image_url, s.p_publish])).toEqual([[true, false, false], [true, true, false], [true, false, true]]);
    expect(saves()[1].p_draft).toMatchObject({ page: { id: 'p1' }, venue: { id: 'v1' }, course: { name: 'Tuesday Steps', classes: 6, pattern: 'weekly' } });
    const d = loadDraft()!;
    expect(d.key).not.toBe(key);
    expect(d).toMatchObject({ a: { name: '', photo: false }, live: { seriesId: 's1', a: { name: 'Tuesday Steps' } } });
  });

  it('two taps while the first is open: one publish, and the answers cannot change under it', async () => {
    keep();
    let free: (v: unknown) => void = () => undefined;
    onSave = (a) => (a.p_publish ? new Promise((r) => { free = r; }) : { ok: true, status: 'draft' });
    render(ui()); await on('check'); await publishTap();
    await waitFor(() => expect(goes()).toHaveLength(1));
    fireEvent.click(document.querySelector('[data-act="publish"]')!);
    tap(/^Name/);
    expect(document.querySelector('[data-screen]')?.getAttribute('data-screen')).toBe('check');
    await act(async () => { free(LIVE); });
    await on('live');
    expect(goes()).toHaveLength(1);
  });

  it('new visitor: nothing on the server until the code is proven, then town, name, photo, live, and the page photo last', async () => {
    h.user = null; pages = [];
    const key = keep({}, { me: 'maria@example.com' });
    render(ui()); await on('check'); tap('Next'); await on('email');
    tap('Email me a code'); await on('code');
    expect(h.rpc).not.toHaveBeenCalled();
    h.user = { id: 'u1' };
    tap('Prove'); await on('page');
    fireEvent.change(screen.getByLabelText('Your name or school name'), { target: { value: 'Maria Silva' } });
    fireEvent.change(screen.getByLabelText('Town or city'), { target: { value: 'London' } });
    tap('Next'); await on('pic');
    expect(saves().at(-1)?.p_draft?.page).toEqual({ name: 'Maria Silva', city: 'geo:lon' });
    act(() => { saveDraft({ ...loadDraft()!, a: { ...loadDraft()!.a, pic: true } }); });
    cleanup();
    onSave = (a) => (a.p_publish ? { ...LIVE, organiser_created: true } : { ok: true, status: 'draft' });
    render(ui()); await on('pic');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Publish my course' }).getAttribute('aria-disabled')).toBeNull());
    tap('Publish my course'); await on('live');
    expect(saves().every((s) => s.p_draft_key === key)).toBe(true);
    await waitFor(() => expect(h.rpc.mock.calls.some(([f]) => f === 'organiser_profile_update_p5_v1')).toBe(true));
    await waitFor(() => expect(loadDraft()?.live?.todo).toEqual([]));
  });

  it('signed out with one page already: Next, email, code, back to Check; only the Publish tap puts it live', async () => {
    h.user = null;
    keep({}, { me: 'maria@example.com' });
    render(ui()); await on('check');
    expect(screen.queryByRole('button', { name: 'Publish' })).toBeNull();
    tap('Next'); await on('email'); tap('Email me a code'); await on('code');
    h.user = { id: 'u1' };
    tap('Prove'); await on('check');
    await screen.findByRole('button', { name: 'Publish' });
    await new Promise((r) => { setTimeout(r, 30); });
    expect(saves()).toHaveLength(0);
    await publishTap(); await on('live');
    expect(goes()).toHaveLength(1);
  });

  it('pages not read yet: Next, and that tap sends nothing; once read, Publish', async () => {
    keep();
    const was = h.rpc.getMockImplementation()!;
    const free: (() => void)[] = [];
    h.rpc.mockImplementation(async (fn: string, a: never) => {
      if (fn === 'course_everyone_state_v1') await new Promise<void>((r) => { free.push(r); });
      return was(fn, a) as unknown;
    });
    render(ui()); await on('check');
    tap('Next'); fireEvent.click(document.querySelector('[data-act="publish"]')!);
    await act(async () => { free.forEach((f) => f()); await new Promise((r) => { setTimeout(r, 30); }); free.forEach((f) => f()); });
    await screen.findByRole('button', { name: 'Publish' });
    await on('check');
    expect(saves()).toHaveLength(0);
  });

  it('pages cannot be read: the words name the button on screen, and the course is kept', async () => {
    keep();
    h.rpc.mockImplementation(async () => ({ data: null, error: { message: 'Failed to fetch' } }));
    render(ui()); await on('check'); tap('Next');
    await says('The site did not answer. Your course is kept. Tap Next again.');
    expect(loadDraft()?.a.name).toBe('Tuesday Steps');
  });

  it('two pages, one picked before: the check tap still goes to the page list, whose button publishes', async () => {
    pages = [PAGE, { ...PAGE, id: 'p2', name: 'Page Two' }];
    keep({}, { page: 'p2' }); render(ui()); await on('check'); tap('Next'); await on('pick');
    expect(saves()).toHaveLength(0);
  });

  it('no book-first choice: Next opens the question on the check page, and nothing is sent until it is answered', async () => {
    keep({}, { book: '' });
    render(ui()); await on('check'); await says('Not live yet. 1 thing left. Next takes you to the first.');
    tap('Next'); fireEvent.click(await screen.findByRole('button', { name: 'Yes, book first' })); await waitFor(() => expect(loadDraft()?.a.book).toBe('Yes, book first'));
    expect(saves()).toHaveLength(0);
    await publishTap(); await on('live');
    expect(saves()[0].p_draft?.course.signup_rule).toBe('sign_up_first');
  });

  it('two pages: picks one by its id', async () => {
    pages = [PAGE, { ...PAGE, id: 'p2', name: 'Page One' }]; // the same name twice
    keep(); render(ui()); await on('check'); await screen.findByText(/Next: which page/); tap('Next'); await on('pick');
    fireEvent.click(screen.getAllByRole('button', { name: /Page One/ })[1]);
    tap('Publish my course'); await on('live');
    expect(saves()[0].p_draft?.page).toEqual({ id: 'p2' });
  });

  it('no answer keeps everything; the next tap uses the same key and uploads nothing twice', async () => {
    const key = keep();
    onSave = (a) => { if (a.p_publish) throw new Error('Failed to fetch'); return { ok: true, status: 'draft' }; };
    render(ui()); await on('check'); await publishTap(); await says(/The site did not answer/);
    expect(loadDraft()).toMatchObject({ key, a: { name: 'Tuesday Steps' }, pub: { sending: false } });
    onSave = () => ({ ...LIVE, replayed: true }); // it had gone live after all
    await publishTap(); await on('live');
    expect(h.upload).toHaveBeenCalledTimes(1);
    expect(goes()).toHaveLength(1); // the save already said it is live
  });

  it('live already with earlier answers: shows those, and says so', async () => {
    keep({}, { name: 'Changed since' }, { owner: 'u1', cover: 'https://img.example/c.webp', sent: JSON.stringify(FULL) });
    onSave = () => ({ ...LIVE, replayed: true });
    render(ui()); await on('check'); await publishTap(); await on('live');
    expect(await says(/already live, with the answers you sent before/)).toBeTruthy();
    expect(loadDraft()?.live?.a.name).toBe('Tuesday Steps');
  });

  it('a reload in the middle goes on with the same key; one that is not in the middle sends nothing', async () => {
    const key = keep({}, {}, { sending: true, owner: 'u1', cover: 'https://img.example/c.webp' });
    render(ui()); await on('live');
    expect(new Set(saves().map((s) => s.p_draft_key))).toEqual(new Set([key]));
    cleanup(); h.rpc.mockClear();
    render(ui()); await on('live');
    keep(); cleanup(); render(ui()); await on('check');
    expect(saves()).toHaveLength(0);
  });

  it('the photo does not upload after the save: said, kept, and a retry goes on from there', async () => {
    keep(); h.upload.mockResolvedValueOnce({ problem: 'failed' });
    render(ui()); await on('check'); await publishTap(); await says(/The photo did not upload/);
    expect(goes()).toHaveLength(0);
    await publishTap(); await on('live');
    expect(saves().filter((s) => s.p_draft && !s.p_draft.course.default_cover_image_url)).toHaveLength(1); // moved once
  });

  it('the session ends mid-way: back to the email, nothing lost, and no loop', async () => {
    keep(); onSave = () => ({ ok: false, reason: 'signed_out' });
    render(ui()); await on('check'); await publishTap(); await on('email');
    await new Promise((r) => { setTimeout(r, 50); });
    expect(saves()).toHaveLength(1);
    expect(loadDraft()).toMatchObject({ a: { name: 'Tuesday Steps' }, pub: { want: true } });
  });

  it('an account that cannot publish asks for another email', async () => {
    keep({}, { me: 'second@example.com' }); onSave = () => ({ ok: false, reason: 'signin_doorway_read_only' });
    render(ui()); await on('check'); await publishTap(); await on('email');
    expect(await says(/This email cannot publish/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Your email'), { target: { value: 'main@example.com' } });
    expect(screen.queryByText(/This email cannot publish/)).toBeNull();
  });

  it('another account signs in: the draft moves to it, with its own uploads', async () => {
    keep({}, {}, { owner: 'somebody', cover: 'https://img.example/old.webp' });
    render(ui()); await on('check'); await publishTap(); await on('live');
    expect(h.upload).toHaveBeenCalledTimes(1);
    expect(loadDraft()?.live).toMatchObject({ owner: 'u1', cover: 'https://img.example/c.webp' });
  });

  it('a taken name: said on the name screen; a page somebody runs: ask to join, or another name; the course stays', async () => {
    pages = []; keep({}, NEW); onSave = () => ({ ok: false, reason: 'name_taken' });
    render(ui()); await on('check'); await screen.findByText(/your page name and photo/); tap('Next'); await on('pic');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Publish my course' }).getAttribute('aria-disabled')).toBeNull()); tap('Publish my course'); await on('page');
    expect(await says(/That name is taken/)).toBeTruthy();
    onSave = () => ({ ok: false, reason: 'page_run_by_someone_else', page: { id: 'x1', name: 'Maria Silva' } });
    tap('Next'); await on('match');
    tap('It is mine, ask to join'); await on('waiting');
    expect(h.ask).toHaveBeenCalledWith('x1', '');
    expect(loadDraft()?.a.name).toBe('Tuesday Steps');
  });

  it('page name, Next on a draft another account kept: moved first, without its uploads', async () => {
    pages = []; keep({ s: 'page' }, NEW, { owner: 'somebody', cover: 'https://img.example/old.webp' });
    render(ui()); await on('page'); tap('Next'); await on('pic');
    expect(saves()).toHaveLength(2);
    expect(JSON.stringify(saves())).not.toContain('old.webp');
    expect(loadDraft()?.pub).toMatchObject({ owner: 'u1', cover: '' });
  });

  it.each([['Yes, use that one', { id: 'near1' }], ['No, add mine', { name: 'My Hall', confirm_new: true }]])('a venue close by: %s', async (choice, venue) => {
    keep({}, { venue: 'My Hall', venueId: '', vname: 'My Hall', vpost: 'E1 6AN' });
    let asked = false;
    onSave = (a) => { if (!a.p_publish) return { ok: true, status: 'draft' }; if (asked) return LIVE; asked = true; return { ok: false, reason: 'venue_nearby', venues: [{ id: 'near1', name: 'Near Hall' }] }; };
    render(ui()); await on('check'); await publishTap();
    fireEvent.click(await screen.findByRole('button', { name: choice })); await on('live');
    expect(saves().at(-2)?.p_draft?.venue).toMatchObject(venue);
  });

  it('phone Back on "same place?" drops the question: the next venue does not publish by itself', async () => {
    keep({ hist: ['type', 'addvenue'] }, { venue: 'My Hall', venueId: '', vname: 'My Hall', vpost: 'E1 6AN' });
    onSave = (a) => (a.p_publish ? { ok: false, reason: 'venue_nearby', venues: [{ id: 'near1', name: 'Near Hall' }] } : { ok: true, status: 'draft' });
    visit({ ce: 1 }); await on('check'); await publishTap();
    await screen.findByRole('button', { name: 'No, add mine' });
    act(() => phone(-1)); await on('addvenue');
    tap('Use this venue'); await on('venue');
    expect(goes()).toHaveLength(1);
  });

  it('"Carry on" after leaving mid-publish shows the check page and sends nothing', async () => {
    keep({}, {}, { sending: true, owner: 'u1' });
    visit({ carry: true }); await on('check');
    await new Promise((r) => setTimeout(r, 50));
    expect(goes()).toHaveLength(0);
  });

  it('a typed venue nobody can find goes to its screen with words', async () => {
    keep({}, { venue: 'My Hall', venueId: '', vname: 'My Hall', vpost: 'E1 6AN' });
    h.postcode.mockResolvedValue({ ok: false, reason: 'not_found', value: {} });
    render(ui()); await on('check'); await publishTap(); await on('addvenue');
    expect(await says(/could not find that place/)).toBeTruthy();
  });

  it('Back after Live goes home and sends nothing', async () => {
    keep({ s: 'price' }); render(ui()); await on('price'); tap('Save'); await on('check'); await publishTap(); await on('live');
    const n = saves().length;
    tap(/Home/); expect(await says('elsewhere')).toBeTruthy();
    expect(saves()).toHaveLength(n);
  });
});

describe('after it is live', () => {
  it('try again under another account says why, and does not fail in silence', async () => {
    keep({}, { odd: { '2099-01-20': { date: '2099-01-20', s: '18:00', e: '19:00' } } });
    onExtras = () => ({ ok: false, reason: 'times_refused' });
    render(ui()); await on('check'); await publishTap(); await on('live');
    await says(/It was not accepted: try again later/);
    h.user = { id: 'u2' };
    tap('Try again'); await says(/You are signed out/);
    expect(extrasSent()).toHaveLength(1);
  });

  const live = async () => { keep(); render(ui()); await on('check'); await publishTap(); await on('live'); };
  it('level: saved once; Back without Save puts the old one back; nothing changed sends nothing', async () => {
    await live(); tap(/^Level/); await on('level'); tap('Improver'); tap('Back'); await on('live');
    expect(loadDraft()?.live?.a.level).toBe('');
    tap(/^Level/); await on('level'); tap('Save'); await on('live');
    expect(details()).toEqual([]);
    tap(/^Level/); await on('level'); tap('All levels'); tap('Save'); await on('live');
    expect(details()).toEqual([{ level_keys: ['open_level'] }]);
    expect(loadDraft()?.live?.a.level).toBe('All levels');
  });
  it('I teach it: asks about the listed teacher, then says who is meant', async () => {
    onDetails = (a) => ((a.p_details as { not_the_listed_teacher?: boolean }).not_the_listed_teacher ? { ok: true } : { ok: false, reason: 'possible_duplicate' });
    await live(); tap(/^Who teaches/); await on('teacher'); tap('I teach it'); tap('Save');
    fireEvent.click(await screen.findByRole('button', { name: 'No, that is someone else' })); await on('live');
    expect(details()).toEqual([{ i_teach: true }, { i_teach: true, not_the_listed_teacher: true }]);
  });
  it.each(['profile_incomplete', 'dancer_profile_needed'])('%s: said, with the way there; the course stays live', async (reason) => {
    onDetails = () => ({ ok: false, reason });
    await live(); tap(/^Who teaches/); await on('teacher'); tap('I teach it'); tap('Save');
    expect(await screen.findByRole('button', { name: 'Finish your profile' })).toBeTruthy();
    expect(loadDraft()?.live?.seriesId).toBe('s1');
  });
  it('a class with its own time is set after the course is live; a failure is said and tried again', async () => {
    keep({}, { odd: { '2099-01-20': { date: '2099-01-20', s: '18:00', e: '19:00' } } });
    onExtras = () => ({ ok: false, reason: 'times_refused', date: '2099-01-20' });
    render(ui()); await on('check'); await publishTap(); await on('live');
    await says(/this did not save: the changed class times\. It was not accepted: try again later/);
    onExtras = () => ({ ok: true, changed: true });
    tap('Try again');
    await waitFor(() => expect(loadDraft()?.live?.todo).toEqual([]));
    expect(extrasSent().at(-1)).toEqual({ p_series_id: 's1', p_extras: { times: [{ date: '2099-01-20', start: '18:00', end: '19:00' }] } });
  });
  it('not finished yet: a manager cannot throw away a page draft', async () => {
    const row = { id: 'd1', name: 'Old draft', format: 'course', lifecycle_status: 'draft' };
    h.home.mockResolvedValue({ today: '', organisers: [{ ...PAGE, role: 'manager', series: [row] }] });
    saveDraft({ ...newDraft(), s: 'drafts', a: { ...BLANK, me: 'x' } });
    render(ui()); await on('drafts');
    expect(await says('Old draft')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Throw away' })).toBeNull();
  });
});

describe('what is sent', () => {
  const part = (a: Partial<Answers>) => coursePart({ ...FULL, ...a }, '00000000-0000-4000-8000-000000000000', '');
  it.each<[string, Partial<Answers>, Record<string, unknown>]>([
    ['weekly', {}, { pattern: 'weekly', first_date: '2099-01-13', classes: 6, skip_dates: [], day_times: null }],
    ['a week missed', { skips: [1] }, { pattern: 'weekly', skip_dates: ['2099-01-20'], classes: 6 }],
    ['every 4 weeks is a list of dates', { often: 'Every 4 weeks', n: 2 }, { pattern: 'picked', dates: ['2099-01-13', '2099-02-10'] }],
    ['two days with two times', { own: true, days2: [2], t2s: '21:00', t2e: '22:00', n: 2 }, { pattern: 'picked', day_times: { 2: { start_time: '19:30', end_time: '20:30' }, 3: { start_time: '21:00', end_time: '22:00' } } }],
    ['one class on another day', { n: 2, odd: { '2099-01-20': { date: '2099-01-21', s: '19:30', e: '20:30' } } }, { pattern: 'picked', dates: ['2099-01-13', '2099-01-21'] }],
    ['free', { free: true, amt: '', pay: ['Cash'] }, { default_passes: [], payment_methods: 'free', late_join: null }],
    ['1000 and one class', { amt: '1000', one: true, amt1: '12.50' }, { default_passes: [expect.objectContaining({ kind: 'one_class', price: 12.5 }), expect.objectContaining({ kind: 'course', price: 1000 })] }],
    ['turn up, link', { book: 'No, just turn up', pay: ['Booking link', 'Pay at the door'], link: 'example.com/book' }, { signup_rule: 'drop_in', late_join: null, payment_methods: 'ticket_link,door', default_ticket_url: 'https://example.com/book' }],
    ['no choice yet stays blank', { book: '' }, { signup_rule: null, late_join: null }],
    ['a price with its sign, kept half typed', { amt: '\u00a360', one: true, amt1: '12,50' }, { default_passes: [expect.objectContaining({ price: 12.5 }), expect.objectContaining({ price: 60 })] }],
    ['join up to class 4', { join: 'Yes, for the first few classes', upto: 4 }, { late_join: { rule: 'upto', up_to: 4 } }],
  ])('%s', (_n, a, want) => { expect(part(a)).toMatchObject(want); });
  it.each([['19:30', '20:30'], ['22:30', '01:00'], ['10:00', '23:30']])('times %s to %s are never dropped', (t1s, t1e) => {
    expect(JSON.stringify(part({ t1s, t1e }).program)).toContain(`"start_time":"${t1s}"`);
    expect(JSON.stringify(part({ t1s, t1e }).program)).toContain(`"end_time":"${t1e}"`);
  });
  it('one odd time is left for after; a weekday all on another time is not', () => {
    expect(oddTimes({ ...FULL, odd: { '2099-01-20': { date: '2099-01-20', s: '18:00', e: '19:00' } } })).toEqual([{ date: '2099-01-20', s: '18:00', e: '19:00' }]);
    expect(oddTimes({ ...FULL, own: true, days2: [2], t2s: '21:00', t2e: '22:00' })).toEqual([]);
  });
  it('a typed town: the UK one first, the longer name too, else none', () => {
    const t = [{ id: 'us', name: 'Cambridge', code: 'US' }, { id: 'uk', name: 'Cambridge', code: 'GB' }, { id: 'n', name: 'Newcastle upon Tyne', code: 'GB' }];
    expect([pickTown(t, 'cambridge')?.id, pickTown(t, 'Newcastle')?.id, pickTown(t, 'Nowhere')]).toEqual(['uk', 'n', null]);
  });
});

describe('every refusal says something or goes somewhere', () => {
  it.each(['signed_out', 'signin_doorway_read_only', 'email_not_verified', 'draft_key_missing', 'draft_missing', 'draft_invalid', 'limit_reached', 'choose_page', 'page_not_found',
    'page_run_by_someone_else', 'name_taken', 'page_not_live', 'signup_not_open', 'page_name_missing', 'page_name_invalid', 'page_link_invalid', 'page_needs_review', 'city_not_found',
    'venue_missing', 'venue_invalid', 'venue_not_found', 'venue_nearby', 'town_needed', 'not_ready', 'course_refused', 'onboarding_incomplete', 'no_reply', 'something_new'])('%s', (reason) => {
    const r = refusalOf({ ok: false, reason, body: {} });
    expect(r.words || r.to).toBeTruthy();
    expect(r.words).not.toMatch(/_|\bprice/);
  });
  it('the course save\u2019s own words lead to the screen that mends them', () => {
    const to = (detail: string) => refusalOf({ ok: false, reason: 'course_refused', body: { detail } }).to;
    expect([to('invalid_payload: past_date: x'), to('invalid_payload: dates_too_far: x'), to('invalid_payload: name_required: x'), to('else')]).toEqual(['many', 'many', 'name', '']);
    expect(refusalOf({ ok: false, reason: 'not_ready', body: { missing: ['cover'] } }).to).toBe('photo');
  });
});

it('changing an answer drops a publish cut off by a reload', () => {
  const d = { ...newDraft(), s: 'check', a: { ...FULL }, pub: { ...NO_PUB, sending: true } };
  expect(step({ d, sheet: '', one: '' }, 'edit', 'name').d.pub.sending).toBe(false);
});

it('own photo unticked, then Try another: Put back is still there', () => {
  const d = { ...newDraft(), s: 'check', from: 'flyer' as const, a: { ...FULL }, filled: { photo: true }, photoFrom: 'own' as const };
  let v = step({ d, sheet: '', one: '' }, 'tg', 'photo');
  v = step(v, 'redo');
  expect(v.d.a.out.photo).toBeTruthy();
  expect(step(v, 'tg', 'photo').d.a.photo).toBe(true);
});
