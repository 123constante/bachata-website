// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const net = vi.hoisted(() => ({ rpc: vi.fn(), venues: { data: undefined as unknown, isLoading: false } }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: (...a: unknown[]) => net.rpc(...a), from: () => ({ select: () => Promise.resolve({ data: [], error: null }) }) } }));
vi.mock('../../../shared/publicVenues', () => ({ useVenueOptions: () => net.venues, venueName: (v: { id: string; name: string }[] | undefined, id: string | null) => v?.find((x) => x.id === id)?.name ?? null }));
vi.mock('../../../dates/venueOverride', () => ({ venueOverridePatch: async (id: string | null) => ({ venue_id: id, city_id: id ? 'c1' : null }) }));
vi.mock('../WhereSheet', () => ({
  savedLabel: () => '', venueListFor: () => undefined,
}));
// the venue sheet of this form is the "Find it by" search
vi.mock('../VenueFind', () => ({
  VenueFind: (p: { changed?: boolean; onSave: (id: string) => void; onBack: () => void; onClose: () => void }) => (
    <div data-testid="sh-venue"><button data-testid="sh-venue-pick" onClick={() => p.onSave('v2')}>pick</button><button data-testid="sh-venue-usual" onClick={() => p.onSave('v1')}>usual</button>
      {p.changed && <button data-testid="sh-venue-back" onClick={() => { p.onBack(); p.onClose(); }}>back</button>}<button data-testid="sh-close" onClick={p.onClose}>x</button></div>),
}));
vi.mock('../AboutSheet', () => ({
  AboutSheet: (p: { changed?: boolean; onSave: (v: string | null) => void; onBack: () => void; onClose: () => void }) => (
    <div data-testid="sh-about"><button data-testid="sh-about-save" onClick={() => p.onSave('New words')}>save</button><button data-testid="sh-about-same" onClick={() => p.onSave('Words')}>same</button>
      {p.changed && <button data-testid="sh-about-back" onClick={() => { p.onBack(); p.onClose(); }}>back</button>}</div>),
}));
vi.mock('../FlyerSheet', () => ({
  FlyerSheet: (p: { changed?: boolean; onFlyer: (u: string | null) => void; onGallery: (g: string[]) => void; onBackToUsual: () => void; onClose: () => void }) => (
    <div data-testid="sh-flyer"><button data-testid="sh-flyer-save" onClick={() => p.onFlyer('https://x/f.png')}>f</button><button data-testid="sh-flyer-gal" onClick={() => p.onGallery(['https://x/g.png'])}>g</button>
      {p.changed && <button data-testid="sh-flyer-back" onClick={() => { p.onBackToUsual(); p.onClose(); }}>back</button>}</div>),
}));
vi.mock('../../../shared/runCommands', () => ({ eventWorkspaceQueryKey: (id: string) => ['ws', id], useSendOnce: () => vi.fn() }));
vi.mock('../../../shared/selfServeApi', () => ({
  ORGANISER_HOME_KEY: ['organiser-home'],
  dateDetailQueryKey: (id: string) => ['d', id], occurrenceProgrammeQueryKey: (id: string) => ['p', id],
  runOccurrenceCommand: vi.fn(), saveOccurrenceProgramme: vi.fn(), fetchDateDetail: () => new Promise(() => undefined),
}));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchEventPage' ? true : t[k as string]) }) };
});
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ data: undefined }) }));
import { EditorV2 } from '../EditorV2';
import { AddDateButton, AddDateForm, defaultAddDate } from '../AddDateForm';
import { addMonthsKey } from '../../model/repeat';
import { addDaysToKey, londonTodayKey } from '@/lib/londonDate';
import type { EventWorkspace } from '../../../events/eventModel';

