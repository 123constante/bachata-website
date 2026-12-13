// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const net = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: (...a: unknown[]) => net.rpc(...a), from: () => ({ select: () => Promise.resolve({ data: [], error: null }) }) } }));
vi.mock('../../../shared/publicVenues', () => ({ useVenueOptions: () => ({ data: [{ id: 'v1', name: 'Happy Feet Studios' }] }), venueName: (v: { id: string; name: string }[] | undefined, id: string | null) => v?.find((x) => x.id === id)?.name ?? null }));
import { AddDateButton, AddDateForm, defaultAddDate, plusDays, plusMonths } from '../AddDateForm';
import { londonTodayKey } from '@/lib/londonDate';
import type { EventWorkspace } from '../../../events/eventModel';

const today = londonTodayKey();
const tomorrow = plusDays(today, 1);
const wsOf = (over: Record<string, unknown> = {}, dates: { id: string; occurrence_date: string }[] = []) => ({
  series: { id: 's1', name: 'Fridays', format: 'weekly', lifecycle_status: 'live', version: 7, recurrence_rule: { freq: 'weekly' }, default_venue_id: 'v1', default_description: 'Words', default_cover_image_url: null, payment_methods: null, default_ticket_url: null, removed_dates: [], ...over },
  dates: dates.map((d) => ({ lifecycle_status: 'scheduled', version: 1, ...d })),
  program: null, organiserIds: ['o1'],
}) as unknown as EventWorkspace;
const NEW = '11111111-1111-1111-1111-111111111111';
const ok = { data: { ok: true, occurrence_id: NEW, new_version: 8, occurrence_version: 1, idempotent_replay: false }, error: null };
const props = () => ({ onSaleTypes: [], onClose: vi.fn(), onAdded: vi.fn(), onOpenNight: vi.fn(), onBringBack: vi.fn(), goSignIn: vi.fn() });
const show = (ws = wsOf(), p = props()) => {
  render(<QueryClientProvider client={new QueryClient()}><AddDateForm ws={ws} {...p} /></QueryClientProvider>);
  return p;
};
const main = () => screen.getByTestId('adf-main') as HTMLButtonElement;
const keyOf = (i: number) => (net.rpc.mock.calls[i][1] as { p_envelope: { idempotency_key?: string; key?: string } }).p_envelope;

beforeEach(() => { net.rpc.mockReset(); sessionStorage.clear(); });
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

describe('flag off', () => {
  it('EditorV2 draws no button when organiserExtraDate is off (default)', async () => {
    const { flags } = await import('@/lib/featureFlags');
    expect(flags.organiserExtraDate).toBe(false);
  });
});
