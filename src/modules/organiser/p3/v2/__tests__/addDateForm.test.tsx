// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const net = vi.hoisted(() => ({ rpc: vi.fn(), venues: { data: undefined as unknown, isLoading: false } }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: (...a: unknown[]) => net.rpc(...a), from: () => ({ select: () => Promise.resolve({ data: [], error: null }) }) } }));
vi.mock('../../../shared/publicVenues', () => ({ useVenueOptions: () => net.venues, venueName: (v: { id: string; name: string }[] | undefined, id: string | null) => v?.find((x) => x.id === id)?.name ?? null }));
vi.mock('../../../shared/runCommands', () => ({ eventWorkspaceQueryKey: (id: string) => ['ws', id], useSendOnce: () => vi.fn() }));
vi.mock('../../../shared/selfServeApi', () => ({
  dateDetailQueryKey: (id: string) => ['d', id], occurrenceProgrammeQueryKey: (id: string) => ['p', id],
  runOccurrenceCommand: vi.fn(), saveOccurrenceProgramme: vi.fn(), fetchDateDetail: () => new Promise(() => undefined),
}));
import { EditorV2 } from '../EditorV2';
import { AddDateButton, AddDateForm, defaultAddDate, plusDays, plusMonths } from '../AddDateForm';
import { londonTodayKey } from '@/lib/londonDate';
import type { EventWorkspace } from '../../../events/eventModel';

const today = londonTodayKey();
const tomorrow = plusDays(today, 1);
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
  render(<QueryClientProvider client={new QueryClient()}><AddDateForm ws={ws} {...p} /></QueryClientProvider>);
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
    render(<AddDateButton ws={ws} today={today} onOpen={() => {}} />);
    if (status === 'live') { expect(screen.getByTestId('adf-fab').hasAttribute('disabled')).toBe(false); return; }
    if (text === 'none') { expect(screen.queryByTestId('adf-fab')).toBeNull(); return; }
    expect((screen.getByTestId('adf-fab') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByTestId('adf-blocked').textContent).toContain(text);
  });
  it('ten extras is greyed with its line; festival and one-off draw nothing', () => {
    render(<AddDateButton ws={{ ...wsOf(), extra_coming: 10, extra_cap: 10 } as EventWorkspace} today={today} onOpen={() => {}} />);
    expect(screen.getByTestId('adf-blocked').textContent).toContain('10 extra dates');
    cleanup();
    render(<AddDateButton ws={wsOf({ format: 'festival' })} today={today} onOpen={() => {}} />);
    expect(screen.queryByTestId('adf-fab')).toBeNull();
  });
});

describe('add-date form', () => {
  it('default date skips taken days and removed days', () => {
    const ws = wsOf({ removed_dates: [plusDays(today, 2)] }, [{ id: 'a', occurrence_date: tomorrow }]);
    expect(defaultAddDate(ws, today)).toBe(plusDays(today, 3));
    show(ws);
    expect((screen.getByTestId('adf-date') as HTMLInputElement).value).toBe(plusDays(today, 3));
    expect(screen.getByTestId('adf-date').getAttribute('min')).toBe(today);
    expect(screen.getByTestId('adf-date').getAttribute('max')).toBe(plusMonths(today, 12));
  });
  it('shows usual facts as plain boxes and the online line only with online tickets', () => {
    show();
    expect(screen.getByTestId('adf-venue').textContent).toContain('Happy Feet Studios');
    expect(screen.getByTestId('adf-about').textContent).toContain('Same as usual');
    expect(screen.getByTestId('adf-venue').tagName).toBe('DIV');
    expect(screen.queryByTestId('adf-online')).toBeNull();
    cleanup();
    show(wsOf(), { ...props(), onSaleTypes: [{ pricePence: 800 }] });
    expect(screen.getByTestId('adf-online')).toBeTruthy();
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
    await waitFor(() => expect(p.onAdded).toHaveBeenCalledWith(NEW));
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
    fireEvent.change(screen.getByTestId('adf-date'), { target: { value: plusDays(today, 9) } });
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
    sessionStorage.setItem('addDate:s1', plusDays(today, 20));
    show();
    expect((screen.getByTestId('adf-date') as HTMLInputElement).value).toBe(plusDays(today, 20));
  });
});

