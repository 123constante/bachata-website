// @vitest-environment jsdom
import { StrictMode } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ user: null as { id: string } | null, invoke: vi.fn(), rpc: vi.fn(), send: vi.fn(), verify: vi.fn(), publicVenues: vi.fn(), shrink: vi.fn(), qr: vi.fn(), db: new Map<string, Blob>() }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: h.user, isLoading: false }) }));
vi.mock('@/services/venuePublicService', () => ({ fetchPublicVenuesList: h.publicVenues }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  rpc: h.rpc, functions: { invoke: h.invoke },
  auth: { getSession: async () => ({ data: { session: { access_token: 't' } } }), signInWithOtp: h.send, verifyOtp: h.verify },
} }));
vi.mock('../photo', () => ({ qrLink: h.qr, shrinkAndKeep: h.shrink }));
vi.mock('../phoneDraft', async (real) => ({ ...(await real<object>()), keptPhoto: async (s: string) => h.db.get(s) ?? null, dropPhotos: async () => h.db.clear() }));

import CoursePage from '../CoursePage';
import { BLANK, type Answers } from '../answers';
import { loadDraft, saveDraft } from '../phoneDraft';
import { newDraft, step, type CourseDraft } from '../step';

const READ = {
  kind: 'course', event_count_on_flyer: 1, title: 'Flyer name', organiser_text: null, start_time: '19:30', end_time: null, ends_after_midnight: false,
  dates: [{ date_start: '2099-01-13', date_end: null, year_printed: true, weekday_printed: 2, recurrence_text: null }],
  venue_name: null, venue_address: null, sessions: [], price: null, ticket_url_visible: null, doubtful_fields: [], notes: null, class_count: null,
};
const GOOD = { data: { ok: true, read: READ }, error: null };
const FULL: Partial<Answers> = { name: 'Typed name', days: [1], t1s: '19:30', t1e: '20:30', n: 6, start: '2099-01-13', venue: 'Example Hall', venueId: 'v1', amt: '60', pay: ['Cash'], photo: true, book: 'Yes, book first' };
const keep = (patch: Partial<CourseDraft>, a: Partial<Answers> = {}) => saveDraft({ ...newDraft(), ...patch, a: { ...BLANK, ...a } });

const page = (reload = true) => (
  <StrictMode><QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[{ pathname: '/add-course', state: reload ? { ce: 0 } : null }]}>
      <Routes><Route path="/add-course" element={<CoursePage />} /><Route path="*" element={<p>elsewhere</p>} /></Routes>
    </MemoryRouter>
  </QueryClientProvider></StrictMode>
);
const tap = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const on = (id: string) => waitFor(() => expect(document.querySelector('[data-screen]')?.getAttribute('data-screen')).toBe(id));
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const pickFlyer = () => fireEvent.change(screen.getByTestId('course-flyer-file'), { target: { files: [new File(['x'], 'f.jpg', { type: 'image/jpeg' })] } });
const net = (yes: boolean) => vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(yes);

