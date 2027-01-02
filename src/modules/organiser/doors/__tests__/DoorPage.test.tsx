// @vitest-environment jsdom
/**
 * The organiser front door, whole: the real page, screens, email box and calls, with fakes only at the network
 * (supabase.rpc, supabase.functions.invoke, supabase.auth) and at the picture re-encode (jsdom has no canvas).
 */
import { useSyncExternalStore, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

type Reply = { data: unknown; error: null | { message: string; code?: string }; status?: number };
const h = vi.hoisted(() => {
  const listeners = new Set<() => void>();
  return {
    user: null as null | { id: string; email: string; last_sign_in_at?: string },
    /** The session's token: only its `amr` is read (did this sign-in prove the mailbox?). */
    session: null as null | { access_token: string },
    listeners,
    signIn(u: null | { id: string; email: string; last_sign_in_at?: string }) { this.user = u; listeners.forEach((l) => l()); },
    rpc: vi.fn(), invoke: vi.fn(), otp: vi.fn(), verify: vi.fn(), track: vi.fn(), terms: vi.fn(), report: vi.fn(),
  };
});
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: h.rpc, functions: { invoke: h.invoke }, auth: { signInWithOtp: h.otp, verifyOtp: h.verify }, from: vi.fn() } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: useSyncExternalStore((l) => { h.listeners.add(l); return () => h.listeners.delete(l); }, () => h.user), session: h.session, authStatus: 'ready' }) }));
vi.mock('@/lib/featureFlags', async (orig) => { const m = await orig<typeof import('@/lib/featureFlags')>(); return { ...m, flags: { ...m.flags, organiserDoor: true } }; });
vi.mock('@/lib/trackAuthStep', () => ({ trackAuthStep: h.track }));
vi.mock('@/lib/termsConsent', async (orig) => ({ ...(await orig<typeof import('@/lib/termsConsent')>()), acceptTerms: h.terms }));
vi.mock('@/lib/reportClientErrorLazy', () => ({ reportClientErrorLazy: h.report }));
vi.mock('@/lib/blankness', async (orig) => ({ ...(await orig<typeof import('@/lib/blankness')>()), isBlankImage: async () => false }));
vi.mock('../../shared/publicVenues', async (orig) => ({ ...(await orig<typeof import('../../shared/publicVenues')>()), useVenueOptions: () => ({ data: [{ id: 'v1', name: 'The Dock', neighbourhood: 'Holbeck', city_name: 'Leeds', address: null, postcode: null }] }) }));
vi.mock('../../shared/flyerModel', async (orig) => ({ ...(await orig<typeof import('../../shared/flyerModel')>()), checkFlyerBytes: async () => null, reencodeFlyer: async () => ({ blob: new Blob(['f'], { type: 'image/jpeg' }) }) }));
vi.mock('../../edit-in-place/organiserPhotoModel', async (orig) => ({ ...(await orig<typeof import('../../edit-in-place/organiserPhotoModel')>()), reencodePhoto: async () => ({ blob: new Blob(['p'], { type: 'image/jpeg' }) }) }));
vi.mock('../../shared/VenueMiniMap', () => ({ default: () => <div /> }));

import DoorPage from '../DoorPage';
import { organiserHomeQueryKey } from '../../shared/selfServeApi';
import { DOOR_STORE_KEY, EMPTY_ANSWERS, freshStored, type Answers, type DoorStep, type Stored } from '../doorModel';

const ANA = { id: 'u1', email: 'ana@example.com' };
const FULL: Answers = {
  ...EMPTY_ANSWERS, email: 'ana@example.com', name: 'Ritmo Leeds', townText: 'Leeds', town: { id: 'c-leeds', name: 'Leeds' }, photoUrl: 'https://img.example/logo.jpg',
  event: 'Bachata Tuesday', date: '2099-01-13', starts: '19:30', ends: '23:00', venueText: 'dock', venue: { id: 'v1', name: 'The Dock' }, flyerUrl: 'https://img.example/flyer.jpg', pay: ['door'], price: '8',
};
const LIVE = { ok: true, outcome: 'created', organiser_id: 'o1', slug: 'ritmo-leeds', display_name: 'Ritmo Leeds' };
const FAIL = 'Something went wrong. Nothing was saved. Your answers are kept, tap again.';
const ok = (data: unknown): Reply => ({ data, error: null, status: 200 });
const refuse = (reason: string, more = {}) => ok({ ok: false, reason, ...more });
/** What PostgREST answers a signed-out caller, read from production. */
const signedOut = (fn: string): Reply => ({ data: null, error: { code: '42501', message: `permission denied for function ${fn}` }, status: 401 });

/** The save's answers, in turn; the last one repeats. */
let saves: (Reply | (() => Promise<Reply>))[];
let venueReply: () => Reply;
let owned: unknown[];
/** The match check, the claim rule's hint, my requests, and the answers to a claim and a request. */
let matches: Reply; let hint: string | null; let mine: unknown[];
let claimReply: () => Reply | Promise<Reply>; let askReply: () => Reply | Promise<Reply>;
const calls = (fn: string) => h.rpc.mock.calls.filter(([f]) => f === fn).map(([, args]) => args as Record<string, unknown>);
/** What the sign-in claim (claim_my_organisers_v1) links. */
let claimed: { organiser_id: string; name: string }[];
/** A session token whose sign-in was an emailed code or link ('otp') or a password. */
const token = (method: string) => ({ access_token: `h.${btoa(JSON.stringify({ amr: [{ method, timestamp: 1 }] }))}.s` });
const saveCalls = () => h.rpc.mock.calls.filter(([fn]) => fn === 'organiser_setup_v1').map(([, args]) => args as { p_setup_key: string; p_setup: Record<string, unknown> });
const steps = () => h.track.mock.calls.map(([s]) => (s as { step: string }).step);
const stored = () => JSON.parse(localStorage.getItem(DOOR_STORE_KEY) ?? 'null') as Stored | null;
const seed = (step: DoorStep, a: Partial<Answers> = {}, more: Partial<Stored> = {}) => localStorage.setItem(DOOR_STORE_KEY, JSON.stringify({ ...freshStored('u1'), step, a: { ...FULL, ...a }, ...more }));

