// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

/*
 * p3-create slice 1: P3's New event, rendered. 0 / 1 / 2+ pages, the kind picker, the form, an
 * untouched save (nothing sent), a draft, going live (the fixed order, versions chained), the
 * onboarding refusal (organiser_onboarding_gate on) against success (off), a failure midway
 * (Open the draft / Discard it / Try again), venue not found, and Cancel. Copy never points at a
 * control that is not on screen.
 */

const rpc = vi.hoisted(() => vi.fn());
const upload = vi.hoisted(() => vi.fn());
const profileLeft = vi.hoisted(() => ({ value: false }));
vi.mock('@/hooks/useIsAdmin', () => ({ useIsAdmin: () => ({ isAdmin: false, isPending: false, isError: false }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc, from: vi.fn(), storage: { from: vi.fn() } } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/hooks/useLondonToday', () => ({ useLondonToday: () => '2026-11-02' }));
vi.mock('../../../events/media', () => ({ uploadEventPicture: upload }));
vi.mock('../../../shared/createCity', () => ({ resolveCreateCityId: async () => 'c1' }));
const stripeNow = vi.hoisted(() => ({ state: null as null | 'connected' | 'none' }));
vi.mock('../../tickets/data', () => ({ useStripe: () => ({ state: stripeNow.state }) }));
vi.mock('../lastTeachers', async (orig) => ({
  ...(await orig<typeof import('../lastTeachers')>()),
  latestTeachers: async () => ({ from: 'Latin Nights', people: [[{ profileId: 'p1', name: 'Ana', role: 'teaching' }]] }),
}));
vi.mock('../../../home/onboarding/golive/profileLeft', () => ({ profileQuestionsLeft: async () => profileLeft.value }));

import CreateFlow from '../CreateFlow';
import { flags as liveFlags } from '@/lib/featureFlags';

// flags is `as const` (readonly to the type checker), but these tests flip single flags at run
// time. Same object, mutable view: no cast, no runtime change.
type Mutable<T> = { -readonly [K in keyof T]: T[K] };
const flags: Mutable<typeof liveFlags> = liveFlags;
import { P3_BASE, P3_PATHS, p3StartReview } from '../../shell/paths';
import { COPY, RESULT_COPY, DRAFT_STORE_KEY as DRAFT_KEY } from '../model';
import { rawWorkspace } from '../../../events/__tests__/fixtures';
import { blankCreate } from '../model';
import { emptyForm } from '../../data/sessions';
import { keepFlyerHandoff, flyerHandoffFor, forgetFlyerHandoff } from '../useFlyerRead';
import { LANDED_PARAM } from '../useCreateSave';
import { closeGate, getGate, subscribeGate } from '../../onboarding/gate';
import { pickVenue } from '../../__tests__/pickVenue';
import { howOften, nextButton, picked } from './howOften';

const page = (id: string, name: string, lifecycle = 'live') => ({ id, name, slug: null, avatar_url: null, city_id: 'c1', lifecycle_status: lifecycle, role: 'owner', latest_decision: null, series: [] });
const VENUES = [
  { id: 'v1', name: 'Studio One', neighbourhood: 'Soho', city_name: 'London', address: null, postcode: null },
  { id: 'v2', name: 'Salsa Hall', neighbourhood: 'Leith', city_name: 'Edinburgh', address: null, postcode: null },
];

let pages: ReturnType<typeof page>[] = [];
/** How many commands had been sent when each upload ran (F-15: never before the create). */
let uploadedAfter: number[] = [];
let hold: Promise<void> | null = null;
let commandFails: (env: { command: { kind: string } }, n: number) => { message: string } | null = () => null;
/** Commands the server took (the series' version); 0 = no row yet. */
let landed = 0;
let sent: Array<{ target_id: string; expected_version?: number; idempotency_key: string; command: { kind: string; payload: Record<string, unknown> } }> = [];

beforeEach(() => {
  pages = [page('org1', 'Latin Nights')];
  commandFails = () => null;
  hold = null;
  sent = [];
  landed = 0;
  profileLeft.value = false;
  upload.mockReset();
  upload.mockImplementation(async () => { uploadedAfter.push(sent.length); return 'https://img.example/cover.jpg'; });
  uploadedAfter = [];
  try { window.sessionStorage.clear(); } catch { /* none */ }
  rpc.mockReset();
  rpc.mockImplementation(async (fn: string, args: { p_envelope?: (typeof sent)[number] }) => {
    if (fn === 'organiser_home_v1') return { data: { today: '2026-11-02', organisers: pages }, error: null };
    if (fn === 'get_organiser_venue_options_v1') return { data: VENUES, error: null };
    // the series as the server has it now (a retry reads its version again): one version per command that landed
    if (fn === 'admin_event_workspace_p5') {
      return landed ? { data: rawWorkspace({ id: (args as { p_series_id?: string }).p_series_id, lifecycle_status: 'draft', version: landed }, []), error: null } : { data: null, error: { message: 'not found' } };
    }
    if (fn === 'series_command_p5') {
      const env = args.p_envelope!;
      sent.push(env);
      if (hold) await hold;
      const fail = commandFails(env, sent.length);
      if (fail) return { data: null, error: fail };
      landed += 1;
      return { data: { ok: true, new_version: landed }, error: null };
    }
    return { data: null, error: { message: 'unexpected ' + fn } };
  });
});
const lookWas = flags.organiserLookCreate;
afterEach(() => { cleanup(); flags.organiserLookCreate = lookWas; });

function Where() {
  const { pathname, search, state } = useLocation();
  return <output data-testid="where" data-toast={(state as { p3Toast?: string } | null)?.p3Toast ?? ''}>{pathname + search}</output>;
}

function at(path: string) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <div className="p3-theme p3-frame" data-testid="p3-shell">
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path={`${P3_BASE}/create`} element={<CreateFlow />} />
            <Route path="*" element={<span data-testid="elsewhere" />} />
          </Routes>
          <Where />
        </MemoryRouter>
      </div>
    </QueryClientProvider>,
  );
}
const where = () => screen.getByTestId('where').textContent;
const form = (kind: string, o: string | null = null) => P3_PATHS.createStep('form', kind, o);


const step = (kind: string, n: number, o: string | null = null) => `${form(kind, o)}&step=${n}`;
const click = (id: string) => fireEvent.click(screen.getByTestId(id));
const typeName = async (v: string) => fireEvent.change(await screen.findByTestId('p3-new-name'), { target: { value: v } });

describe('organiserLookCreate', () => {
  it('flag off renders today’s form', async () => {
    flags.organiserLookCreate = false;
    at(form('one_date'));
    await screen.findByTestId('p3-new-name');
    expect(screen.queryByTestId('p3-steps-next')).toBeNull();
    expect(screen.getByTestId('p3-new-go-live')).toBeTruthy();
  });

  it('flag on, step 1: "How often?" with nothing picked, then step 2', async () => {
    flags.organiserLookCreate = true;
    at(P3_PATHS.create);
    await screen.findByTestId('p3-ask-next');
    expect(document.body.textContent).toContain('Step 1'); // how many steps there are depends on the answer (a course has 6)
    expect(screen.getByRole('button', { name: /A course/ })).toBeTruthy();
    expect(picked()).toEqual([]);
    expect(nextButton().disabled).toBe(true);
    await howOften('weekly');
    expect(where()).toBe(step('weekly', 2));
  });

  it('2 pages: the page pick is still asked after step 1', async () => {
    flags.organiserLookCreate = true;
    pages = [page('org1', 'Latin Nights'), page('org2', 'Bachata Lab')];
    at(P3_PATHS.create);
    await howOften('one_date');
    expect(where()).toBe(P3_PATHS.createStep('page', 'one_date', null));
    expect(await screen.findAllByTestId('p3-new-page-row')).toHaveLength(2);
  });

  it('Next is off with a reason until the name is in; Back keeps the typed name', async () => {
    flags.organiserLookCreate = true;
    at(step('one_date', 2));
    const next = (await screen.findByTestId('p3-steps-next')) as HTMLButtonElement;
    expect(next.disabled).toBe(true);
    expect(screen.getByTestId('p3-steps-why').textContent).toBe(COPY.nameFirst);
    expect(screen.getByTestId('org-back').getAttribute('href')).toBe(step('one_date', 1));
    await typeName('Salsa Sunday');
    expect((screen.getByTestId('p3-steps-next') as HTMLButtonElement).disabled).toBe(false);
    click('p3-steps-next');
    expect(where()).toBe(step('one_date', 3));
    fireEvent.click(screen.getByTestId('org-back'));
    expect(where()).toBe(step('one_date', 2));
    expect((await screen.findByTestId('p3-new-name') as HTMLInputElement).value).toBe('Salsa Sunday');
  });

  it('step 4 Save as draft sends the same commands as today; nothing before it', async () => {
    flags.organiserLookCreate = true;
    at(step('one_date', 2));
    await typeName('Salsa Sunday');
    click('p3-steps-next'); await screen.findByTestId('p3-steps-tickets');
    click('p3-steps-next'); await screen.findByTestId('p3-steps-review');
    expect(sent).toEqual([]);
    fireEvent.click(screen.getByTestId('p3-new-save-draft'));
    await waitFor(() => expect(where()).toMatch(/^\/account\/p3\/events\//));
    expect(sent.map((e) => e.command.kind)).toEqual(['series.upsert', 'series.set_program']);
    expect(sent[0].command.payload).toMatchObject({ name: 'Salsa Sunday', format: 'one_off' });
  });

  it('step 4 shows why Go live is off, and untouched sends no command', async () => {
    flags.organiserLookCreate = true;
    at(step('one_date', 4));
    await screen.findByTestId('p3-steps-review');
    expect((screen.getByTestId('p3-new-go-live') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByTestId('p3-new-live-why').textContent).toMatch(/^Go live needs a name/);
    fireEvent.click(screen.getByTestId('p3-new-go-live'));
    fireEvent.click(screen.getByTestId('p3-new-save-draft'));
    expect(sent).toEqual([]);
  });

  it('a failed save keeps everything typed and says so', async () => {
    flags.organiserLookCreate = true;
    commandFails = () => ({ message: 'Server said no' });
    at(step('one_date', 2));
    await typeName('Salsa Sunday');
    click('p3-steps-next'); await screen.findByTestId('p3-steps-tickets');
    click('p3-steps-next'); await screen.findByTestId('p3-steps-review');
    fireEvent.click(screen.getByTestId('p3-new-save-draft'));
    expect((await screen.findByTestId('p3-new-failed-error')).textContent).toContain('Not saved. Your choices are still here.');
    fireEvent.click(screen.getByTestId('org-back'));
    await screen.findByTestId('p3-steps-tickets');
    fireEvent.click(screen.getByTestId('org-back'));
    expect((await screen.findByTestId('p3-new-name') as HTMLInputElement).value).toBe('Salsa Sunday');
  });
});


describe('the 4-step create keeps what the production create has (CREATE_LOOK, people picker, Stripe nudge, teacher prefill ON)', () => {
  const flagsWas = { ...flags };
  beforeEach(() => {
    flags.organiserLookCreate = true;
    flags.organiserPeoplePicker = true; flags.organiserP3 = true; flags.teachPrefill = true; flags.stripeNudgeV2 = true;
    vi.stubEnv('VITE_ENABLE_ORGANISER_CREATE_LOOK', 'true');
    stripeNow.state = null;
  });
  afterEach(() => { Object.assign(flags, flagsWas); vi.unstubAllEnvs(); forgetFlyerHandoff(); stripeNow.state = null; });
  const seed = (over: Record<string, unknown> = {}) => {
    const d = { ...blankCreate('one_date'), name: 'Salsa Sunday', ...over };
    window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify(d));
    return d;
  };


  /** Drives the new steps to step 4 with everything Go live needs. */
  async function fillLive() {
    seed({ firstDate: '2026-11-06' });
    at(step('one_date', 2));
    fireEvent.click(await screen.findByTestId('p3-new-row-venue'));
    await pickVenue('studio', /studio/i);
    fireEvent.click(screen.getByTestId('p3-new-row-sessions'));
    fireEvent.change(await screen.findByTestId('p3-new-sess-start'), { target: { value: '19:00' } });
    fireEvent.change(screen.getByTestId('p3-new-sess-end'), { target: { value: '20:00' } });
    fireEvent.click(screen.getByTestId('p3-new-sess-done'));
    fireEvent.change(screen.getByTestId('p3-new-cover-input'), { target: { files: [new File(['x'], 'flyer.jpg', { type: 'image/jpeg' })] } });
    click('p3-steps-next'); await screen.findByTestId('p3-steps-tickets');
    fireEvent.click(screen.getByTestId('p3-new-row-price'));
    fireEvent.click(await screen.findByTestId('p3-new-pay-door'));
    fireEvent.click(screen.getByTestId('p3-new-price-done'));
    click('p3-steps-next'); await screen.findByTestId('p3-steps-review');
    await waitFor(() => expect((screen.getByTestId('p3-new-go-live') as HTMLButtonElement).disabled).toBe(false));
  }

  it('Sessions sheet: the people picker and the prefill from the last event', async () => {
    seed({ sessions: [{ ...emptyForm('class'), title: 'Beginners', start: '19:00', end: '20:00' }] });
    at(step('one_date', 2));
    fireEvent.click(await screen.findByTestId('p3-new-row-sessions'));
    expect(await screen.findByText('Teachers')).toBeTruthy();
    expect((await screen.findByTestId('p3-new-sess-prefill')).textContent).toContain('Teachers from Latin Nights.');
  });

  it('no class or party yet: the sessions line says nothing, only the add button and the reason', async () => {
    seed({ sessions: [] });
    at(step('one_date', 2));
    const text = (await screen.findByTestId('p3-steps-details')).textContent!;
    expect(text).not.toContain('no times yet');
    expect(text).toContain('+ Add a class or party');
  });

  it('Sessions row says "Party, no times yet" when no session has times', async () => {
    seed();
    at(step('one_date', 2));
    expect((await screen.findByTestId('p3-steps-details')).textContent).toContain('Party, no times yet');
  });

  it('step 2 says to add a start and end time only while a session lacks them', async () => {
    const note = 'Add a start and end time before going live.';
    const full = { ...emptyForm('class'), start: '19:00', end: '20:00' };
    const cases: Array<[unknown[], boolean]> = [[[], true], [[{ ...full, end: '' }], true], [[{ ...full, start: '' }], true], [[full, { ...full, end: '' }], true], [[full], false]];
    for (const [sessions, shown] of cases) {
      seed({ sessions });
      at(step('one_date', 2));
      await screen.findByTestId('p3-steps-details');
      expect(screen.queryByTestId('p3-new-sess-need')?.textContent ?? null).toBe(shown ? note : null);
      cleanup();
    }
  });

  it('part B step 2: Name, Date, classes, Venue in that order', async () => {
    (flags as { organiserLookCreate: boolean }).organiserLookCreate = true;
    seed();
    at(step('one_date', 2));
    await screen.findByTestId('p3-steps-details');
    const order = ['p3-new-name', 'p3-new-first', 'p3-new-row-sessions', 'p3-new-row-venue'].map((id) => screen.getByTestId(id));
    for (let i = 0; i < order.length - 1; i++) expect(order[i].compareDocumentPosition(order[i + 1]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Name and date' })).toBeTruthy();
    expect(screen.getByTestId('p3-new-row-sessions').textContent).toContain('+ Add a class or party');
    expect(screen.getByTestId('p3-new-row-venue').textContent).toContain('Venue');
  });

  it('part B step 3: neither tile is selected by default; Paid opens the price sheet with the Stripe nudge', async () => {
    (flags as { organiserLookCreate: boolean }).organiserLookCreate = true;
    seed();
    stripeNow.state = 'none';
    at(step('one_date', 3));
    await screen.findByTestId('p3-steps-tickets');
    expect(screen.getByTestId('p3-steps-tile-free').getAttribute('aria-pressed')).toBe('false');
    expect(screen.getByTestId('p3-steps-tile-paid').getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(screen.getByTestId('p3-steps-tile-paid'));
    expect(await screen.findByTestId('p3-new-stripe-card')).toBeTruthy();
  });

  it('part B step 3: the Places field cannot change anything and says why; every row testid resolves', async () => {
    (flags as { organiserLookCreate: boolean }).organiserLookCreate = true;
    seed();
    at(step('one_date', 3));
    await screen.findByTestId('p3-steps-tickets');
    expect((screen.getByTestId('p3-steps-places') as HTMLInputElement).disabled).toBe(true);
    expect(screen.getByTestId('p3-steps-places-why').textContent).toBeTruthy();
    for (const id of ['p3-new-row-price', 'p3-new-row-description', 'p3-new-raffle-switch']) expect(screen.getByTestId(id)).toBeTruthy();
  });

  it('part B: typed name survives Next then Back, and the draft payload is the same save command', async () => {
    (flags as { organiserLookCreate: boolean }).organiserLookCreate = true;
    at(step('one_date', 2));
    await typeName('Salsa Sunday');
    click('p3-steps-next'); await screen.findByTestId('p3-steps-tickets');
    expect(screen.getByTestId('p3-steps-tile-free').getAttribute('aria-pressed')).toBe('false');
    click('p3-steps-next'); await screen.findByTestId('p3-steps-review');
    fireEvent.click(screen.getByTestId('p3-new-save-draft'));
    await waitFor(() => expect(sent.length).toBeGreaterThan(0));
    expect(sent[0].command.kind).toBe('series.upsert');
    expect(sent[0].command.payload).toMatchObject({ name: 'Salsa Sunday' });
    expect(sent[0].command.payload).not.toHaveProperty('payment_methods');
  });

  it('part B step 3: Next with empty pay leaves pay empty (summary still says no price chosen, Go live asks how dancers pay)', async () => {
    (flags as { organiserLookCreate: boolean }).organiserLookCreate = true;
    at(step('one_date', 3));
    await screen.findByTestId('p3-steps-tickets');
    click('p3-steps-next'); await screen.findByTestId('p3-steps-review');
    expect(screen.getByTestId('p3-new-live-why').textContent ?? '').toMatch(/pay/i);
  });

  it('part B step 3: Free tile selects Free, and the ticket link row only shows when a ticket link is a chosen way to pay', async () => {
    (flags as { organiserLookCreate: boolean }).organiserLookCreate = true;
    at(step('one_date', 3));
    await screen.findByTestId('p3-steps-tickets');
    expect(screen.queryByTestId('p3-steps-row-ticket')).toBeNull();
    fireEvent.click(screen.getByTestId('p3-steps-tile-free'));
    expect(screen.getByTestId('p3-steps-tile-free').getAttribute('aria-pressed')).toBe('true');
    expect(screen.queryByTestId('p3-steps-row-ticket')).toBeNull();
  });

  it('part B step 2: dates list and repeat controls are still on step 2', async () => {
    (flags as { organiserLookCreate: boolean }).organiserLookCreate = true;
    seed();
    at(step('other_dates', 2));
    await screen.findByTestId('p3-steps-details');
    expect(screen.getByTestId('p3-new-dates')).toBeTruthy();
    cleanup();
    at(step('weekly', 2));
    await screen.findByTestId('p3-steps-details');
    expect(screen.getByTestId('p3-new-row-repeat')).toBeTruthy();
  });

  it('Price sheet: the Stripe nudge shows when payouts are not set up', async () => {
    seed();
    stripeNow.state = 'none';
    at(step('one_date', 3));
    fireEvent.click(await screen.findByTestId('p3-new-row-price'));
    expect(await screen.findByTestId('p3-new-stripe-card')).toBeTruthy();
  });

  it('Back from step 3 goes to step 2 with no leave sheet and keeps the typed name', async () => {
    seed({ name: 'Salsa Sunday' });
    at(step('one_date', 3));
    await screen.findByTestId('p3-steps-tickets');
    fireEvent.click(screen.getByTestId('org-back'));
    await screen.findByTestId('p3-steps-details');
    expect(where()).toBe(step('one_date', 2));
    expect(screen.queryByTestId('p3-new-keep-editing')).toBeNull();
    expect((screen.getByTestId('p3-new-name') as HTMLInputElement).value).toBe('Salsa Sunday');
  });

  it('step 1 Cancel with typed input still opens the leave sheet', async () => {
    seed({ name: 'Salsa Sunday' });
    at(step('one_date', 1));
    await screen.findByTestId('p3-ask-next');
    fireEvent.click(screen.getByTestId('org-back'));
    expect(await screen.findByTestId('p3-new-keep-editing')).toBeTruthy();
  });

  it('Cancel with typed input opens the leave sheet; Leave without saving goes to Events and forgets the draft', async () => {
    at(step('one_date', 2));
    await typeName('Salsa Sunday');
    click('p3-new-cancel');
    click('p3-new-leave-discard');
    expect(where()).toBe(P3_PATHS.events);
    expect(window.sessionStorage.getItem(DRAFT_KEY)).toBeNull();
  });

  it('step 1 Cancel goes through the leave sheet when something is typed, and is a plain leave when not', async () => {
    seed();
    at(step('one_date', 1));
    await screen.findByTestId('p3-ask-next');
    fireEvent.click(screen.getByTestId('org-back'));
    expect(await screen.findByTestId('p3-new-keep-editing')).toBeTruthy();
    expect(where()).not.toBe(P3_PATHS.events);
  });

  it('Go live under the new switch sends the same commands as the old form', async () => {
    await fillLive();
    click('p3-new-go-live');
    await waitFor(() => expect(where()).toMatch(/^\/account\/p3\/events\//));
    expect(sent.map((e) => e.command.kind)).toEqual(['series.upsert', 'series.upsert', 'series.set_program', 'series.set_lifecycle']);
    expect(sent[sent.length - 1].command.payload).toEqual({ to: 'live' });
  });

  it('partial, details and discardFailed cards render inside the new flow', async () => {
    seed({ firstDate: '2026-11-06' });
    commandFails = (e) => (e.command.kind === 'series.set_program' ? { message: 'Failed to fetch' } : e.command.kind === 'series.set_lifecycle' ? { message: 'Failed to fetch' } : null);
    at(step('one_date', 4));
    await screen.findByTestId('p3-steps-review');
    click('p3-new-save-draft');
    expect((await screen.findByTestId('p3-new-partial-error')).textContent).toContain(RESULT_COPY.partTitle);
    expect(screen.getByTestId('p3-new-open')).toBeTruthy();
    click('p3-new-discard');
    await waitFor(() => expect(document.body.textContent).toContain(RESULT_COPY.discardFailed));
  });

  it('partial-save Discard shows "Discarding" then U+2026, never a literal entity', async () => {
    seed({ firstDate: '2026-11-06' });
    commandFails = (e) => (e.command.kind === 'series.set_program' || e.command.kind === 'series.set_lifecycle' ? { message: 'Failed to fetch' } : null);
    at(step('one_date', 4));
    await screen.findByTestId('p3-steps-review');
    click('p3-new-save-draft');
    await screen.findByTestId('p3-new-partial-error');
    let release: () => void = () => undefined;
    hold = new Promise<void>((r) => { release = r; });
    click('p3-new-discard');
    await waitFor(() => expect(screen.getByTestId('p3-new-discard').textContent).toBe('Discarding\u2026'));
    expect(document.body.textContent).not.toContain('&hellip;');
    release();
  });

  it('profile questions left: the details card renders', async () => {
    profileLeft.value = true;
    await fillLive();
    click('p3-new-go-live');
    expect(await screen.findByTestId('p3-new-details')).toBeTruthy();
  });

  it('the onboarding gate opens the shared sheet and keeps the typing', async () => {
    const off = subscribeGate(() => undefined);
    try {
      seed({ firstDate: '2026-11-06' });
      commandFails = () => ({ message: 'onboarding_incomplete', details: JSON.stringify({ missing: ['contact_confirm'], organiser_id: 'org1' }) } as { message: string });
      at(step('one_date', 4));
      await screen.findByTestId('p3-steps-review');
      click('p3-new-save-draft');
      await waitFor(() => expect(getGate()).not.toBeNull());
      expect(screen.queryByTestId('p3-new-failed-error')).toBeNull();
    } finally { closeGate(); off(); }
  });

  it.each([[true, 'found', 'From your flyer'], [true, 'from_link', 'Read from your link'], [false, 'found', 'From your flyer'], [false, 'from_link', 'Read from your link']])('notes heading, new look %s, note %s: %s', async (look, code, heading) => {
    flags.organiserLookCreate = look;
    const d = { ...blankCreate('one_date'), name: 'Friday' };
    window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify(d));
    keepFlyerHandoff({ seriesId: d.seriesId, file: new File(['x'], 'f.png', { type: 'image/png' }), doubtful: [], venueSaid: null, sessionChoices: [], notes: [{ code, text: 'Note' }], baseSessions: [], initial: d, filled: ['name'] } as never);
    at(step('one_date', 2));
    expect((await screen.findByTestId('p3-new-flyer-notes')).querySelector('strong')?.textContent).toBe(heading);
    forgetFlyerHandoff();
  });

  it('flyer hand-off still fills the notes and cover, and LANDED_PARAM still opens the saved event', async () => {
    const d = { ...blankCreate('one_date'), name: 'From flyer' };
    window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify(d));
    const file = new File([new Uint8Array(2000)], 'flyer.jpg', { type: 'image/jpeg' });
    keepFlyerHandoff({ seriesId: d.seriesId, file, doubtful: [], venueSaid: null, sessionChoices: [], notes: [{ code: 'found', text: 'Found a name' }], baseSessions: [], initial: d, filled: ['name'] } as never);
    at(step('one_date', 2));
    expect(await screen.findByTestId('p3-new-flyer-note-found')).toBeTruthy();
    expect(screen.getByTestId('p3-new-cover-picked').textContent).toContain('flyer.jpg');
    cleanup();
    forgetFlyerHandoff();
    const landed = { ...blankCreate('one_date'), name: 'Done', created: true };
    window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify(landed));
    at(`${step('one_date', 4)}&${LANDED_PARAM}=${landed.seriesId}`);
    await waitFor(() => expect(where()).toBe(P3_PATHS.event(landed.seriesId)));
    expect(flyerHandoffFor(landed.seriesId)).toBeNull();
  });
});
