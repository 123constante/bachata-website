// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';


const rpc = vi.hoisted(() => vi.fn());
const invoke = vi.hoisted(() => vi.fn());
const getSession = vi.hoisted(() => vi.fn());
const upload = vi.hoisted(() => vi.fn());
const reencode = vi.hoisted(() => vi.fn());
vi.mock('@/hooks/useIsAdmin', () => ({ useIsAdmin: () => ({ isAdmin: false, isPending: false, isError: false }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc, from: vi.fn(), storage: { from: vi.fn() }, auth: { getSession }, functions: { invoke } } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/hooks/useLondonToday', () => ({ useLondonToday: () => '2026-11-08' }));
vi.mock('../../../events/media', () => ({ uploadEventPicture: upload }));
vi.mock('../../../shared/createCity', () => ({ resolveCreateCityId: async () => 'c1' }));
vi.mock('../../../home/onboarding/golive/profileLeft', () => ({ profileQuestionsLeft: async () => false }));
vi.mock('../../../shared/flyerModel', async (orig) => ({ ...(await orig<typeof import('../../../shared/flyerModel')>()), reencodeFlyer: reencode }));

import CreateFlow from '../CreateFlow';
import { flags } from '@/lib/featureFlags';
import { P3_BASE, P3_PATHS } from '../../shell/paths';
import { DRAFT_STORE_KEY, blankCreate, parseStoredDraft, type CreateDraft, type CreateKind } from '../model';
import { flyerHandoffFor, forgetFlyerHandoff } from '../useFlyerRead';
import { heldCover, setHeldCover } from '../sheetsD';
import { ROWS, TODAY, VENUES } from './flyerReadFixtures';
import { picked } from './howOften';

const page = { id: 'org1', name: 'Latin Nights', slug: null, avatar_url: null, city_id: 'c1', lifecycle_status: 'live', role: 'owner', latest_decision: null, series: [] };
let sent: Array<{ command: { kind: string; payload: Record<string, unknown> } }> = [];
const flagWas = { r: flags.organiserFlyerReader, p: flags.organiserP3, s: flags.organiserSelfServe, m: flags.organiserMatchCreate };
const setFlags = (r: boolean, m = true) => Object.assign(flags, { organiserFlyerReader: r, organiserP3: true, organiserSelfServe: true, organiserMatchCreate: m });

const ok = (body: unknown) => async () => ({ data: body, error: null });
const refuse = (status: number, body: unknown) => async () => ({ data: null, error: { name: 'FunctionsHttpError', context: new Response(JSON.stringify(body), { status }) } });

beforeEach(() => {
  setFlags(true);
  setHeldCover(null, 'x');
  sent = [];
  forgetFlyerHandoff();
  try { window.sessionStorage.clear(); } catch { /* none */ }
  (window as unknown as { dataLayer: unknown[] }).dataLayer = [];
  Object.defineProperty(window.navigator, 'onLine', { value: true, configurable: true });
  upload.mockReset();
  upload.mockResolvedValue('https://img.example/flyer.webp');
  reencode.mockReset();
  reencode.mockResolvedValue({ blob: new Blob(['flyer'], { type: 'image/webp' }), mime: 'image/webp', ext: 'webp', width: 10, height: 10 });
  getSession.mockReset();
  getSession.mockResolvedValue({ data: { session: { access_token: 'user-token' } } });
  invoke.mockReset();
  rpc.mockReset();
  let landed = 0;
  rpc.mockImplementation(async (fn: string, args: { p_envelope?: (typeof sent)[number] }) => {
    if (fn === 'organiser_home_v1') return { data: { today: TODAY, organisers: [page] }, error: null };
    if (fn === 'get_organiser_venue_options_v1') return { data: VENUES, error: null };
    if (fn === 'series_command_p5') { sent.push(args.p_envelope!); landed += 1; return { data: { ok: true, new_version: landed }, error: null }; }
    return { data: null, error: { message: 'unexpected ' + fn } };
  });
});
afterEach(() => { cleanup(); Object.assign(flags, { organiserFlyerReader: flagWas.r, organiserP3: flagWas.p, organiserSelfServe: flagWas.s, organiserMatchCreate: flagWas.m }); });

function Where() {
  const { pathname, search } = useLocation();
  return <output data-testid="where">{pathname + search}</output>;
}
function at(path = `${P3_BASE}/create`) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <div className="p3-theme p3-frame">
        <MemoryRouter initialEntries={[path]}>
          <Routes><Route path={`${P3_BASE}/create`} element={<CreateFlow />} /><Route path="*" element={<span data-testid="elsewhere" />} /></Routes>
          <Where />
        </MemoryRouter>
      </div>
    </QueryClientProvider>,
  );
}
const photo = (type = 'image/jpeg') => new File(['x'.repeat(100)], 'flyer.jpg', { type });
async function openFlyer() {
  at();
  fireEvent.click(await screen.findByTestId('p3-new-flyer'));
  return screen.findByTestId('p3-flyer-choose');
}
async function readWith(answer: () => Promise<unknown>, file = photo()) {
  invoke.mockImplementation(answer);
  await openFlyer();
  fireEvent.change(screen.getByTestId('p3-flyer-pick'), { target: { files: [file] } });
}
const stored = (): CreateDraft => parseStoredDraft(window.sessionStorage.getItem(DRAFT_STORE_KEY))!;

const URLS: string[] = [];
const revoked: string[] = [];
beforeEach(() => {
  URLS.length = 0; revoked.length = 0;
  Object.assign(URL, { createObjectURL: vi.fn(() => { const u = `blob:t${URLS.length}`; URLS.push(u); return u; }), revokeObjectURL: vi.fn((u: string) => { revoked.push(u); }) });
});
const hold = () => new Promise(() => {});

describe('reading state', () => {
  it('flags on: title, thumb of the picked photo, no button, no Cancel', async () => {
    invoke.mockImplementation(hold);
    await openFlyer();
    fireEvent.change(screen.getByTestId('p3-flyer-pick'), { target: { files: [photo()] } });
    const r = await screen.findByTestId('p3-flyer-reading');
    expect(r.querySelector('[role="status"]')?.textContent).toBe('Reading your flyer \u2026');
    await waitFor(() => expect(r.querySelector('img.nn-reading-thumb')).toBeTruthy());
    expect(r.querySelectorAll('button, input').length).toBe(0);
    expect(screen.queryByTestId('p3-flyer-cancel')).toBeNull();
  });
  it('matchCreate off: today\'s reading card keeps Cancel', async () => {
    setFlags(true, false);
    invoke.mockImplementation(hold);
    await openFlyer();
    fireEvent.change(screen.getByTestId('p3-flyer-pick'), { target: { files: [photo()] } });
    await screen.findByTestId('p3-flyer-reading');
    expect(screen.getByTestId('p3-flyer-cancel')).toBeTruthy();
    expect(document.querySelector('.nn-reading')).toBeNull();
  });
});

describe('the page it fills', () => {
  async function good() {
    invoke.mockImplementation(async () => ({ data: ROWS[0].read, error: null }));
    await openFlyer();
    const f = photo();
    fireEvent.change(screen.getByTestId('p3-flyer-pick'), { target: { files: [f] } });
    await screen.findByTestId('p3-new-night');
    return f;
  }
  it('a good read holds the cover for that series; done chips only for filled facts; thumb opens the flyer sheet', async () => {
    const f = await good();
    const sid = JSON.parse(window.sessionStorage.getItem(DRAFT_STORE_KEY)!).seriesId as string;
    expect(heldCover(sid)).toBe(f);
    expect(flyerHandoffFor(sid)).toBeTruthy();
    const chips = Array.from(document.querySelectorAll('.nn-chip'));
    const flyerChip = chips.find((c) => /Flyer/.test(c.textContent ?? ''))!;
    expect(flyerChip.classList.contains('nn-done')).toBe(true);
    expect(flyerChip.textContent).toBe('\u2713 Flyer');
    expect(chips.find((c) => c.textContent === 'Video')!.classList.contains('nn-done')).toBe(false);
    expect(chips.find((c) => c.textContent === 'Description')!.classList.contains('nn-done')).toBe(false);
    // the picture's address is set in an effect, after the page is up
    const pic = await screen.findByLabelText('Your main picture');
    fireEvent.click(pic);
    await waitFor(() => expect(document.querySelector('.nns-root')).toBeTruthy());
  });
  it('venue the flyer named but we could not match shows as a muted note', async () => {
    invoke.mockImplementation(async () => ({ data: ROWS[1].read, error: null }));
    await openFlyer();
    fireEvent.change(screen.getByTestId('p3-flyer-pick'), { target: { files: [photo()] } });
    await screen.findByTestId('p3-new-night');
    expect(screen.getByTestId('nn-flyer-notes').textContent).toMatch(/Flyer says: /);
  });
  it('flyer line shows under the nav, above the head, with a handoff', async () => {
    await good();
    const line = screen.getByTestId('nn-flyer-line');
    expect(line.textContent).toBe('Read from your flyer. Please check.');
    expect(line.classList.contains('nn-flyer-line')).toBe(true);
    expect(line.previousElementSibling?.classList.contains('nn-nav')).toBe(true);
    expect(line.nextElementSibling?.classList.contains('nn-head')).toBe(true);
  });
  it('flyer line shows even when the notes are empty', async () => {
    invoke.mockImplementation(async () => ({ data: { ...ROWS[7].read, dates: [{ ...ROWS[7].read.dates[0], date_start: '2026-12-19', date_end: null }] }, error: null }));
    await openFlyer();
    fireEvent.change(screen.getByTestId('p3-flyer-pick'), { target: { files: [photo()] } });
    await screen.findByTestId('p3-new-night');
    expect(screen.queryByTestId('nn-flyer-notes')).toBeNull();
    expect(screen.getByTestId('nn-flyer-line')).toBeTruthy();
  });
  it('no handoff: no flyer line', async () => {
    setFlags(false, true);
    at(P3_PATHS.createStep('form', 'one_date', null));
    await screen.findByTestId('p3-new-night');
    expect(screen.queryByTestId('nn-flyer-line')).toBeNull();
  });
  it('no held file (reload): no main picture, no notes', async () => {
    await good();
    cleanup();
    setHeldCover(null, 'x');
    forgetFlyerHandoff();
    at(`${P3_BASE}/create`);
    await screen.findByTestId('p3-new-night').catch(() => null);
    expect(screen.queryByLabelText('Your main picture')).toBeNull();
    expect(screen.queryByTestId('nn-flyer-notes')).toBeNull();
  });
});

describe('flags off', () => {
  it('no done class, no main picture on the page', async () => {
    setFlags(false, true);
    at(`${P3_BASE}/create`);
    await waitFor(() => expect(document.querySelector('.nn-root') || document.querySelector('[data-testid="p3-ask-next"]')).toBeTruthy());
    expect(document.querySelector('.nn-done')).toBeNull();
    expect(screen.queryByLabelText('Your main picture')).toBeNull();
  });
});

describe('header date and the line under the name', () => {
  const put = (kind: string, patch: Record<string, unknown>) => {
    const d = { ...blankCreate(kind as CreateKind), ...patch };
    window.sessionStorage.setItem(DRAFT_STORE_KEY, JSON.stringify(d));
  };
  async function show(kind: string, patch: Record<string, unknown>) {
    setFlags(false, true);
    put(kind, patch);
    at(P3_PATHS.createStep('form', kind, null));
    await screen.findByTestId('p3-new-night');
    return { head: screen.getByTestId('nn-date').textContent, sub: screen.queryByTestId('nn-sub')?.textContent ?? null };
  }
  it('one-off: short date, no line; Date row stays full', async () => {
    const r = await show('one_date', { firstDate: '2026-12-19' });
    expect(r).toEqual({ head: 'Sat 19 Dec', sub: null });
    expect(screen.getByText('Saturday 19 December')).toBeTruthy();
  });
  it('one-off in another year carries the year', async () => {
    expect((await show('one_date', { firstDate: '2027-01-08' })).head).toBe('Fri 8 Jan 2027');
  });
  it('weekly: Every Friday, From line', async () => {
    expect(await show('weekly', { firstDate: '2026-12-18' })).toEqual({ head: 'Every Friday', sub: 'From Fri 18 Dec' });
  });
  it('weekly with several weekdays names each, Monday first', async () => {
    const rep = (weekdays: number[]) => ({ ...blankCreate('weekly' as CreateKind).repeat, weekdays });
    expect((await show('weekly', { firstDate: '2026-12-18', repeat: rep([4, 2]) })).head).toBe('Every Tue and Thu');
    cleanup();
    expect((await show('weekly', { firstDate: '2026-12-18', repeat: rep([4, 0, 1]) })).head).toBe('Every Mon, Thu and Sun');
    cleanup();
    expect((await show('weekly', { firstDate: '2026-12-18', repeat: rep([1, 2, 3, 4, 5]) })).head).toBe('Every day but Sat and Sun');
    cleanup();
    expect((await show('weekly', { firstDate: '2026-12-18', repeat: rep([0, 1, 2, 3, 4, 5, 6]) })).head).toBe('Every day');
  });
  it('weekly every 2 weeks: Every 2 weeks, plural weekday then From', async () => {
    const rep = (weekdays: number[], interval = 2) => ({ ...blankCreate('weekly' as CreateKind).repeat, weekdays, interval });
    expect(await show('weekly', { firstDate: '2026-12-18', repeat: rep([5]) })).toEqual({ head: 'Every 2 weeks', sub: 'Fridays. From Fri 18 Dec' });
    cleanup();
    expect(await show('weekly', { firstDate: '2026-12-18', repeat: rep([4, 2]) })).toEqual({ head: 'Every 2 weeks', sub: 'Tue and Thu. From Fri 18 Dec' });
    cleanup();
    expect(await show('weekly', { firstDate: '2026-12-18', repeat: rep([5], 1) })).toEqual({ head: 'Every Friday', sub: 'From Fri 18 Dec' });
  });
  it('monthly every 2 months: Every 2 months, From line unchanged', async () => {
    const repeat = { ...blankCreate('monthly' as CreateKind).repeat, interval: 2 };
    expect(await show('monthly', { firstDate: '2026-12-19', repeat })).toEqual({ head: 'Every 2 months', sub: 'From Sat 19 Dec' });
  });
  it('monthly: Every month, From line', async () => {
    expect(await show('monthly', { firstDate: '2026-12-19' })).toEqual({ head: 'Every month', sub: 'From Sat 19 Dec' });
  });
  it('picked dates: first date short, line until an extra date is picked', async () => {
    expect(await show('other_dates', { firstDate: '2026-12-19' })).toEqual({ head: 'Sat 19 Dec', sub: 'More dates to pick' });
    cleanup();
    expect(await show('other_dates', { firstDate: '2026-12-19', extraDates: ['2026-12-26'] })).toEqual({ head: 'Sat 19 Dec', sub: null });
  });
  it('no date: Pick a date, no line', async () => {
    expect(await show('weekly', {})).toEqual({ head: 'Pick a date', sub: null });
  });
});

describe('flyer save record', () => {
  it('onCreated records the flyer save once, then forgets the flyer', async () => {
    invoke.mockImplementation(async () => ({ data: ROWS[0].read, error: null }));
    await openFlyer();
    fireEvent.change(screen.getByTestId('p3-flyer-pick'), { target: { files: [photo()] } });
    await screen.findByTestId('p3-new-night');
    (window as unknown as { dataLayer: unknown[] }).dataLayer = [];
    const sid = stored().seriesId;
    expect(flyerHandoffFor(sid)).toBeTruthy();
    await waitFor(() => expect(flyerHandoffFor(sid)).toBeNull(), { timeout: 4000 });
    const saves = ((window as unknown as { dataLayer: Array<Record<string, unknown>> }).dataLayer).filter((e) => JSON.stringify(e).includes('flyer_read_saved'));
    expect(saves).toHaveLength(1);
  });
});