function Landed() { const l = useLocation(); return <div data-testid="landed">{l.pathname + l.search}</div>; }
let client: QueryClient;
/** The home answer read before the page existed. Left cached, the organiser home sends the person back to set-up. */
const staleHome = () => client.getQueriesData({ queryKey: organiserHomeQueryKey('u1') }).filter(([, d]) => d !== undefined);
const open = () => render(
  <QueryClientProvider client={(client = new QueryClient({ defaultOptions: { queries: { retryDelay: 1 } } }))}>
    <MemoryRouter initialEntries={['/add-events']}><Routes><Route path="/add-events" element={<DoorPage />} /><Route path="*" element={<Landed />} /></Routes></MemoryRouter>
  </QueryClientProvider>,
);
const reload = () => { cleanup(); return open(); };
const title = (t: string | RegExp) => screen.findByRole('heading', { name: t }, { timeout: 3000 });
const tap = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const box = (label: string) => (screen.getByLabelText(label) as HTMLInputElement).value;
const file = () => fireEvent.change(screen.getByTestId('door-file'), { target: { files: [new File(['x'], 'a.jpg', { type: 'image/jpeg' })] } });
const TITLES: Record<string, string> = { name: 'Name your page', photo: 'Your logo or photo', event: 'Your first event', venue: 'Venue', flyer: 'Flyer', pay: 'How do dancers pay?' };

beforeEach(() => {
  localStorage.clear(); sessionStorage.clear();
  for (const f of [h.rpc, h.invoke, h.otp, h.verify, h.track, h.terms, h.report]) f.mockReset();
  h.user = ANA; h.session = null; saves = [ok(LIVE)]; owned = []; claimed = [];
  matches = ok({ ok: true, items: [] }); hint = 'email_differs'; mine = [];
  claimReply = () => ok({ organiser_id: 'p1', already_claimed: false }); askReply = () => ok({ request_id: 'r1', status: 'open' });
  venueReply = () => ok({ ok: true, city_id: 'c-leeds', nearby: [], venues: [{ id: 'v1', name: 'The Dock', postcode: 'LS1 1AA', city_name: 'Leeds' }, { id: 'v2', name: 'Far Hall', postcode: 'M1 1AE', city_name: 'Manchester' }] });
  h.rpc.mockImplementation(async (fn: string, args: Record<string, unknown>) => {
    if (fn === 'organiser_home_v1') return ok({ today: '', organisers: owned });
    if (fn === 'organiser_name_matches_v1') return matches;
    if (fn === 'organiser_claim_hints_v1') return ok(hint ? [{ organiser_id: 'p1', hint }] : []);
    if (fn === 'list_organiser_access_requests_v1') return ok(mine);
    if (fn === 'claim_organiser_v1') return claimReply();
    if (fn === 'request_organiser_access_v1') return askReply();
    if (fn === 'claim_my_organisers_v1') { if (claimed.length) owned = [{ id: claimed[0].organiser_id }]; return ok({ status: 'ok', claimed }); }
    if (fn === 'search_towns_v1') {
      const all = [['c-leeds', 'Leeds', 'GB', 'United Kingdom'], ['geo:4', 'Leesburg', 'US', 'United States'], ['geo:5', 'Leeming', 'GB', 'United Kingdom'], ['geo:1275339', 'Mumbai', 'IN', 'India'], ['geo:2651817', 'Croydon', 'GB', 'United Kingdom', 'London']];
      return ok(all.filter(([, n]) => n.toLowerCase().startsWith(String(args.p_query).toLowerCase())).map(([town_key, town_name, country_code, country_name, big_city = null]) => ({ town_key, town_name, country_code, country_name, big_city, city_id: null, city_slug: null })));
    }
    if (fn === 'organiser_setup_venue_check_v1') return venueReply();
    if (fn === 'organiser_setup_v1') { const next = saves.length > 1 ? saves.shift()! : saves[0]; return typeof next === 'function' ? next() : next; }
    throw new Error(`unexpected ${fn}`);
  });
  h.invoke.mockResolvedValue({ data: { ok: true, publicUrl: 'https://img.example/new.jpg' }, error: null });
  h.otp.mockResolvedValue({ error: null }); h.verify.mockResolvedValue({ error: null });
});
afterEach(cleanup);

describe('from the kind list of /add-course', () => {
  const fromList = () => render(
    <QueryClientProvider client={(client = new QueryClient({ defaultOptions: { queries: { retryDelay: 1 } } }))}>
      <MemoryRouter initialEntries={['/add-course', { pathname: '/add-events', state: { fromKinds: true } }]} initialIndex={1}><Routes><Route path="/add-events" element={<DoorPage />} /><Route path="*" element={<Landed />} /></Routes></MemoryRouter>
    </QueryClientProvider>,
  );
  const landed = async () => expect((await screen.findByTestId('landed')).textContent).toBe('/add-course');
  it('signed out: the email at once, Back is the list, and a later direct visit has the welcome page', async () => {
    h.user = null; fromList();
    await title(/your email/);
    type('Your email', 'ana@example.com'); tap('Back'); await landed();
    cleanup(); open(); await title('Put your dance events on Bachata Calendar');
    expect(stored()?.a.email).toBe('ana@example.com');
  });
  it('signed out with a set-up half done: nothing of it is reset', async () => {
    h.user = null; seed('venue', {}, { uid: null }); fromList();
    await title(/your email/); tap('Back'); await landed();
    expect(stored()).toMatchObject({ step: 'email', resume: 'venue', a: { name: FULL.name } });
  });
  it('signed in: the page name as today, and Back is the list', async () => {
    fromList(); await title('Name your page'); tap('Back'); await landed();
  });
});