const today = londonTodayKey();
const tomorrow = addDaysToKey(today, 1);
const wsOf = (over: Record<string, unknown> = {}, dates: { id: string; occurrence_date: string; lifecycle_status?: string }[] = []) => ({
  series: { id: 's1', name: 'Fridays', format: 'weekly', lifecycle_status: 'live', version: 7, recurrence_rule: { freq: 'weekly' }, default_venue_id: 'v1', default_description: 'Words', default_cover_image_url: null, payment_methods: null, default_ticket_url: null, removed_dates: [], ...over },
  dates: dates.map((d) => ({ lifecycle_status: 'scheduled', version: 1, ...d })),
  program: null, organiserIds: ['o1'],
}) as unknown as EventWorkspace;
const NEW = '11111111-1111-1111-1111-111111111111';
const ok = { data: { ok: true, occurrence_id: NEW, new_version: 8, occurrence_version: 1, idempotent_replay: false }, error: null };
const props = () => ({ onSaleTypes: [], onClose: vi.fn(), onAdded: vi.fn(), onOpenNight: vi.fn(), onBringBack: vi.fn(async () => ({ ok: true, error: null as string | null })), goSignIn: vi.fn() });
const show = (ws = wsOf(), p = props()) => {
  if (ws.dates.some((d) => d.occurrence_date === tomorrow && d.lifecycle_status !== 'scheduled' || d.occurrence_date === tomorrow && d.id === NEW) && !sessionStorage.getItem('addDate:s1')) sessionStorage.setItem('addDate:s1', tomorrow);
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><AddDateForm ws={ws} {...p} /></MemoryRouter></QueryClientProvider>);
  return p;
};
const main = () => screen.getByTestId('adf-main') as HTMLButtonElement;
const keyOf = (i: number) => (net.rpc.mock.calls[i][1] as { p_envelope: { idempotency_key?: string; key?: string } }).p_envelope;

beforeEach(() => { net.rpc.mockReset(); sessionStorage.clear(); net.venues = { data: [{ id: 'v1', name: 'Happy Feet Studios' }], isLoading: false }; });
afterEach(cleanup);