beforeEach(() => {
  h.user = null; h.db.clear();
  h.invoke.mockReset().mockResolvedValue(GOOD);
  h.rpc.mockReset().mockImplementation(async (fn: string) => (fn === 'course_everyone_state_v1' ? { data: { ok: true, reads_on: true, pages: [] }, error: null } : { data: [{ id: 'v1', name: 'Example Hall', city_name: 'London', address: '2 Sample Street', postcode: 'E1 6AN' }], error: null }));
  h.publicVenues.mockReset().mockResolvedValue([{ id: 'v1', name: 'Example Hall', city_name: 'London', address: '2 Sample Street', postcode: 'E1 6AN' }]);
  h.send.mockReset().mockResolvedValue({ error: null });
  h.verify.mockReset().mockResolvedValue({ error: null });
  h.qr.mockReset().mockResolvedValue('https://example.com/book');
  h.shrink.mockReset().mockImplementation(async (slot: string) => { const photo = new Blob(['p'], { type: 'image/webp' }); h.db.set(slot, photo); return { photo, kept: true }; });
  vi.stubGlobal('scrollTo', vi.fn());
  URL.createObjectURL = vi.fn(() => 'blob:x');
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => { cleanup(); localStorage.clear(); vi.restoreAllMocks(); });

describe('/add-course', () => {
  it('signed out: typing goes all the way to a ready course, and nothing is written on the server', async () => {
    render(page(false));
    tap(/^Course/); await on('start');
    tap(/^Type it in yourself/); await on('name');
    type('Course name', 'Sunday Steps'); tap('Next'); await on('first');
    tap('Tue'); type('Start time', '19:30'); type('End time', '20:30'); tap('Next'); await on('many');
    tap('6'); type('First class', '2099-01-13'); tap('Next'); await on('venue');
    fireEvent.click(await screen.findByRole('button', { name: /Example Hall/ })); tap('Next'); await on('price');
    tap('Free'); tap('Next'); await on('photo');
    fireEvent.change(screen.getByTestId('course-photo-file'), { target: { files: [new File(['x'], 'p.jpg', { type: 'image/jpeg' })] } });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Next' }).getAttribute('aria-disabled')).toBeNull());
    tap('Next'); await on('check');
    expect(loadDraft()?.a).toMatchObject({ venueId: 'v1', free: true, photo: true, book: '' });
    expect(screen.getByText('Not live yet. 1 thing left. Next takes you to the first.')).toBeTruthy();
    tap('Next'); await act(async () => undefined); tap('No, just turn up'); // the tap opens the question, the choice closes it
    expect(screen.queryByText('Do dancers need to book first?')).toBeNull();
    expect(screen.getByText('Your course is ready')).toBeTruthy();
    const { key } = loadDraft()!;
    expect(screen.queryByRole('button', { name: /Publish/ })).toBeNull();
    tap('Next'); await on('email'); // the email comes first, with the same course behind it
    expect(loadDraft()).toMatchObject({ key, pub: { want: true, owner: '' } });
    for (const f of [h.rpc, h.invoke, h.send, h.verify]) expect(f).not.toHaveBeenCalled();
  });

  it('Next with a gap opens the gap and hands nothing over', async () => {
    keep({ s: 'check' }, { ...FULL, venue: '', venueId: '' });
    render(page()); await on('check');
    tap('Next'); await on('venue');
    expect(h.rpc).not.toHaveBeenCalled();
  });

  it('signed out with a flyer: the email code comes first, the photo, link and answers survive, one read is sent', async () => {
    keep({ s: 'start', hist: ['type'] }, { name: 'My own name' });
    render(page()); await on('start');
    pickFlyer(); await on('gate');
    expect(h.invoke).not.toHaveBeenCalled();
    type('Your email', 'maria@example.com'); tap('Email me a code'); await on('gcode');
    fireEvent.change(await screen.findByTestId('email-code-input'), { target: { value: '12345678' } });
    expect(h.send).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByTestId('email-code-verify'));
    await on('check');
    expect(h.invoke).toHaveBeenCalledTimes(1);
    expect(h.invoke.mock.calls[0][0]).toBe('event-flyer-read');
    expect(h.rpc.mock.calls.some(([fn]) => /terms|consent/.test(fn))).toBe(true); // the yes on the email screen is recorded
    expect(loadDraft()?.a).toMatchObject({ name: 'My own name', t1s: '19:30', photo: true, link: 'https://example.com/book' });
  });

  it('reload at the code step shows the code box and sends no second email', async () => {
    keep({ s: 'gcode', hist: ['type', 'start', 'gate'], from: 'flyer', sentTo: 'maria@example.com' }, { me: 'maria@example.com', photo: true });
    render(page()); await on('gcode');
    expect(screen.getByTestId('email-code-input')).toBeTruthy();
    expect(h.send).not.toHaveBeenCalled();
  });

  it('the emailed link opened in a new tab goes on to the read with the photo from the phone', async () => {
    keep({ s: 'gate', hist: ['type', 'start'], from: 'flyer', photoFrom: 'flyer' }, { photo: true, name: 'Mine' });
    h.db.set('flyer', new Blob(['p'], { type: 'image/webp' }));
    h.user = { id: 'u1' };
    render(page(false)); await on('check');
    expect(h.invoke).toHaveBeenCalledTimes(1);
    expect(loadDraft()?.a.name).toBe('Mine');
  });

  it('two taps on a link start one read; a person sends the link and nothing else', async () => {
    h.user = { id: 'u1' };
    let answer: (v: unknown) => void = () => {};
    h.invoke.mockImplementation(() => new Promise((r) => { answer = r; }));
    keep({ s: 'start' }, { url: 'example.com/your-course' });
    render(page()); await on('start');
    const btn = await screen.findByRole('button', { name: 'Read this link' });
    act(() => { btn.click(); btn.click(); });
    await on('read');
    await waitFor(() => expect(h.invoke).toHaveBeenCalledTimes(1));
    expect(h.invoke.mock.calls[0]).toEqual(['event-smart-import', expect.objectContaining({ body: { event_link: 'https://example.com/your-course' } })]);
    await act(async () => { answer({ data: { ok: false, error: 'no_fields_extracted' }, error: null }); });
    await screen.findByText('We found nothing to fill in');
    expect(h.invoke).toHaveBeenCalledTimes(1);
  });

  it('Cancel drops the late answer: what is typed after it stays', async () => {
    h.user = { id: 'u1' };
    let answer: (v: unknown) => void = () => {};
    h.invoke.mockImplementation(() => new Promise((r) => { answer = r; }));
    keep({ s: 'start', hist: ['type'] });
    render(page()); await on('start');
    await screen.findByRole('button', { name: /Pick your flyer photo/ });
    pickFlyer(); await on('read');
    await waitFor(() => expect(h.invoke).toHaveBeenCalled());
    tap('Cancel'); await on('start');
    tap(/^Type it in yourself/); await on('name');
    type('Course name', 'Typed after');
    await act(async () => { answer(GOOD); });
    expect(loadDraft()).toMatchObject({ s: 'name', a: { name: 'Typed after', t1s: '', photo: true } });
  });

  it.each([
    [{ reason: 'daily_limit' }, 429, /reading used up/], [{ reason: 'pot_empty' }, 503, 'We could not read it'], [{ reason: 'busy' }, 429, 'We could not read it'], [null, 500, 'We could not read it'],
  ])('a refused read (%j) keeps the photo and opens typing', async (body, status, title) => {
    h.user = { id: 'u1' };
    h.invoke.mockResolvedValue({ data: null, error: { context: new Response(JSON.stringify(body), { status }) } });
    keep({ s: 'start' });
    render(page()); await on('start');
    await screen.findByRole('button', { name: /Pick your flyer photo/ });
    pickFlyer(); await on('read');
    await screen.findByText(title);
    expect(document.body.textContent).not.toMatch(/price/i);
    tap('Type it in'); await on('name');
    expect(loadDraft()?.a).toMatchObject({ photo: true, link: 'https://example.com/book' });
  });

  it('a read cut off by a reload is not sent again until Try again is tapped', async () => {
    h.user = { id: 'u1' };
    keep({ s: 'read', from: 'flyer', photoFrom: 'flyer' }, { photo: true });
    h.db.set('flyer', new Blob(['p'], { type: 'image/webp' }));
    render(page()); await on('read');
    await screen.findByRole('button', { name: /try again/i });
    expect(h.invoke).not.toHaveBeenCalled();
    tap(/try again/i); await on('check');
    expect(h.invoke).toHaveBeenCalledTimes(1);
  });

  it('a tab that slept through another tab\'s read takes its answers, reads nothing and overwrites nothing', async () => {
    keep({ s: 'gate', hist: ['type', 'start'], from: 'flyer' }, { photo: false });
    const { rerender } = render(page()); await on('gate');
    keep({ s: 'check', hist: ['type', 'start'], from: 'flyer' }, { name: 'From the other tab' }); // no storage event arrives
    h.user = { id: 'u1' };
    rerender(page()); await on('check');
    expect(h.invoke).not.toHaveBeenCalled();
    expect(loadDraft()?.a.name).toBe('From the other tab');
  });

  it('typed in another tab while this one reads: the typing stays', async () => {
    h.user = { id: 'u1' };
    let answer: (v: unknown) => void = () => {};
    h.invoke.mockImplementation(() => new Promise((r) => { answer = r; }));
    keep({ s: 'start' }, { url: 'example.com/x' });
    render(page()); fireEvent.click(await screen.findByRole('button', { name: 'Read this link' })); await on('read');
    await waitFor(() => expect(h.invoke).toHaveBeenCalled());
    keep({ s: 'name' }, { name: 'Typed there' });
    await act(async () => { answer({ data: { ok: true, parsed: { title: 'Late', format: 'course' } }, error: null }); });
    await on('name');
    expect(loadDraft()?.a.name).toBe('Typed there');
  });

  it.each([
    ['no page, reading off', false, [], true], ['no page, reading on', true, [], false], ['one page, reading off', false, [{ id: 'a' }], false], ['two pages', true, [{ id: 'a' }, { id: 'b' }], false],
  ])('signed in, %s', async (_n, reads_on, pages, off) => {
    h.user = { id: 'u1' };
    h.rpc.mockResolvedValue({ data: { ok: true, reads_on, pages }, error: null });
    keep({ s: 'start' });
    render(page());
    const btn = await screen.findByRole('button', { name: /Pick your flyer photo/ });
    expect(btn.getAttribute('aria-disabled')).toBe(off ? 'true' : null);
    expect(screen.getByRole('button', { name: /^Type it in yourself/ })).toBeTruthy();
  });

  it('who may read is not known: reading is offered and the server decides', async () => {
    h.user = { id: 'u1' };
    h.rpc.mockResolvedValue({ data: null, error: { message: 'missing' } });
    keep({ s: 'start' });
    render(page());
    await waitFor(() => expect(screen.getByRole('button', { name: /Pick your flyer photo/ }).getAttribute('aria-disabled')).toBeNull(), { timeout: 4000 });
  });

  it('no signal: says so, keeps what is typed, and venues can still be typed', async () => {
    net(false);
    keep({ s: 'venue', hist: ['type'], chain: true }, { ...FULL, venue: '', venueId: '' });
    render(page()); await on('venue');
    tap(/^Not there\? Add a venue/); await on('addvenue');
    type('Venue name', 'My Hall'); type('Postcode or map link', 'N1 9GU');
    tap('Use this venue'); await on('venue');
    expect(loadDraft()?.a).toMatchObject({ venue: 'My Hall', venueId: '', vpost: 'N1 9GU', name: 'Typed name' });
  });

  it('a venue list that fails can be tried again', async () => {
    h.publicVenues.mockRejectedValue(new Error('x'));
    keep({ s: 'venue' }, { name: 'Typed name' });
    render(page());
    const again = await screen.findByRole('button', { name: /try again/i }, { timeout: 4000 });
    h.publicVenues.mockResolvedValue([{ id: 'v9', name: 'Back Again' }]);
    fireEvent.click(again);
    await screen.findByRole('button', { name: /Back Again/ });
  });

  it('a typed venue close to one on the list is asked about', async () => {
    keep({ s: 'addvenue', hist: ['type', 'venue'] }, { vname: 'New name', vpost: 'e16an' });
    render(page()); await on('addvenue');
    await waitFor(() => expect(h.publicVenues).toHaveBeenCalled());
    await act(async () => {});
    tap('Use this venue');
    await screen.findByText('Is it the same place?');
    tap('Yes, use that one'); await on('venue');
    expect(loadDraft()?.a).toMatchObject({ venue: 'Example Hall', venueId: 'v1' });
  });

  it.each([['abc', 'true'], ['e16an', null], ['https://maps.app.goo.gl/x', null]])('venue postcode %s is checked on the screen it is typed on', async (vpost, off) => {
    keep({ s: 'addvenue', hist: ['type', 'venue'] }, { vname: 'New name', vpost });
    render(page()); await on('addvenue');
    expect(screen.getByRole('button', { name: 'Use this venue' }).getAttribute('aria-disabled')).toBe(off);
  });

  it('a new visit shows the first screen with Carry on; a reload opens the same screen', async () => {
    keep({ s: 'price', hist: ['type', 'start'] }, { name: 'Typed name', amt: '6' });
    const { unmount } = render(page(false)); await on('type');
    tap('Carry on'); await on('check');
    unmount();
    keep({ s: 'price', hist: ['type', 'start'] }, { name: 'Typed name', amt: '6' });
    render(page()); await on('price');
    expect((screen.getByLabelText(/amount$/) as HTMLInputElement).value).toBe('6');
    tap('Back'); await on('start');
    tap('Back'); await on('type');
    expect(loadDraft()?.a.amt).toBe('6');
  });

  it('storage that refuses is said on the screen, and never "Saved on this phone"', async () => {
    keep({ s: 'name' });
    render(page()); await on('name');
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('full'); });
    type('Course name', 'Sunday Steps');
    await screen.findByText(/not keeping your answers/);
    expect(screen.queryByText('Saved on this phone.')).toBeNull();
    expect((screen.getByLabelText('Course name') as HTMLInputElement).value).toBe('Sunday Steps');
  });

  it('a photo that is gone from the phone is asked for again', async () => {
    keep({ s: 'check', photoFrom: 'own' }, FULL);
    render(page()); await on('check');
    await screen.findByText('Add a photo');
  });

  it('a picture that will not open says why', async () => {
    h.shrink.mockResolvedValue({ problem: 'That file is empty.' });
    keep({ s: 'start' });
    render(page()); await on('start');
    pickFlyer();
    await screen.findByText('That file is empty.');
    expect(loadDraft()?.a.photo ?? false).toBe(false);
  });
  it.each([['signed in', { id: 'u1' }, 1], ['signed out', null, 0]] as const)('Throw away, %s: the account copy is emptied only for a signed-in person', async (_n, user, calls) => {
    h.user = user;
    keep({ s: 'drafts', hist: ['type'] }, { name: 'Sunday Steps' });
    const { key } = loadDraft()!;
    render(page());
    await on('drafts');
    tap('Throw away'); tap('Yes, throw it away');
    const sent = h.rpc.mock.calls.filter(([f]) => f === 'course_everyone_discard_v1');
    expect(sent).toHaveLength(calls);
    if (calls) expect(sent[0][1]).toEqual({ p_draft_key: key });
    expect(loadDraft()?.a.name ?? '').toBe('');
  });
  it('typing after a flyer read and Back no longer says it came from the flyer (P968)', () => {
    let v = step({ d: { ...newDraft(), s: 'start', hist: ['type'], a: BLANK }, sheet: '', one: '' }, 'flyer', {});
    v = step(v, 'begin', { to: 'read', from: 'flyer' });
    v = step(step(v, 'found', { fill: { name: 'One' }, oldDates: false }), 'back');
    expect(v.d.s).toBe('start');
    expect(step(v, 'hand').d.from).toBe('');
  });
});