describe('who sees what', () => {
  it('signed out: door, email, ONE code across a reload, name step, consent once', async () => {
    h.user = null; open();
    await title('Put your dance events on Bachata Calendar');
    tap('Add your events'); await title(/your email/);
    type('Your email', 'nope'); tap('Email me a code');
    expect(screen.getByRole('alert').textContent).toBe('Enter a valid email, like name@example.com.');
    expect(box('Your email')).toBe('nope');
    type('Your email', 'Ana@example.com'); tap('Email me a code');
    await title('Check your email');
    await waitFor(() => expect(steps()).toEqual(['org_email']));
    expect(h.otp).toHaveBeenCalledTimes(1);
    expect(h.otp.mock.calls[0][0].options.emailRedirectTo).toContain('/auth/callback?returnTo=%2Fadd-events');
    reload(); await title('Check your email');
    expect(await screen.findByTestId('email-code-input')).toBeTruthy();
    expect(h.otp).toHaveBeenCalledTimes(1);
    h.verify.mockResolvedValueOnce({ error: { message: 'Token has expired or is invalid', status: 403 } });
    type('The code from your email', '123456'); fireEvent.click(screen.getByTestId('email-code-verify'));
    await screen.findByText(/That code did not work/);
    expect(screen.getByText('Ana@example.com')).toBeTruthy();
    h.verify.mockImplementation(async () => { act(() => h.signIn(ANA)); return { error: null }; });
    fireEvent.click(screen.getByTestId('email-code-verify'));
    await title('Name your page');
    await waitFor(() => expect(h.terms).toHaveBeenCalledTimes(1));
    expect(steps()).toEqual(['org_email', 'org_code']);
  });
  it('a code that could not be sent is not counted, and a reload tries again', async () => {
    h.user = null; h.otp.mockResolvedValueOnce({ error: { message: 'x' } });
    seed('code', {}, { uid: null }); open();
    await screen.findByText(/could not send the code/);
    expect(steps()).toEqual([]);
    reload(); await screen.findByTestId('email-code-input');
    expect(h.otp).toHaveBeenCalledTimes(2);
  });
  it('the emailed link: back at the name step with the typed answers, counted as proven', async () => {
    seed('code', { name: 'Ritmo Leeds' }, { uid: null, sentTo: 'ana@example.com', fired: ['org_email'] }); open();
    await title('Name your page');
    expect(box('Name')).toBe('Ritmo Leeds');
    expect(h.otp).not.toHaveBeenCalled();
    expect(steps()).toEqual(['org_code']);
    expect(h.terms).toHaveBeenCalledTimes(1);
  });
  it('a signed-in dancer skips the email step', async () => { open(); await title('Name your page'); expect(h.otp).not.toHaveBeenCalled(); });
  it('a person with a page goes to the organiser home', async () => {
    owned = [{ id: 'o9' }]; open();
    expect((await screen.findByTestId('landed')).textContent).toBe('/account/p3');
  });
  it('the page read fails: carries on as "no page"', async () => {
    const base = h.rpc.getMockImplementation()!;
    h.rpc.mockImplementation((fn: string, args: never) => (fn === 'organiser_home_v1' ? Promise.resolve({ data: null, error: { message: 'down' } }) : base(fn, args)));
    open(); await title('Name your page');
  });
  it('nothing is tappable while the door does not know who is here', async () => {
    h.rpc.mockImplementation(() => new Promise(() => {})); open();
    await screen.findByText('Loading');
    expect(screen.queryAllByRole('button').filter((b) => !b.closest('[aria-hidden="true"]') && b.getAttribute('aria-label') !== 'Back')).toEqual([]);
  });
});

describe('the whole set-up', () => {
  it('six steps, one save, each funnel step once, storage cleared', async () => {
    open(); await title('Name your page');
    tap('Next'); expect(screen.getAllByRole('alert').map((e) => e.textContent)).toEqual(['Add a name.', 'Choose your town from the list.']);
    type('Name', 'Ritmo Leeds'); type('Town or city', 'lee');
    fireEvent.click(await screen.findByRole('button', { name: 'Leeds, United Kingdom' }));
    tap('Next'); await title('Your logo or photo');
    tap('Next'); expect(screen.getByRole('alert').textContent).toBe('Add a logo to continue.');
    file(); await screen.findByRole('button', { name: 'Change picture' });
    tap('Next'); await title('Your first event');
    type('Event name', 'Bachata Tuesday'); type('Date', '2099-01-13'); type('Starts', '19:30'); type('Ends', '23:00');
    tap('Next'); await title('Venue');
    expect((await screen.findByRole('button', { name: /The Dock/ })).textContent).toBe('The DockHolbeck, Leeds');
    expect(screen.getByRole('button', { name: /Far Hall/ }).textContent).toBe('Far HallM1 1AE, Manchester');
    tap(/The Dock/); tap('Next'); await title('Flyer');
    file(); await screen.findByRole('button', { name: 'Change flyer' });
    tap('Next'); await title('How do dancers pay?');
    tap('Pay at the door'); type('Price', '8.50');
    expect(saveCalls()).toEqual([]);
    tap('Make my page live');
    await title(/live/);
    expect(saveCalls()).toHaveLength(1);
    expect(saveCalls()[0].p_setup).toEqual({
      name: 'Ritmo Leeds', city: 'c-leeds', photo_url: 'https://img.example/new.jpg', venue: { id: 'v1' },
      event: { name: 'Bachata Tuesday', date: '2099-01-13', start_time: '19:30', end_time: '23:00', flyer_url: 'https://img.example/new.jpg' },
      pay: { methods: ['door'], price: 8.5 },
    });
    expect(steps()).toEqual(['org_name', 'org_photo', 'org_event', 'org_venue', 'org_flyer', 'org_pay', 'org_live']);
    expect(stored()).toBeNull();
    expect(screen.getByText('Ritmo Leeds and Bachata Tuesday are on the calendar.')).toBeTruthy();
    tap('Go to my home'); await title('Ritmo Leeds');
    expect(staleHome()).toEqual([]);
    tap(/Add a few words/); expect(screen.getByTestId('landed').textContent).toMatch(/^\/account\/p3/);
  });
  it('towns of any country, each with its country; a part of a city names it; an unlisted town gets its own note', async () => {
    open(); await title('Name your page');
    type('Town or city', 'lee');
    await screen.findByRole('button', { name: 'Leeds, United Kingdom' });
    expect(screen.getByRole('button', { name: 'Leesburg, United States' })).toBeTruthy();
    type('Town or city', 'Croy');
    expect((await screen.findByRole('button', { name: /Croydon/ })).textContent).toBe('Croydon, under LondonLondon, United Kingdom');
    type('Town or city', 'Atlantis');
    expect(await screen.findByText(/We don.t have that town in our list yet/)).toBeTruthy();
    expect(screen.queryByText(/No town called/)).toBeNull();
    tap('Next'); await title('Name your page');
    expect(box('Town or city')).toBe('Atlantis');
  });
  it('too many town searches: its own words, the typing kept', async () => {
    const base = h.rpc.getMockImplementation()!;
    h.rpc.mockImplementation((f: string, args: never) => (f === 'search_towns_v1' ? Promise.resolve({ data: null, error: { code: '54000', message: 'rate_limited' }, status: 400 }) : base(f, args)));
    seed('name', { town: null, townText: 'Mumb' }); open(); await title('Name your page');
    expect((await screen.findByRole('alert')).textContent).toBe('Too many town searches. Wait a minute, then try again.');
    tap('Next'); expect(screen.getAllByRole('alert')).toHaveLength(1);
    expect(box('Town or city')).toBe('Mumb');
  });
});