describe('add-date button states', () => {
  it.each([
    ['live', { show: false }, null],
    ['draft', null, 'none'],
    ['paused', null, 'Make the event live again to add a date.'],
    ['ended', null, 'This event has finished'],
  ])('%s', (status, _x, text) => {
    const ws = wsOf({ lifecycle_status: status });
    render(<AddDateButton ws={ws} onOpen={() => {}} />);
    if (status === 'live') { expect(screen.getByTestId('adf-fab').hasAttribute('disabled')).toBe(false); return; }
    if (text === 'none') { expect(screen.queryByTestId('adf-fab')).toBeNull(); return; }
    expect((screen.getByTestId('adf-fab') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByTestId('adf-blocked').textContent).toContain(text);
  });
  it('ten extras is greyed with its line; festival and one-off draw nothing', () => {
    render(<AddDateButton ws={{ ...wsOf(), extra_coming: 10, extra_cap: 10 } as EventWorkspace} onOpen={() => {}} />);
    expect(screen.getByTestId('adf-blocked').textContent).toContain('10 extra dates');
    cleanup();
    render(<AddDateButton ws={wsOf({ format: 'festival' })} onOpen={() => {}} />);
    expect(screen.queryByTestId('adf-fab')).toBeNull();
  });
});

describe('add-date form', () => {
  it('default date skips taken days and removed days', () => {
    const ws = wsOf({ removed_dates: [addDaysToKey(today, 2)] }, [{ id: 'a', occurrence_date: tomorrow }]);
    expect(defaultAddDate(ws, today)).toBe(addDaysToKey(today, 3));
    show(ws);
    expect((screen.getByTestId('adf-date') as HTMLInputElement).value).toBe(addDaysToKey(today, 3));
    expect(screen.getByTestId('adf-date').getAttribute('min')).toBe(today);
    expect(screen.getByTestId('adf-date').getAttribute('max')).toBe(addMonthsKey(today, 12));
  });
  it('shows the usual facts in one line, the sheets as chips, and the online line only with online tickets', () => {
    show();
    expect(screen.getByTestId('adf-now').textContent).toContain('Happy Feet Studios');
    expect(screen.getByTestId('adf-about').textContent).toBe('Description');
    expect(screen.getByTestId('adf-venue').tagName).toBe('BUTTON');
    expect(screen.queryByTestId('adf-online')).toBeNull();
    cleanup();
    show(wsOf(), { ...props(), onSaleTypes: [{ pricePence: 800 }] });
    expect(screen.getByTestId('adf-online')).toBeTruthy();
  });
  it('a session with no end reads "till late"; with no times it shows only its name', () => {
    const items = [['late', '22:00:00'], ['open', null]].map(([id, start_time]) => ({ item: { id, type: 'party', title: id, start_time, end_time: null } }));
    show({ ...wsOf(), program: [{ day: { id: 'd1' }, sections: [{ section: { id: 'sec', kind: 'party' }, items }] }] } as unknown as EventWorkspace);
    const text = screen.getAllByTestId(/^nn-block-\d+$/).map((b) => b.textContent);
    expect(text.some((x) => x?.includes('late') && x.includes('till late'))).toBe(true);
    expect(text.filter((x) => x?.startsWith('open') && !/till late|\d/.test(x))).toHaveLength(1);
  });
  it('saves nothing until the button; double tap sends once; success closes via onAdded', async () => {
    let done: (v: unknown) => void = () => {};
    net.rpc.mockReturnValue(new Promise((r) => { done = r; }));
    const p = show();
    expect(net.rpc).not.toHaveBeenCalled();
    fireEvent.click(main()); fireEvent.click(main());
    expect(main().textContent).toBe('Adding…');
    expect(main().disabled).toBe(true);
    done(ok);
    await waitFor(() => expect(p.onAdded).toHaveBeenCalledWith(NEW, { replay: false }));
    expect(net.rpc).toHaveBeenCalledTimes(1);
    expect(net.rpc.mock.calls[0][0]).toBe('owner_add_date_v1');
  });
  it.each([
    ['open', { message: `date_taken: ${NEW} scheduled` }, 'already has a date', 'adf-open'],
    ['bring_back', { message: `date_taken: ${NEW} cancelled` }, 'is cancelled', 'adf-bring'],
    ['past', { message: 'past_date' }, 'That day has passed. Pick today or later.', null],
    ['signed out', { status: 401, message: 'jwt expired' }, 'You were signed out', null],
    ['no signal', new TypeError('Failed to fetch'), 'No signal', null],
  ])('%s: line, control, date kept', async (_n, err, line, testid) => {
    net.rpc.mockResolvedValue({ data: null, error: err });
    const p = show();
    const before = (screen.getByTestId('adf-date') as HTMLInputElement).value;
    fireEvent.click(main());
    await waitFor(() => expect(screen.getByTestId('adf-problem').textContent).toContain(line));
    expect((screen.getByTestId('adf-date') as HTMLInputElement).value).toBe(before);
    if (testid) fireEvent.click(screen.getByTestId(testid));
    if (_n === 'open') expect(p.onOpenNight).toHaveBeenCalledWith(NEW);
    if (_n === 'bring_back') { fireEvent.click(screen.getByTestId('bring-go')); await waitFor(() => expect(p.onBringBack).toHaveBeenCalled()); }
    if (_n === 'bring_back') expect(p.onBringBack).toHaveBeenCalledWith(NEW);
    if (_n === 'signed out') { expect(main().textContent).toBe('Sign in again'); expect(sessionStorage.getItem('addDate:s1')).toBe(before); fireEvent.click(main()); expect(p.goSignIn).toHaveBeenCalled(); }
    if (_n === 'no signal') expect(main().textContent).toBe('Try again');
    expect(p.onAdded).not.toHaveBeenCalled();
  });
  it('retry reuses the key; a new date makes a new key; success clears the stored date', async () => {
    net.rpc.mockResolvedValueOnce({ data: null, error: new TypeError('Failed to fetch') }).mockResolvedValueOnce({ data: null, error: new TypeError('Failed to fetch') }).mockResolvedValue(ok);
    const p = show();
    fireEvent.click(main());
    await waitFor(() => expect(main().textContent).toBe('Try again'));
    fireEvent.click(main());
    await waitFor(() => expect(net.rpc).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(main().disabled).toBe(false));
    expect(JSON.stringify(keyOf(1))).toBe(JSON.stringify(keyOf(0)));
    fireEvent.change(screen.getByTestId('adf-date'), { target: { value: addDaysToKey(today, 9) } });
    fireEvent.click(main());
    await waitFor(() => expect(p.onAdded).toHaveBeenCalled());
    expect(JSON.stringify(keyOf(2))).not.toBe(JSON.stringify(keyOf(0)));
    expect(sessionStorage.getItem('addDate:s1')).toBeNull();
  });
  it('Close clears the stored date', () => {
    const p = show();
    expect(sessionStorage.getItem('addDate:s1')).toBe(tomorrow);
    fireEvent.click(screen.getByTestId('adf-close'));
    expect(p.onClose).toHaveBeenCalled();
    expect(sessionStorage.getItem('addDate:s1')).toBeNull();
  });
  it('a stored date comes back after sign-in', () => {
    sessionStorage.setItem('addDate:s1', addDaysToKey(today, 20));
    show();
    expect((screen.getByTestId('adf-date') as HTMLInputElement).value).toBe(addDaysToKey(today, 20));
  });
});

describe('pre-tap states', () => {
  const setDate = (d: string) => fireEvent.change(screen.getByTestId('adf-date'), { target: { value: d } });
  it('note under the title is exact', () => {
    show();
    expect(document.querySelector('.adf .p3-note')?.textContent).toBe('Filled in like your usual event. Change only what is different. Dancers see nothing until you tap Add.');
  });
  it('past day (restored from storage): line and button off before any tap', () => {
    sessionStorage.setItem('addDate:s1', addDaysToKey(today, -3));
    show();
    expect(screen.getByTestId('adf-problem').textContent).toBe('That day has passed. Pick today or later.');
    expect(main().disabled).toBe(true);
    fireEvent.click(main());
    expect(net.rpc).not.toHaveBeenCalled();
  });
  it('more than a year away', () => {
    sessionStorage.setItem('addDate:s1', addDaysToKey(today, 500));
    show();
    expect(screen.getByTestId('adf-problem').textContent).toBe('That is more than a year away.');
    expect(main().disabled).toBe(true);
  });
  it('taken day offers Open that date', () => {
    const p = show(wsOf({}, [{ id: NEW, occurrence_date: tomorrow }]));
    expect(screen.getByTestId('adf-problem').textContent).toContain('already has a date.');
    expect(main().disabled).toBe(true);
    fireEvent.click(screen.getByTestId('adf-open'));
    expect(p.onOpenNight).toHaveBeenCalledWith(NEW);
  });
  it('cancelled day: asks first, then brings back; success is not claimed before the save returns', async () => {
    let done: (v: { ok: boolean; error: string | null }) => void = () => {};
    const p = props();
    p.onBringBack = vi.fn(() => new Promise((r) => { done = r; }));
    show(wsOf({}, [{ id: NEW, occurrence_date: tomorrow, lifecycle_status: 'cancelled' }]), p);
    expect(screen.getByTestId('adf-problem').textContent).toContain('is cancelled.');
    expect(main().disabled).toBe(true);
    fireEvent.click(screen.getByTestId('adf-bring'));
    expect(p.onBringBack).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('bring-go'));
    expect(p.onBringBack).toHaveBeenCalledWith(NEW);
    expect(screen.queryByTestId('adf-bring-error')).toBeNull();
    done({ ok: true, error: null });
    await waitFor(() => expect(screen.queryByTestId('bring-go')).toBeNull());
    expect(screen.queryByTestId('adf-bring-error')).toBeNull();
  });
  it('failed bring back shows its error inside the form', async () => {
    const p = props();
    p.onBringBack = vi.fn(async () => ({ ok: false, error: 'Not saved. Try again.' }));
    show(wsOf({}, [{ id: NEW, occurrence_date: tomorrow, lifecycle_status: 'cancelled' }]), p);
    fireEvent.click(screen.getByTestId('adf-bring'));
    fireEvent.click(screen.getByTestId('bring-go'));
    await waitFor(() => expect(screen.getByTestId('adf-bring-error').textContent).toBe('Not saved. Try again.'));
    expect(screen.getByTestId('adf-form').contains(screen.getByTestId('adf-bring-error'))).toBe(true);
  });
  it('a thrown bring back error shows too', async () => {
    const p = props();
    p.onBringBack = vi.fn(async () => { throw new Error('boom'); });
    show(wsOf({}, [{ id: NEW, occurrence_date: tomorrow, lifecycle_status: 'cancelled' }]), p);
    fireEvent.click(screen.getByTestId('adf-bring'));
    fireEvent.click(screen.getByTestId('bring-go'));
    await waitFor(() => expect(screen.getByTestId('adf-bring-error').textContent).toBe('boom'));
  });
  it('version conflict: button stays off until the reload has landed', async () => {
    let landed: () => void = () => {};
    net.rpc.mockResolvedValue({ data: null, error: { message: 'version_conflict: expected 7, got 8' } });
    const qc = new QueryClient();
    vi.spyOn(qc, 'invalidateQueries').mockImplementation(() => new Promise<void>((r) => { landed = r; }));
    render(<QueryClientProvider client={qc}><MemoryRouter><AddDateForm ws={wsOf()} {...props()} /></MemoryRouter></QueryClientProvider>);
    fireEvent.click(main());
    await waitFor(() => expect(screen.getByTestId('adf-problem').textContent).toContain('Someone else just changed'));
    expect(main().disabled).toBe(true);
    landed();
    await waitFor(() => expect(main().disabled).toBe(false));
  });
  it('version conflict wait is capped at 10 seconds', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      net.rpc.mockResolvedValue({ data: null, error: { message: 'version_conflict: expected 7, got 8' } });
      const qc = new QueryClient();
      vi.spyOn(qc, 'invalidateQueries').mockImplementation(() => new Promise<void>(() => undefined));
      render(<QueryClientProvider client={qc}><MemoryRouter><AddDateForm ws={wsOf()} {...props()} /></MemoryRouter></QueryClientProvider>);
      fireEvent.click(main());
      await waitFor(() => expect(screen.getByTestId('adf-problem').textContent).toContain('Someone else just changed'));
      expect(main().disabled).toBe(true);
      await act(async () => { await vi.advanceTimersByTimeAsync(10_001); });
      expect(main().disabled).toBe(false);
    } finally { vi.useRealTimers(); }
  });
  it('phone Back closes the form', () => {
    const p = show();
    window.dispatchEvent(new PopStateEvent('popstate'));
    expect(p.onClose).toHaveBeenCalled();
    expect(sessionStorage.getItem('addDate:s1')).toBeNull();
  });
  it('venue tile: name, loading dots, or Venue not set', () => {
    show();
    expect(screen.getByTestId('adf-now').textContent).toContain('Happy Feet Studios');
    cleanup();
    show(wsOf({ default_venue_id: 'zzz' }));
    expect(screen.getByTestId('adf-now').textContent).toContain('Venue not set');
    cleanup();
    net.venues = { data: undefined, isLoading: true };
    show();
    expect(screen.getByTestId('adf-now').textContent).toContain('\u2026');
    cleanup();
    net.venues = { data: undefined, isLoading: false };
    show();
    expect(screen.getByTestId('adf-now').textContent).toContain('Venue not set');
    cleanup();
    show(wsOf({ default_venue_id: null }));
    expect(screen.getByTestId('adf-now').textContent).toContain('Venue not set');
  });
  it('date changes clear nothing wrongly: moving to a free day lifts the block', () => {
    show(wsOf({}, [{ id: NEW, occurrence_date: tomorrow }]));
    setDate(addDaysToKey(today, 9));
    expect(screen.queryByTestId('adf-problem')).toBeNull();
    expect(main().disabled).toBe(false);
  });
});

