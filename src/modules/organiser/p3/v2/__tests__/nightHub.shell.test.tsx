// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const h = vi.hoisted(() => ({ shell: true, guests: vi.fn(), raffle: vi.fn() }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<{ flags: Record<string, unknown> }>();
  const on = { organiserMatchEventPage: true, organiserGuestListLive: true };
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchEventPage' ? h.shell : k in on ? true : t[k as string]) }) };
});
vi.mock('@/modules/going', async (orig) => ({
  ...(await orig<object>()),
  useMyEventGoing: () => ({ view: { state: 'ready' }, nights: [{ occurrence_id: 'o1', occurrence_date: '2026-11-26', starts_at_local: null, is_cancelled: false, going_count: 5, people: [{ first_name: 'Ana' }, { first_name: 'bo' }, { first_name: 'Cy' }] }], retry: () => undefined, fetching: false, refreshFailed: false }),
  GoingPeopleSheet: () => <div data-testid="people-list" />,
}));
vi.mock('../../screens/P3Going', async (orig) => ({ ...(await orig<object>()), p3GoingOn: () => true }));
vi.mock('../../events/raffle/raffleApi', () => ({ raffleNightsQueryKey: (id: string) => ['rn', id], fetchRaffleNights: () => h.raffle() }));
vi.mock('../../events/raffle/RaffleSheet', () => ({ RaffleSheet: () => <div data-testid="raffle-sheet-stub" /> }));
vi.mock('../../guestlist/guestListApi', () => ({ readNight: (...a: unknown[]) => h.guests(...a), setNight: vi.fn() }));
vi.mock('../../guestlist/GuestListSheet', () => ({ GL_KEY: 'organiser-guest-list' }));
import { NightHub } from '../NightHub';

const night = { seriesId: 's1', date: '2026-11-26', dayLabel: 'Thursday 26 November' } as never;
const raffle = (raffleOn: boolean, entries = 12) => ({ kind: 'ok', read: { seriesId: 's1', canEdit: true, viewOnlyReason: null, nights: [{ occurrenceId: 'o1', date: '2026-11-26', startLocal: null, chip: 'open', raffleOn, entries, locked: false, winner: null, canSet: true, refuseReason: null }] } });
const at = (props: Record<string, unknown> = {}) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <NightHub seriesId="s1" seriesName="Thursdays" occurrenceId="o1" raffleNight={night} oneOff={false} shareLink="https://x.test/e" toast={() => undefined} {...props} />
  </QueryClientProvider>,
);

beforeEach(() => {
  h.shell = true;
  h.guests.mockReset().mockResolvedValue({ ok: true, role: 'owner', canEdit: true, canCheckIn: true, readOnly: null, night: { occurrenceId: 'o1', enabled: true, capacityMax: 40, cutoffTime: null, closed: false, full: false, past: false, cancelled: false }, counts: { names: 7, inCount: 0, placesLeft: null }, total: 7, entries: [] });
  h.raffle.mockReset().mockResolvedValue(raffle(true));
});
afterEach(cleanup);

describe('hub, flag on', () => {
  it('3 tiles when sold shows; going row opens the list', async () => {
    const onOpenSold = vi.fn();
    at({ ticketsSold: 4, onOpenSold });
    expect(screen.getByTestId('hub-tiles').getAttribute('data-cols')).toBe('3');
    expect(screen.getByTestId('hub-sold').textContent).toBe('4Sold');
    await waitFor(() => expect(screen.getByTestId('hub-guest').textContent).toBe('7Guests'));
    await waitFor(() => expect(screen.getByTestId('hub-raffle').textContent).toBe('12In the raffle'));
    fireEvent.click(screen.getByTestId('hub-sold'));
    expect(onOpenSold).toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('hub-going'));
    expect(screen.getByTestId('people-list')).toBeTruthy();
    expect(screen.queryByTestId('hub-money')).toBeNull();
    expect(screen.queryByTestId('hub-share')).toBeNull();
  });
  it('2 tiles when nothing sold; online forces the Sold tile, disabled without a handler', async () => {
    at();
    expect(screen.getByTestId('hub-tiles').getAttribute('data-cols')).toBe('2');
    expect(screen.queryByTestId('hub-sold')).toBeNull();
    cleanup();
    at({ online: true });
    expect((screen.getByTestId('hub-sold') as HTMLButtonElement).disabled).toBe(true);
  });
  it('guest tile opens the guest sheet, raffle tile opens the raffle sheet', async () => {
    at();
    await waitFor(() => expect(screen.getByTestId('hub-guest').textContent).toBe('7Guests'));
    fireEvent.click(screen.getByTestId('hub-guest'));
    expect(await screen.findByTestId('guest-count')).toBeTruthy();
    fireEvent.click(screen.getByTestId('hub-raffle'));
    expect(screen.getByTestId('raffle-sheet-stub')).toBeTruthy();
  });
  it('raffle off says Off over Raffle; loading and error show a dash', async () => {
    h.raffle.mockResolvedValue(raffle(false));
    at();
    await waitFor(() => expect(screen.getByTestId('hub-raffle').textContent).toBe('OffRaffle'));
    cleanup();
    h.raffle.mockRejectedValue(new Error('x'));
    at();
    expect(screen.getByTestId('hub-raffle').textContent).toBe('—In the raffle');
    await waitFor(() => expect(h.raffle).toHaveBeenCalled());
    expect(screen.getByTestId('hub-raffle').textContent).toBe('—In the raffle');
  });
});

describe('hub, flag off', () => {
  it('keeps today\'s DOM: money tile, group, share button', () => {
    h.shell = false;
    at();
    expect(screen.getByTestId('hub-money')).toBeTruthy();
    expect(screen.getByTestId('hub-group')).toBeTruthy();
    expect(screen.getByTestId('hub-share')).toBeTruthy();
    expect(screen.queryByTestId('hub-tiles')).toBeNull();
  });
});