describe('the final save', () => {
  it('a double tap sends one call', async () => {
    let answer!: (r: Reply) => void;
    saves = [() => new Promise<Reply>((r) => { answer = r; })];
    seed('pay'); open(); await title('How do dancers pay?');
    const b = screen.getByRole('button', { name: 'Make my page live' });
    fireEvent.click(b); fireEvent.click(b);
    await waitFor(() => expect(b.getAttribute('aria-disabled')).toBe('true'));
    fireEvent.click(b);
    expect(saveCalls()).toHaveLength(1);
    await act(async () => answer(ok(LIVE)));
    await title(/live/);
    expect(saveCalls()).toHaveLength(1);
  });
  it('a lost reply: answers kept, the retry sends the same key, a replay ends on "You\'re live"', async () => {
    saves = [() => Promise.reject(new Error('Failed to fetch')), ok({ ...LIVE, replayed: true })];
    seed('pay'); open(); await title('How do dancers pay?');
    tap('Make my page live');
    expect((await screen.findByRole('alert')).textContent).toBe(FAIL);
    expect(stored()?.a).toEqual(FULL);
    expect(h.report).toHaveBeenCalledTimes(1);
    reload(); await title('How do dancers pay?');
    tap('Make my page live'); await title(/live/);
    const [one, two] = saveCalls();
    expect(two).toEqual(one);
    expect(steps().filter((s) => s === 'org_live')).toHaveLength(1);
  });
  it('name taken: the line and "Change the name"; every other answer kept; saving again works', async () => {
    saves = [refuse('name_taken'), ok(LIVE)];
    seed('pay'); open(); await title('How do dancers pay?');
    tap('Make my page live');
    expect((await screen.findByRole('alert')).textContent).toBe('Another organiser page already has that name. Try another.');
    tap('Change the name'); await title('Name your page');
    expect(screen.getByRole('alert').textContent).toBe('Another organiser page already has that name. Try another.');
    expect(stored()?.a).toEqual(FULL);
    type('Name', 'Ritmo Leeds Two'); expect(screen.queryByRole('alert')).toBeNull();
    for (const s of ['photo', 'event', 'venue', 'flyer', 'pay']) { tap('Next'); await title(TITLES[s]); }
    tap('Make my page live'); await title(/live/);
    expect(saveCalls()[1].p_setup).toEqual({ ...saveCalls()[0].p_setup, name: 'Ritmo Leeds Two' });
    expect(saveCalls()[1].p_setup_key).toBe(saveCalls()[0].p_setup_key);
  });
  it('uploads fine but the save fails: the links are kept and the retry uploads nothing', async () => {
    saves = [{ data: null, error: { message: 'boom', code: 'XX000' }, status: 500 }, ok(LIVE)];
    seed('flyer', { flyerUrl: '' }); open(); await title('Flyer');
    file(); await screen.findByRole('button', { name: 'Change flyer' }); tap('Next');
    await title('How do dancers pay?'); tap('Make my page live');
    expect((await screen.findByRole('alert')).textContent).toBe(FAIL);
    expect(stored()?.a).toEqual({ ...FULL, flyerUrl: 'https://img.example/new.jpg' });
    tap('Make my page live'); await title(/live/);
    expect(h.invoke).toHaveBeenCalledTimes(1);
  });
  it('the event date passed while the set-up waited: the event step says so, nothing is sent or lost', async () => {
    seed('pay', { date: '2020-01-01' }); open(); await title('How do dancers pay?');
    tap('Make my page live'); await title('Your first event');
    expect(screen.getByRole('alert').textContent).toBe('Pick a date that is today or later.');
    expect(saveCalls()).toEqual([]);
    expect(stored()?.a).toEqual({ ...FULL, date: '2020-01-01' });
  });
  it.each([
    ['photo_required', {}, 'photo', 'Add a logo to continue.'], ['event_invalid', { detail: 'times_invalid' }, 'event', 'Add a start and end time.'],
    // city_not_found and city_not_uk: the note below, not a line (venue_not_uk is never returned now).
    ['town_needed', {}, 'venue', 'We do not know which town that venue is in. Choose another, or add it as a new venue.'],
    ['limit_reached', {}, 'pay', 'That is the limit for today. Try again tomorrow, or message us on WhatsApp.'], ['brand_new', {}, 'pay', FAIL],
  ])('%s opens its step with every answer kept', async (reason, more, step, line) => {
    saves = [refuse(reason, more)]; seed('pay'); open(); await title('How do dancers pay?');
    tap('Make my page live');
    expect((await screen.findByRole('alert')).textContent).toBe(line);
    await title(TITLES[step]);
    expect(stored()?.a).toEqual(FULL);
  });
  it.each(['city_not_found', 'city_not_uk'])('%s: back at the town, and the screen says why', async (reason) => {
    saves = [refuse(reason)]; seed('pay'); open(); await title('How do dancers pay?');
    tap('Make my page live'); await title('Name your page');
    expect(screen.getByText(/We don.t have that town in our list yet/)).toBeTruthy();
    expect(stored()?.a).toEqual(FULL);
  });
  it('town_needed: asks for the town, keeps every answer, and the second save carries the town picked', async () => {
    const FAR = { id: null, name: 'Far Barn', lat: 19.9, lng: 72.1, address: '1 Track', postcode: '', city_name: '' } as const;
    saves = [refuse('town_needed'), ok(LIVE)];
    seed('pay', { venue: FAR, town: { id: 'geo:1275339', name: 'Mumbai', code: 'IN', country: 'India' }, townText: 'Mumbai', price: '500' }); open(); await title('How do dancers pay?');
    fireEvent.click(screen.getByRole('button', { name: /Currency INR/ })); tap(/Dollar/);
    tap('Make my page live');
    await screen.findByText('Which town is it in? Your event cannot go public without it.');
    expect(screen.queryByText(FAIL)).toBeNull();
    tap('Add the town'); await screen.findByTestId('venue-add-city');
    expect((screen.getByTestId('venue-add-name') as HTMLInputElement).value).toBe('Far Barn');
    expect((screen.getByTestId('venue-add-street') as HTMLInputElement).value).toBe('1 Track');
    const picks = await screen.findByTestId('town-picks', {}, { timeout: 3000 });
    fireEvent.click(picks.querySelector('button')!);
    await waitFor(() => expect((screen.getByTestId('venue-add-save') as HTMLButtonElement).disabled).toBe(false), { timeout: 3000 });
    fireEvent.click(screen.getByTestId('venue-add-save'));
    await title('How do dancers pay?'); tap('Make my page live'); await title(/live/);
    expect(saveCalls()[0].p_setup.pay).toEqual({ methods: ['door'], price: 500, currency: 'USD' });
    // The town question does not undo the currency chosen.
    expect(saveCalls()[1].p_setup.pay).toEqual(saveCalls()[0].p_setup.pay);
    expect(saveCalls()[1].p_setup.venue).toEqual({ name: 'Far Barn', lat: 19.9, lng: 72.1, address: '1 Track', city_name: 'geo:1275339' });
    expect(saveCalls()[1].p_setup_key).toBe(saveCalls()[0].p_setup_key);
  });
  it('a listed Madrid venue: the price is in euros, a tap offers others, a typed sign chooses', async () => {
    seed('pay', { venue: { id: 'v9', name: 'Sala Azul' }, price: '12' });
    venueReply = () => ok({ ok: true, nearby: [], venues: [{ id: 'v9', name: 'Sala Azul', postcode: '28012', city_name: 'Madrid', country: 'ES' }] });
    open(); await title('How do dancers pay?');
    fireEvent.click(await screen.findByRole('button', { name: 'Currency EUR, change' }));
    tap(/Dollar/); expect(screen.getByRole('button', { name: 'Currency USD, change' })).toBeTruthy();
    fireEvent.change(screen.getByRole('textbox', { name: 'Price' }), { target: { value: '\u20ac12' } });
    expect(screen.getByRole('button', { name: 'Currency EUR, change' })).toBeTruthy();
    expect((screen.getByRole('textbox', { name: 'Price' }) as HTMLInputElement).value).toBe('12');
    tap('Make my page live'); await title(/live/);
    expect(saveCalls()[0].p_setup.pay).toEqual({ methods: ['door'], price: 12, currency: 'EUR' });
  });
  it('already_owns_page opens the organiser home', async () => {
    saves = [refuse('already_owns_page', { organiser_id: 'o9' })]; seed('pay'); open(); await title('How do dancers pay?');
    tap('Make my page live');
    expect((await screen.findByTestId('landed')).textContent).toBe('/account/p3');
  });
  const HELD = { id: null, name: 'New Hall', lat: 53.8, lng: -1.5, address: '1 High St', postcode: 'LS1 1AA', city_name: 'Leeds' } as const;
  it.each([[/The Dock/, { id: 'v1' }], ['No, add mine', { name: 'New Hall', lat: 53.8, lng: -1.5, address: '1 High St', postcode: 'LS1 1AA', city_name: 'Leeds', confirm_new: true }]])('venue nearby: one tap on %s finishes the save', async (choice, venue) => {
    saves = [refuse('venue_nearby', { venues: [{ id: 'v1', name: 'The Dock', distance_m: 20 }] }), ok(LIVE)];
    seed('pay', { venue: HELD }); open(); await title('How do dancers pay?');
    tap('Make my page live'); await screen.findByText('Is it one of these?');
    expect(stored()?.a).toEqual({ ...FULL, venue: HELD });
    tap(choice); await title(/live/);
    expect(saveCalls()[1].p_setup.venue).toEqual(venue);
  });
});