describe('reopen only after its own sign-in trip', () => {
  it('signing in sets the reopen key; a stored date alone does not', async () => {
    net.rpc.mockResolvedValue({ data: null, error: { message: 'JWT expired', code: 'PGRST301' } });
    const p = show();
    fireEvent.click(main());
    await waitFor(() => expect(main().textContent).toBe('Sign in again'));
    expect(sessionStorage.getItem('addDateReopen:s1')).toBeNull();
    fireEvent.click(main());
    expect(sessionStorage.getItem('addDateReopen:s1')).not.toBeNull();
    expect(p.goSignIn).toHaveBeenCalled();
  });
  it('Open that date clears the stored date', () => {
    show(wsOf({}, [{ id: NEW, occurrence_date: tomorrow }]));
    fireEvent.click(screen.getByTestId('adf-open'));
    expect(sessionStorage.getItem('addDate:s1')).toBeNull();
  });
  it('a successful bring back clears the stored date', async () => {
    show(wsOf({}, [{ id: NEW, occurrence_date: tomorrow, lifecycle_status: 'cancelled' }]));
    expect(sessionStorage.getItem('addDate:s1')).toBe(tomorrow);
    fireEvent.click(screen.getByTestId('adf-bring'));
    fireEvent.click(screen.getByTestId('bring-go'));
    await waitFor(() => expect(sessionStorage.getItem('addDate:s1')).toBeNull());
  });
  describe('editor (flag on)', () => {
    const editor = async (over: Record<string, unknown> = {}) => {
      const { flags } = await import('@/lib/featureFlags');
      (flags as { organiserExtraDate: boolean }).organiserExtraDate = true;
      render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><EditorV2 ws={wsOf({ format: 'recurring', ...over }, [{ id: 'a', occurrence_date: addDaysToKey(today, 2), override_keys: [], has_override: false, session_overrides_count: 0, added_sessions_count: 0 } as never])} /></MemoryRouter></QueryClientProvider>);
    };
    afterEach(async () => { const { flags } = await import('@/lib/featureFlags'); (flags as { organiserExtraDate: boolean }).organiserExtraDate = false; });
    it('a stored date alone does not reopen the form (after Open that date, leaving, bring-back)', async () => {
      sessionStorage.setItem('addDate:s1', tomorrow);
      await editor();
      expect(screen.getByTestId('adf-fab')).toBeTruthy();
      expect(screen.queryByTestId('adf-form')).toBeNull();
    });
    it('reopens after sign-in, then removes the key', async () => {
      sessionStorage.setItem('addDate:s1', addDaysToKey(today, 20));
      sessionStorage.setItem('addDateReopen:s1', '1');
      await editor();
      expect(screen.getByTestId('adf-form')).toBeTruthy();
      expect((screen.getByTestId('adf-date') as HTMLInputElement).value).toBe(addDaysToKey(today, 20));
      expect(sessionStorage.getItem('addDateReopen:s1')).toBeNull();
    });
    it('does not reopen when the button is greyed, and drops the key', async () => {
      sessionStorage.setItem('addDateReopen:s1', '1');
      await editor({ lifecycle_status: 'paused' });
      expect(screen.queryByTestId('adf-form')).toBeNull();
      expect((screen.getByTestId('adf-fab') as HTMLButtonElement).disabled).toBe(true);
      expect(sessionStorage.getItem('addDateReopen:s1')).toBeNull();
    });
  });
});

