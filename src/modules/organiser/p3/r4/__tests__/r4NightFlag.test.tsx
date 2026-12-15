// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const fl = vi.hoisted(() => ({ organiserLookNight: false, organiserTicketing: true, organiserCancelRefund: false }));
vi.mock('@/lib/featureFlags', () => ({ flags: fl }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/lib/londonDate', async (importOriginal) => ({ ...(await importOriginal<typeof import('@/lib/londonDate')>()), londonTodayKey: () => '2026-12-01' }));
vi.mock('@/modules/event-page/useEventPageQuery', () => ({ useEventPageQuery: () => ({ data: null, isError: false }) }));
const door = vi.hoisted(() => ({ fn: vi.fn() }));
vi.mock('../../dash/pastNights', () => ({ fetchDoorNight: (...a: unknown[]) => door.fn(...a) }));
vi.mock('../r4MoneyApi', () => ({ fetchNightMoney: vi.fn().mockResolvedValue(null), nightMoneyQueryKey: () => ['m'] }));
const ROW = { id: 's1', name: 'Friday Social', lifecycle: 'live', status: { key: 'live', past: false, label: 'Live' }, next: { date: '2026-12-10', status: 'scheduled' }, nextTime: '9pm', nextStart: '21:00', publicEventRef: 's1' };
const choice = vi.hoisted(() => ({ rows: [] as unknown[] }));
vi.mock('../EventChoice', () => ({ useEventChoice: () => ({ today: '2026-12-01', rows: choice.rows, page: null }) }));
vi.mock('../../screens/EventPage', () => ({ WorkspaceGate: ({ children }: { children: (ws: unknown, place: string | null) => unknown }) => children({ series: { id: 's1', name: 'Friday Social', version: 1 }, dates: [{ id: 'd1', occurrence_date: '2026-12-10' }] }, 'Soho') }));
vi.mock('../../data/eventPage', () => ({ eventPageOf: () => ({ status: { key: 'live' } }), cancelPlan: () => ({ dateId: 'd1', day: 'Thursday 10 December' }) }));
vi.mock('../../data/dates', () => ({ repeatShapeOf: () => ({ from: 'once' }) }));
vi.mock('../../model/repeat', () => ({ repeatWords: () => null }));
vi.mock('../../../shared/runCommands', () => ({ useSendOnce: () => vi.fn() }));
vi.mock('../../screens/Toast', () => ({ useToast: () => ({ show: vi.fn(), node: null }) }));
vi.mock('../../screens/P3Going', () => ({ P3NightGoing: () => null }));
vi.mock('../R4GuestList', () => ({ R4GuestList: () => null, useGuestListLine: () => null }));
vi.mock('../R4NightRefund', () => ({ R4NightRefund: () => null }));
vi.mock('../../events/raffle/RaffleParts', () => ({ RaffleRow: () => null }));
vi.mock('../r4Nights', () => ({ nightsOfChoice: () => [] }));
vi.mock('../../onboarding/keptDraft', () => ({ KEPT_BACK_STATE: {}, cameBackForKept: () => false, dropKept: vi.fn(), keptDraft: () => null }));
import { R4Night } from '../R4Night';

afterEach(() => { cleanup(); door.fn.mockReset(); });
const mount = () => render(
  <QueryClientProvider client={new QueryClient()}><MemoryRouter><R4Night /></MemoryRouter></QueryClientProvider>,
);

describe('R4Night picks its face by the flag', () => {
  it('flag OFF: the old screen (no data-v2), old share button', async () => {
    fl.organiserLookNight = false; choice.rows = [ROW];
    door.fn.mockResolvedValue({ result: 'ok', totalCount: 5, inCount: 1 });
    mount();
    expect(screen.getByTestId('r4-night').getAttribute('data-v2')).toBeNull();
    expect(screen.getByTestId('r4-night-share')).toBeTruthy();
    expect(screen.queryByTestId('r4-night-primary')).toBeNull();
  });
  it('flag ON: V2, with the night date, sold and checked-in passed through from the door read', async () => {
    fl.organiserLookNight = true; choice.rows = [ROW];
    door.fn.mockResolvedValue({ result: 'ok', totalCount: 5, inCount: 1 });
    mount();
    expect(screen.getByTestId('r4-night').getAttribute('data-v2')).toBe('1');
    expect(screen.getByTestId('r4-night-title').textContent).toBe('Thursday 10 December');
    expect((await screen.findByTestId('r4-night-big')).textContent).toBe('5');
    expect(screen.getByTestId('r4-night-checked').textContent).toBe('1 checked in');
    expect(screen.queryByTestId('r4-night-nocount')).toBeNull();
  });
  it('flag ON, door read errors: the could-not-read line shows', async () => {
    fl.organiserLookNight = true; choice.rows = [ROW];
    door.fn.mockRejectedValue(new Error('x'));
    mount();
    expect(await screen.findByTestId('r4-night-nocount')).toBeTruthy();
  });
  it('flag ON, no-night face (next night cancelled): Share row is there', () => {
    fl.organiserLookNight = true; choice.rows = [{ ...ROW, next: { date: '2026-12-10', status: 'cancelled' } }];
    mount();
    expect(screen.getByTestId('r4-night').getAttribute('data-face')).toBe('no-night');
    expect(screen.getByTestId('r4-night-share-row')).toBeTruthy();
  });
});