describe('signed out (HTTP 401 with 42501): the email step, everything kept, then back', () => {
  /** Proves the email again and expects `step` with the same answers. */
  const proveAndReturn = async (step: string, a: Answers) => {
    await title(/your email/);
    expect(box('Your email')).toBe('ana@example.com');
    expect(stored()?.a).toEqual(a);
    tap('Email me a code'); await title('Check your email');
    await waitFor(() => expect(h.otp).toHaveBeenCalledTimes(1));
    type('The code from your email', '123456'); fireEvent.click(await screen.findByTestId('email-code-verify'));
    await title(TITLES[step]);
    expect(stored()?.a).toEqual(a);
  };
  it('the final save', async () => {
    saves = [signedOut('organiser_setup_v1'), ok(LIVE)];
    seed('pay'); open(); await title('How do dancers pay?');
    tap('Make my page live');
    await proveAndReturn('pay', FULL);
    tap('Make my page live'); await title(/live/);
    expect(saveCalls()[1]).toEqual(saveCalls()[0]);
    expect(h.invoke).not.toHaveBeenCalled();
    expect(h.report).not.toHaveBeenCalled();
  });
  it('the venue list', async () => {
    const fine = venueReply; venueReply = () => signedOut('organiser_setup_venue_check_v1');
    seed('venue'); open(); await title(/your email/);
    venueReply = fine;
    await proveAndReturn('venue', FULL);
    expect(box('Find it by name or area')).toBe('dock');
    await screen.findByRole('button', { name: /Far Hall/ });
  });
  it('the nearby check in the add-venue sheet', async () => {
    const place = { name: 'New Hall', street: '1 High St', postcode: 'LS1 1AA', city: 'Leeds', lat: 53.8, lng: -1.5 };
    h.invoke.mockResolvedValue({ data: { ok: true, results: [place] }, error: null });
    const fine = venueReply;
    seed('venue', { venue: null, venueText: '' }); open(); await title('Venue');
    await screen.findByRole('button', { name: /The Dock/ });
    tap('+ Add a venue');
    fireEvent.change(await screen.findByTestId('venue-add-box'), { target: { value: 'new hall' } });
    fireEvent.click(await screen.findByText('New Hall', {}, { timeout: 2000 }));
    venueReply = () => signedOut('organiser_setup_venue_check_v1');
    const saveOpen = () => waitFor(() => expect((screen.getByTestId('venue-add-save') as HTMLButtonElement).disabled).toBe(false), { timeout: 3000 });
    await screen.findByTestId('venue-add-save'); await saveOpen();
    fireEvent.click(screen.getByTestId('venue-add-save'));
    await title(/your email/);
    venueReply = fine;
    await proveAndReturn('venue', { ...FULL, venue: null, venueText: '' });
    tap('+ Add a venue');
    expect((await screen.findByTestId('venue-add-card')).textContent).toMatch(/^New Hall/);
    for (const [k, v] of [['street', '1 High St'], ['city', 'Leeds'], ['postcode', 'LS1 1AA']]) expect(screen.getByTestId(`venue-add-row-${k}`).textContent).toContain(v);
    await saveOpen();
    fireEvent.click(screen.getByTestId('venue-add-save'));
    await waitFor(() => expect(stored()?.a.venue).toEqual({ id: null, name: 'New Hall', lat: 53.8, lng: -1.5, address: '1 High St', postcode: 'LS1 1AA', city_name: 'Leeds' }));
    expect(h.rpc.mock.calls.map(([fn]) => fn)).not.toContain('organiser_create_venue_v1');
  });
  it.each(['photo', 'flyer'] as const)('the %s upload', async (step) => {
    h.invoke.mockResolvedValueOnce({ data: null, error: { context: { status: 401 } } });
    seed(step); open(); await title(TITLES[step]);
    file();
    await proveAndReturn(step, FULL);
  });
  it('another account proves its email instead: it starts clean', async () => {
    saves = [signedOut('organiser_setup_v1')]; seed('pay'); open(); await title('How do dancers pay?');
    tap('Make my page live'); await title(/your email/);
    act(() => h.signIn({ id: 'u2', email: 'bo@example.com' }));
    await title('Name your page');
    expect(box('Name')).toBe('');
    expect(stored()?.uid).toBe('u2');
  });
});