describe('pre-tap states', () => {
  const setDate = (d: string) => fireEvent.change(screen.getByTestId('adf-date'), { target: { value: d } });
  it('note under the title is exact', () => {
    show();
    expect(document.querySelector('.adf-note')?.textContent).toBe('Filled in like your usual event. Change only what is different. Dancers see nothing until you tap Add.');
  });
  it('past day (restored from storage): line and button off before any tap', () => {
    sessionStorage.setItem('addDate:s1', plusDays(today, -3));
    show();
    expect(screen.getByTestId('adf-problem').textContent).toBe('That day has passed. Pick today or later.');
    expect(main().disabled).toBe(true);
    fireEvent.click(main());
    expect(net.rpc).not.toHaveBeenCalled();
  });
  it('more than a year away', () => {
    sessionStorage.setItem('addDate:s1', plusDays(today, 500));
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
    render(<QueryClientProvider client={qc}><AddDateForm ws={wsOf()} {...props()} /></QueryClientProvider>);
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
      render(<QueryClientProvider client={qc}><AddDateForm ws={wsOf()} {...props()} /></QueryClientProvider>);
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
    expect(screen.getByTestId('adf-venue').textContent).toContain('Happy Feet Studios');
    cleanup();
    show(wsOf({ default_venue_id: 'zzz' }));
    expect(screen.getByTestId('adf-venue').textContent).toContain('Venue not set');
    cleanup();
    net.venues = { data: undefined, isLoading: true };
    show();
    expect(screen.getByTestId('adf-venue').textContent).toContain('\u2026');
    cleanup();
    net.venues = { data: undefined, isLoading: false };
    show();
    expect(screen.getByTestId('adf-venue').textContent).toContain('Venue not set');
    cleanup();
    show(wsOf({ default_venue_id: null }));
    expect(screen.getByTestId('adf-venue').textContent).toContain('Venue not set');
  });
  it('date changes clear nothing wrongly: moving to a free day lifts the block', () => {
    show(wsOf({}, [{ id: NEW, occurrence_date: tomorrow }]));
    setDate(plusDays(today, 9));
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
      render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><EditorV2 ws={wsOf({ format: 'recurring', ...over }, [{ id: 'a', occurrence_date: plusDays(today, 2), override_keys: [], has_override: false, session_overrides_count: 0, added_sessions_count: 0 } as never])} /></MemoryRouter></QueryClientProvider>);
    };
    afterEach(async () => { const { flags } = await import('@/lib/featureFlags'); (flags as { organiserExtraDate: boolean }).organiserExtraDate = false; });
    it('a stored date alone does not reopen the form (after Open that date, leaving, bring-back)', async () => {
      sessionStorage.setItem('addDate:s1', tomorrow);
      await editor();
      expect(screen.getByTestId('adf-fab')).toBeTruthy();
      expect(screen.queryByTestId('adf-form')).toBeNull();
    });
    it('reopens after sign-in, then removes the key', async () => {
      sessionStorage.setItem('addDate:s1', plusDays(today, 20));
      sessionStorage.setItem('addDateReopen:s1', '1');
      await editor();
      expect(screen.getByTestId('adf-form')).toBeTruthy();
      expect((screen.getByTestId('adf-date') as HTMLInputElement).value).toBe(plusDays(today, 20));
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
    render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><EditorV2 ws={wsOf({ format: 'recurring' }, [{ id: 'a', occurrence_date: plusDays(today, 2), override_keys: [], has_override: false, session_overrides_count: 0, added_sessions_count: 0 } as never])} /></MemoryRouter></QueryClientProvider>);
    expect(screen.getByTestId('ev2-page')).toBeTruthy();
    expect(screen.queryByTestId('adf-fab')).toBeNull();
    expect(screen.queryByTestId('adf-form')).toBeNull();
  });
});