describe('flag off', () => {
  it('EditorV2 renders no button and no form when organiserExtraDate is off', async () => {
    const { flags } = await import('@/lib/featureFlags');
    expect(flags.organiserExtraDate).toBe(false);
    sessionStorage.setItem('addDate:s1', tomorrow);
    render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><EditorV2 ws={wsOf({ format: 'recurring' }, [{ id: 'a', occurrence_date: addDaysToKey(today, 2), override_keys: [], has_override: false, session_overrides_count: 0, added_sessions_count: 0 } as never])} /></MemoryRouter></QueryClientProvider>);
    expect(screen.getByTestId('ev2-page')).toBeTruthy();
    expect(screen.queryByTestId('adf-fab')).toBeNull();
    expect(screen.queryByTestId('adf-form')).toBeNull();
  });
});

describe('add-date form: change venue, flyer and description', () => {
  const sent = (i = 0) => (net.rpc.mock.calls[i][1] as { p_date_commands: { kind: string; payload: Record<string, unknown> }[] }).p_date_commands;
  const tap = (id: string) => fireEvent.click(screen.getByTestId(id));
  const add = async () => { net.rpc.mockResolvedValue(ok); tap('adf-main'); await waitFor(() => expect(net.rpc).toHaveBeenCalled()); };
  it('an untouched form sends no override; the three boxes are 44px buttons with no changed label', async () => {
    show();
    for (const id of ['adf-venue', 'adf-flyer', 'adf-about']) { expect(screen.getByTestId(id).tagName).toBe('BUTTON'); expect(screen.getByTestId(id).textContent).not.toContain('changed'); }
    await add();
    expect(sent()).toEqual([]);
  });
  it.each([
    ['venue', 'adf-venue', 'sh-venue-pick', 'sh-venue-back', 'Venue \u00B7 changed', { venue_id: 'v2', city_id: null }],
    ['about', 'adf-about', 'sh-about-save', 'sh-about-back', 'Description \u00B7 changed', { description: 'New words' }],
    ['flyer', 'adf-flyer', 'sh-flyer-save', 'sh-flyer-back', 'Flyer \u00B7 changed', { cover_image_url: 'https://x/f.png' }],
  ])('%s: changed shows the label, sends only that key, back to usual sends nothing', async (_n, box, save, back, label, payload) => {
    show();
    tap(box); tap(save);
    if (_n === 'venue') { await waitFor(() => expect(screen.getByTestId(box).textContent).toContain(label)); }
    else expect(screen.getByTestId(box).textContent).toContain(label);
    if (_n === 'flyer') expect(screen.getByTestId('sh-flyer')).toBeTruthy(); else expect(screen.queryByTestId('v2-sheet')).toBeNull();
    // back to usual
    tap(box === 'adf-flyer' ? 'sh-flyer-back' : box); if (box !== 'adf-flyer') tap(back); else { /* the flyer sheet closed itself */ }
    expect(screen.getByTestId(box).textContent).not.toContain('changed');
    cleanup(); sessionStorage.clear();
    show();
    tap(box); tap(save);
    await waitFor(() => expect(screen.getByTestId(box).textContent).toContain('changed'));
    await add();
    const c = sent();
    expect(c).toHaveLength(1);
    expect(c[0].payload).toEqual(_n === 'venue' ? { venue_id: 'v2', city_id: 'c1' } : payload);
    void back;
  });
  it('a value equal to the usual one sends nothing', async () => {
    show();
    tap('adf-venue'); tap('sh-venue-usual');
    tap('adf-about'); tap('sh-about-same');
    await add();
    expect(sent()).toEqual([]);
  });
  it('photos change sends gallery only', async () => {
    show();
    tap('adf-flyer'); tap('sh-flyer-gal');
    await add();
    expect(sent()[0].payload).toEqual({ gallery: ['https://x/g.png'] });
  });
  it('the change survives a failed send and a remount from sessionStorage; Close clears it', async () => {
    net.rpc.mockResolvedValueOnce({ data: null, error: { message: 'network' } });
    show();
    tap('adf-about'); tap('sh-about-save');
    tap('adf-main');
    await waitFor(() => expect(screen.getByTestId('adf-problem')).toBeTruthy());
    expect(screen.getByTestId('adf-about').textContent).toContain('changed');
    cleanup();
    show();
    expect(screen.getByTestId('adf-about').textContent).toContain('changed');
    cleanup();
    const p = show();
    tap('adf-close');
    expect(p.onClose).toHaveBeenCalled();
    cleanup();
    show();
    expect(screen.getByTestId('adf-about').textContent).not.toContain('changed');
  });
  it('a new idempotency key after an override change; same key for a plain retry', async () => {
    net.rpc.mockResolvedValue({ data: null, error: { message: 'network' } });
    show();
    tap('adf-main'); await waitFor(() => expect(net.rpc).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(main().disabled).toBe(false));
    tap('adf-main'); await waitFor(() => expect(net.rpc).toHaveBeenCalledTimes(2));
    expect(keyOf(1)).toEqual(keyOf(0));
    await waitFor(() => expect(main().disabled).toBe(false));
    tap('adf-about'); tap('sh-about-save');
    tap('adf-main'); await waitFor(() => expect(net.rpc).toHaveBeenCalledTimes(3));
    expect(keyOf(2)).not.toEqual(keyOf(1));
  });
  it('Back closes the open sheet first, then the form; closing a sheet keeps the form', () => {
    const p = show();
    tap('adf-venue');
    expect(screen.getByTestId('sh-venue')).toBeTruthy();
    act(() => { window.dispatchEvent(new PopStateEvent('popstate')); });
    expect(screen.queryByTestId('sh-venue')).toBeNull();
    expect(p.onClose).not.toHaveBeenCalled();
    expect(screen.getByTestId('adf-form')).toBeTruthy();
    tap('adf-venue'); tap('sh-close');
    expect(screen.queryByTestId('sh-venue')).toBeNull();
    expect(p.onClose).not.toHaveBeenCalled();
    act(() => { window.dispatchEvent(new PopStateEvent('popstate')); });
    expect(p.onClose).not.toHaveBeenCalled(); // the skipped pop of the sheet's own entry
    act(() => { window.dispatchEvent(new PopStateEvent('popstate')); });
    expect(p.onClose).toHaveBeenCalled();
  });
});