describe('uploads and resume', () => {
  it.each([[{ context: { status: 500 } }, 'The photo did not upload. Check your connection and try again. Your text is kept.'], [{ context: { status: 413 } }, 'The photo did not upload. Check your connection and try again. Your text is kept.']])('a failed upload keeps the old picture and the text', async (error, line) => {
    h.invoke.mockResolvedValue({ data: null, error }); seed('flyer'); open(); await title('Flyer');
    file(); expect((await screen.findByRole('alert')).textContent).toBe(line);
    expect(stored()?.a).toEqual(FULL);
  });
  it('a picture over 10 MB is refused before it is sent', async () => {
    seed('photo'); open(); await title('Your logo or photo');
    const big = new File(['x'], 'a.jpg', { type: 'image/jpeg' }); Object.defineProperty(big, 'size', { value: 11 * 1024 * 1024 });
    fireEvent.change(screen.getByTestId('door-file'), { target: { files: [big] } });
    expect((await screen.findByRole('alert')).textContent).toBe('That picture is too big. Choose one under 10 MB.');
    expect(h.invoke).not.toHaveBeenCalled();
    expect(stored()?.a).toEqual(FULL);
  });
  it.each(Object.keys(TITLES))('a reload on %s comes back to it with the typed text; Back keeps it too', async (step) => {
    seed(step as DoorStep); open(); await title(TITLES[step]);
    reload(); await title(TITLES[step]);
    expect(stored()?.a).toEqual(FULL);
    if (step === 'name') expect([box('Name'), box('Town or city')]).toEqual(['Ritmo Leeds', 'Leeds']);
    if (step === 'event') expect([box('Event name'), box('Date'), box('Starts'), box('Ends')]).toEqual(['Bachata Tuesday', '2099-01-13', '19:30', '23:00']);
    if (step === 'venue') expect(box('Find it by name or area')).toBe('dock');
    if (step === 'pay') expect(box('Price')).toBe('8');
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    await waitFor(() => expect(stored()?.step).not.toBe(step));
    expect(stored()?.a).toEqual(FULL);
  });
  it('another account on the same phone starts clean', async () => {
    seed('pay'); h.user = { id: 'u2', email: 'bo@example.com' }; open(); await title('Name your page');
    expect([box('Name'), box('Town or city')]).toEqual(['', '']);
  });
  it('proving the email again: a reload on the code step is no proof, and sends no second code', async () => {
    const T1 = '2026-12-01T10:00:00Z';
    h.user = { ...ANA, last_sign_in_at: T1 }; h.session = token('otp');
    saves = [refuse('email_not_proven')]; seed('pay'); open(); await title('How do dancers pay?');
    tap('Make my page live'); await title(/your email/);
    tap('Email me a code'); await title('Check your email');
    await waitFor(() => expect(stored()?.sentTo).toBe('ana@example.com'));
    reload(); await title('Check your email');
    expect(await screen.findByTestId('email-code-input')).toBeTruthy();
    expect(h.otp).toHaveBeenCalledTimes(1);
    expect(h.terms).not.toHaveBeenCalled();
    // A newer sign-in by password proves no mailbox; the emailed link does.
    h.user = { ...ANA, last_sign_in_at: '2026-12-02T10:00:00Z' }; h.session = token('password');
    reload(); await title('Check your email');
    expect(h.terms).not.toHaveBeenCalled();
    h.session = token('otp');
    reload(); await title('How do dancers pay?');
    expect(h.terms).toHaveBeenCalledTimes(1);
    expect(stored()?.a).toEqual(FULL);
    expect(stored()?.again).toBeNull();
  });
  it('proving the email again by typing the code ends it', async () => {
    h.user = { ...ANA, last_sign_in_at: 'x' }; h.session = token('otp');
    seed('code', {}, { sentTo: 'ana@example.com', resume: 'pay', again: 'x' }); open(); await title('Check your email');
    type('The code from your email', '123456'); fireEvent.click(screen.getByTestId('email-code-verify'));
    await title('How do dancers pay?');
    expect(h.terms).toHaveBeenCalledTimes(1);
  });
  it('after the code: the sign-in claim runs before the door decides, and its page opens the organiser home', async () => {
    h.user = null; claimed = [{ organiser_id: 'o7', name: 'Ritmo' }];
    seed('code', {}, { uid: null, sentTo: 'ana@example.com' }); open(); await title('Check your email');
    h.verify.mockImplementation(async () => { act(() => h.signIn(ANA)); return { error: null }; });
    type('The code from your email', '123456'); fireEvent.click(screen.getByTestId('email-code-verify'));
    expect((await screen.findByTestId('landed')).textContent).toBe('/account/p3');
    const names = h.rpc.mock.calls.map(([fn]) => fn);
    expect(names.indexOf('claim_my_organisers_v1')).toBeLessThan(names.indexOf('organiser_home_v1'));
    expect(names.filter((n) => n === 'claim_my_organisers_v1')).toHaveLength(1);
  });
  const failing = (fn: string) => { const base = h.rpc.getMockImplementation()!; let down = true; h.rpc.mockImplementation((f: string, args: never) => (f === fn && down ? Promise.resolve({ data: null, error: { message: 'down' }, status: 500 }) : base(f, args))); return () => { down = false; }; };
  it('a town search with no signal: the standard line, the answers kept, Next searches again', async () => {
    const back = failing('search_towns_v1');
    seed('name', { town: null, townText: 'Lee' }); open(); await title('Name your page');
    expect((await screen.findByRole('alert')).textContent).toBe(FAIL);
    tap('Next');
    expect(screen.getAllByRole('alert').map((e) => e.textContent)).toEqual([FAIL]);
    expect([box('Name'), box('Town or city')]).toEqual(['Ritmo Leeds', 'Lee']);
    back(); tap('Next');
    fireEvent.click(await screen.findByRole('button', { name: 'Leeds, United Kingdom' }, { timeout: 3000 }));
    expect(screen.queryByRole('alert')).toBeNull();
  });
  it('a venue list with no signal: the standard line, the typed words kept, Next tries again', async () => {
    const back = failing('organiser_setup_venue_check_v1');
    seed('venue', { venue: null }); open(); await title('Venue');
    expect((await screen.findByRole('alert')).textContent).toBe(FAIL);
    expect(box('Find it by name or area')).toBe('dock');
    back(); tap('Next');
    fireEvent.click(await screen.findByRole('button', { name: /The Dock/ }, { timeout: 3000 }));
    tap('Next'); await title('Flyer');
  });
  it('venue_nearby with nothing nearby: the standard line, no empty question', async () => {
    saves = [refuse('venue_nearby', { venues: [] })]; seed('pay'); open(); await title('How do dancers pay?');
    tap('Make my page live');
    expect((await screen.findByRole('alert')).textContent).toBe(FAIL);
    expect(screen.queryByText('Is it one of these?')).toBeNull();
  });
  it('no storage: the set-up still works for one sitting', async () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
    open(); await title('Name your page'); type('Name', 'Ritmo'); expect(box('Name')).toBe('Ritmo'); spy.mockRestore();
  });
});

