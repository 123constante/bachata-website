// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../../screens/P3Going', () => ({ P3NightGoing: () => <div /> }));
vi.mock('../R4GuestList', () => ({ R4GuestList: () => <div />, useGuestListLine: () => null }));
vi.mock('../R4NightRefund', () => ({ R4NightRefund: () => <div /> }));
vi.mock('../../events/raffle/RaffleParts', () => ({ RaffleRow: () => <div /> }));
const q = vi.hoisted(() => ({ data: null as unknown, isError: false }));
vi.mock('@/modules/event-page/useEventPageQuery', () => ({ useEventPageQuery: () => q }));
import { R4NightV2, type R4NightV2Props } from '../R4NightV2';
import { R4FestivalTop } from '../R4FestivalTop';
import { r4NightOf } from '../r4NightModel';

const ws = (lc: string, slug: string | null = 'fest') => ({ series: { id: 'f1', name: 'Big Fest', lifecycle_status: lc, slug, format: 'festival' }, dates: [] }) as never;
const props = (top: boolean, over: Partial<R4NightV2Props> = {}): R4NightV2Props => {
  const m = r4NightOf({ row: { id: 'f1', name: 'Big Fest', lifecycle: 'live', status: { key: 'live', past: false, label: 'Live' }, next: { date: '2026-02-06', status: 'scheduled' }, nextTime: '9pm', nextStart: '21:00', publicEventRef: 'f1' } as never, name: 'Big Fest', place: null, repeatWords: null, door: null, cancellable: true });
  return { id: 'f1', m, door: null, today: '2026-01-01', nightOn: true, nightDate: '2026-02-06', ticketing: true, moneyTile: null, moneyQuiet: null, doorError: false, moneyError: false, onMoneyRetry: () => {}, refundNights: [], raffleNight: null, onRaffleOpen: () => {}, shareWhy: null, said: null, onShare: () => {}, cancelOpen: false, onCancelOpen: () => {}, cancelSheet: null, toast: null, headliners: true,
    festivalTop: top ? <R4FestivalTop ws={ws('live')} firstDay="2026-02-06" ticketing headliners sheetLink={null} cancelledNight={false} /> : undefined, ...over };
};
const view = (p: R4NightV2Props) => render(<MemoryRouter><R4NightV2 {...p} /></MemoryRouter>);
afterEach(() => { cleanup(); q.data = null; q.isError = false; });

describe('festival top', () => {
  it('without festivalTop the page is today (rows, back link, share)', () => {
    view(props(false));
    for (const id of ['r4-night-back', 'r4-night-tickets', 'r4-night-details', 'r4-night-headliners', 'r4-night-card']) expect(screen.getByTestId(id)).toBeTruthy();
    expect(screen.queryByTestId('fest-days')).toBeNull();
  });
  it('festival: loading shows one unlabelled first-day square; removed rows gone, kept rows stay', () => {
    view(props(true));
    expect(screen.getAllByTestId('fest-day')).toHaveLength(1);
    expect(screen.queryByText('First day')).toBeNull();
    for (const id of ['r4-night-back', 'r4-night-tickets', 'r4-night-details', 'r4-night-headliners', 'r4-night-share-row']) expect(screen.queryByTestId(id)).toBeNull();
    for (const id of ['r4-night-edit', 'r4-night-dates', 'r4-night-more', 'r4-night-cancel']) expect(screen.getByTestId(id)).toBeTruthy();
    expect(screen.getByTestId('evs-l1').textContent).toBe('Festival');
    expect(screen.getByTestId('fest-tickets')).toBeTruthy();
    expect(screen.getByTestId('fest-headliners')).toBeTruthy();
  });
  it('end read gives three labelled squares and the sheet', () => {
    q.data = { occurrenceEffective: { endsAt: '2026-02-09T02:00:00+00' } };
    view(props(true));
    expect(screen.getAllByTestId('fest-day')).toHaveLength(3);
    expect(screen.getByText('First day')).toBeTruthy();
    expect(screen.getByText('Last day')).toBeTruthy();
    fireEvent.click(screen.getAllByTestId('fest-day')[0]);
    expect(screen.getByTestId('fest-range').textContent).toBe('Friday 6 to Sunday 8 February');
    expect(screen.getByTestId('fest-ask').getAttribute('href')).toContain('Big%20Fest');
  });
  it('festival days sheet header has a "Close" word, not the round X, and it closes', () => {
    view(props(true));
    fireEvent.click(screen.getAllByTestId('fest-day')[0]);
    const close = screen.getByTestId('v2-sheet-close');
    expect(close.textContent).toBe('Close');
    expect(close.className).toBe('ev2-sheet-close-word');
    fireEvent.click(close);
    expect(screen.queryByTestId('fest-range')).toBeNull();
  });
  it('card hidden when nothing to show, shown with a sold count', () => {
    view(props(true));
    expect(screen.queryByTestId('r4-night-card')).toBeNull();
    cleanup();
    const door = { sold: 5, cameIn: 1 };
    const m = r4NightOf({ row: { id: 'f1', name: 'Big Fest', lifecycle: 'live', status: { key: 'live', past: false, label: 'Live' }, next: { date: '2026-02-06', status: 'scheduled' }, nextTime: '9pm', nextStart: '21:00', publicEventRef: 'f1' } as never, name: 'Big Fest', place: null, repeatWords: null, door, cancellable: true });
    view(props(true, { door, m }));
    expect(screen.getByTestId('r4-night-card')).toBeTruthy();
    expect(screen.getByTestId('r4-night-big').textContent).toBe('5');
    expect(screen.queryByTestId('r4-night-title')).toBeNull();
  });
  it('read error: single square', () => {
    q.isError = true;
    view(props(true));
    expect(screen.getAllByTestId('fest-day')).toHaveLength(1);
  });
});