describe('is this you? (cases 08 to 14)', () => {
  const PAGE = { organiser_id: 'p1', display_name: 'Ritmo Leeds', city: 'Leeds', claimed: false, email_match: false };
  const M = { id: 'p1', name: 'Ritmo Leeds', city: 'Leeds' };
  const WHO = { who: 'I run the Tuesday classes' };
  const raise = (message: string): Reply => ({ data: null, error: { message, code: 'P0001' }, status: 400 });
  const found = (more = {}) => { matches = ok({ ok: true, items: [{ ...PAGE, ...more }, { ...PAGE, organiser_id: 'p2', display_name: 'Second' }] }); };
  const fromName = async () => { seed('name'); open(); await title('Name your page'); tap('Next'); };
  const at = async (step: 'match' | 'who' | 'managed' | 'mine', more: Partial<Stored> = {}, a: Partial<Answers> = WHO) => {
    seed(step, a, { match: M, ...more }); open(); await title({ match: 'Is this you?', who: 'Who are you?', managed: 'Is this you?', mine: 'This page is yours' }[step]);
  };

  it.each([
    ['email_matches', false, 'This page is yours'], ['email_matches_unproven', false, 'This page is yours'], ['managed', false, /./], ['email_differs', true, /./],
    ['email_differs', false, /./], ['no_email', false, /./], [null, false, /./],
  ])('hint %s, claimed %s', async (given, claimedPage, heading) => {
    hint = given; found({ claimed: claimedPage }); await fromName();
    if (heading === 'This page is yours') await title(heading);
    else {
      await title('Is this you?');
      const managed = given === 'managed' || claimedPage;
      expect(screen.getByRole('button', { name: managed ? 'Ask to join' : 'Yes, this is me' })).toBeTruthy();
      expect(document.querySelector('.d-card')?.textContent).toBe('Ritmo LeedsLeeds');
    }
    expect(calls('organiser_name_matches_v1')).toEqual([{ p_name: 'Ritmo Leeds', p_city: 'c-leeds' }]);
  });
  it('hint yours: the organiser home', async () => { hint = 'yours'; found(); await fromName(); expect((await screen.findByTestId('landed')).textContent).toBe('/account/p3'); });
  it.each([
    ['no match', () => ok({ ok: true, items: [] })], ['flag off', () => refuse('flag_off')], ['a failed call', () => ({ data: null, error: { message: 'down' }, status: 500 })],
  ])('%s: on to the photo step', async (_n, reply) => { matches = reply() as Reply; await fromName(); await title('Your logo or photo'); });
  it('"No, mine is different": the name step, and that page is not asked about again for that name', async () => {
    found(); matches = ok({ ok: true, items: [PAGE] }); await fromName(); await title('Is this you?');
    tap('No, mine is different'); await title('Name your page'); expect(box('Name')).toBe('Ritmo Leeds');
    tap('Next'); await title('Your logo or photo');
    tap('Back'); await title('Name your page'); type('Name', 'Ritmo Leeds Salsa'); tap('Next'); await title('Is this you?');
  });
  it('08 to 09 to 11: a short note is refused, Send sends one call on a double tap, the words go along', async () => {
    found(); await fromName(); await title('Is this you?'); tap('Yes, this is me'); await title('Who are you?');
    type('A few words', ' a '); tap('Send');
    expect(screen.getByRole('alert').textContent).toBe('Add a few words about who you are (at least 3 characters).');
    type('A few words', WHO.who); expect(screen.queryByRole('alert')).toBeNull();
    tap('Send'); tap('Send'); await title('We are checking');
    expect(calls('request_organiser_access_v1')).toEqual([{ p_organiser_id: 'p1', p_message: WHO.who }]);
    const wa = vi.spyOn(window, 'open').mockReturnValue(null);
    tap('Message us on WhatsApp'); expect(wa).toHaveBeenCalledTimes(1); wa.mockRestore();
    expect(screen.getByRole('heading', { name: 'We are checking' })).toBeTruthy();
  });
  it('12: Ask to join sends one call with no message; already asked is case 13', async () => {
    await at('managed'); tap('Ask to join'); tap('Ask to join'); await title('We are checking');
    expect(calls('request_organiser_access_v1')).toEqual([{ p_organiser_id: 'p1', p_message: undefined }]);
    cleanup(); askReply = () => raise('request_already_open');
    await at('managed'); tap('Ask to join');
    expect((await screen.findByRole('alert')).textContent).toBe('You already asked. We will email you when there is an answer.');
  });
  it('09: already asked is "We are checking"', async () => { askReply = () => raise('request_already_open'); await at('who'); tap('Send'); await title('We are checking'); });
  it.each([
    ['already_member', 'You already help run this page.'], ['declined_recently', 'We said no to this not long ago. Message us on WhatsApp.'],
    ['request_limit_reached', 'You have too many requests open. Message us on WhatsApp.'], ['not_live', 'This page is not open right now.'],
    ['signin_doorway_read_only', 'You signed in with a second email. Sign in with your main email, then try again.'], ['TypeError: Failed to fetch', FAIL], ['brand_new', FAIL],
  ])('Send refused %s: its line, the words kept, the button usable again', async (reason, line) => {
    askReply = () => raise(reason); await at('who'); tap('Send');
    expect((await screen.findByRole('alert')).textContent).toBe(line);
    expect(box('A few words')).toBe(WHO.who); expect(stored()?.a.who).toBe(WHO.who);
    expect(h.report).toHaveBeenCalledTimes(line === FAIL ? 1 : 0);
    if (reason === 'already_member') { tap('Go to my page'); expect((await screen.findByTestId('landed')).textContent).toBe('/account/p3'); return; }
    askReply = () => ok({ request_id: 'r1' }); tap('Send'); await title('We are checking');
  });
  it('14: Go to my page claims once, then the drawn next screen', async () => {
    await at('mine'); tap('Go to my page'); tap('Go to my page'); await title('Ritmo Leeds');
    expect(screen.getByText('Your page is live. These can wait.')).toBeTruthy();
    expect(calls('claim_organiser_v1')).toEqual([{ p_organiser_id: 'p1' }]);
    expect(stored()).toBeNull();
  });
  it('34: Skip to my home leaves the later screen for the organiser home', async () => {
    await at('mine'); tap('Go to my page'); await title('Ritmo Leeds');
    expect(staleHome()).toEqual([]);
    tap('Skip to my home'); expect(screen.getByTestId('landed').textContent).toBe('/account/p3');
  });
  it.each([
    ['organiser_already_claimed', 'Is this you?'], ['email_mismatch', 'Who are you?'], ['no_contact_email', 'Who are you?'], ['mailbox_unproven', 'Check your email'],
    ['not_live', 'Your logo or photo'], ['organiser_not_found', 'Your logo or photo'],
  ])('14 refused %s opens "%s"', async (reason, heading) => {
    claimReply = () => raise(reason); await at('mine'); tap('Go to my page'); await title(heading);
    if (reason === 'organiser_already_claimed') expect(screen.getByRole('button', { name: 'Ask to join' })).toBeTruthy();
    if (reason === 'mailbox_unproven') {
      await waitFor(() => expect(h.otp).toHaveBeenCalledTimes(1));
      type('The code from your email', '123456'); fireEvent.click(await screen.findByTestId('email-code-verify')); await title('This page is yours');
    }
  });
  it.each([['who', 'Send', 'request_organiser_access_v1'], ['managed', 'Ask to join', 'request_organiser_access_v1'], ['mine', 'Go to my page', 'claim_organiser_v1']] as const)('signed out on %s: the email step, then back with the words', async (step, button, fn) => {
    askReply = claimReply = () => signedOut(fn); await at(step); tap(button); await title(/your email/);
    expect(box('Your email')).toBe('ana@example.com');
    expect([stored()?.resume, stored()?.a.who]).toEqual([step, WHO.who]);
    tap('Email me a code'); await title('Check your email');
    type('The code from your email', '123456'); fireEvent.click(await screen.findByTestId('email-code-verify'));
    await screen.findByRole('button', { name: button });
    if (step === 'who') expect(box('A few words')).toBe(WHO.who);
  });
  it('signed out on the match check: the email step, then the name step', async () => { matches = signedOut('organiser_name_matches_v1'); await fromName(); await title(/your email/); expect(stored()?.resume).toBe('name'); });
  it('a reload on 08, 09, 12 and 14 returns there with the words', async () => {
    for (const s of ['match', 'who', 'managed', 'mine'] as const) { await at(s); reload(); await waitFor(() => expect(stored()?.step).toBe(s)); expect(stored()?.a.who).toBe(WHO.who); cleanup(); }
  });
  it.each(['name', 'who', 'managed', 'waiting'] as const)('an open request brings back "We are checking" from %s', async (step) => {
    mine = [{ request_id: 'r1', organiser_id: 'p1', status: 'open' }]; seed(step, WHO, { match: M }); open(); await title('We are checking');
  });
  it('an open request leaves a set-up under way alone; an answered one gives the name step back', async () => {
    mine = [{ request_id: 'r1', organiser_id: 'p1', status: 'open' }]; seed('event'); open(); await title('Your first event'); cleanup();
    mine = [{ request_id: 'r1', organiser_id: 'p1', status: 'declined' }]; seed('waiting'); open(); await title('Name your page');
  });
});
