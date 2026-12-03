// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../../screens/P3Going', () => ({ P3NightGoing: () => <div data-testid="going-stub" /> }));
const gl = vi.hoisted(() => ({ v: null as null | 'checked' | 'empty' }));
vi.mock('../R4GuestList', () => ({ R4GuestList: () => <div data-testid="r4-guests" />, useGuestListLine: () => gl.v }));
vi.mock('../R4NightRefund', () => ({ R4NightRefund: () => <div data-testid="refund-stub" /> }));
vi.mock('../../events/raffle/RaffleParts', () => ({ RaffleRow: () => <div data-testid="raffle-row" /> }));
vi.mock('../R4CancelSheetV2', () => ({ R4CancelSheetV2: () => <div data-testid="cancel-v2" /> }));
import { R4NightV2, type R4NightV2Props } from '../R4NightV2';
import { flags } from '@/lib/featureFlags';
import { P3_PATHS } from '../../shell/paths';
import { r4NightOf } from '../r4NightModel';

const base = (over: Partial<R4NightV2Props> = {}): R4NightV2Props => {
  const door = over.door === undefined ? { sold: 41, cameIn: 12 } : over.door;
  const m = r4NightOf({
    row: { id: 's1', name: 'Friday Social', lifecycle: 'live', status: { key: 'live', past: false, label: 'Live' }, next: { date: '2026-12-10', status: 'scheduled' }, nextTime: '9pm', nextStart: '21:00', publicEventRef: 's1' } as never,
    name: 'Friday Social', place: 'Soho', repeatWords: null, door, cancellable: true,
  });
  return {
    id: 's1', m, door, today: '2026-12-01', nightOn: true, nightDate: '2026-12-10', ticketing: true,
    moneyTile: null, moneyQuiet: null, doorError: false, moneyError: false, onMoneyRetry: () => {},
    refundNights: [], raffleNight: null, onRaffleOpen: () => {}, shareWhy: null, said: null, onShare: () => {},
    cancelOpen: false, onCancelOpen: () => {}, cancelSheet: null, toast: null, ...over,
  };
};
const view = (p: R4NightV2Props) => render(<MemoryRouter><R4NightV2 {...p} /></MemoryRouter>);
afterEach(() => { cleanup(); gl.v = null; });
const txt = (id: string) => screen.getByTestId(id).textContent;

describe('R4NightV2 faces', () => {
  it('switch defaults OFF', () => { expect(flags.organiserLookNight).toBe(false); });
  it('upcoming: full weekday date heading, big number = tickets sold, checked in sub, one big Share', () => {
    view(base());
    expect(txt('r4-night-title')).toBe('Thursday 10 December');
    expect(txt('r4-night-big')).toBe('41');
    expect(screen.getByText('tickets sold')).toBeTruthy();
    expect(txt('r4-night-checked')).toBe('12 checked in');
    expect(txt('r4-night-primary')).toBe('Share this night');
    for (const id of ['r4-night-edit', 'r4-night-guests-row', 'r4-night-cancel', 'r4-night-tickets', 'r4-night-details', 'r4-night-dates', 'r4-night-more']) expect(screen.getByTestId(id)).toBeTruthy();
  });
  it('big number equals the old tickets tile (m.tiles sold)', () => {
    const p = base();
    view(p);
    expect(txt('r4-night-big')).toBe(p.m.tiles.find((t) => t.key === 'sold')!.value);
  });
  it('zero sold: number 0 and the no-tickets line', () => {
    view(base({ door: { sold: 0, cameIn: 0 } }));
    expect(txt('r4-night-big')).toBe('0');
    expect(txt('r4-night-empty')).toBe('No tickets sold yet');
    expect(screen.queryByTestId('r4-night-checked')).toBeNull();
  });
  it('guest list showing its own checked-in line: the night card drops its checked-in line, number stays', () => {
    gl.v = 'checked';
    view(base());
    expect(txt('r4-night-big')).toBe('41');
    expect(screen.queryByTestId('r4-night-checked')).toBeNull();
    expect(screen.queryAllByText(/checked in/)).toHaveLength(0);
  });
  it('guest list showing its own empty line: the night card drops No tickets sold yet, number 0 stays', () => {
    gl.v = 'empty';
    view(base({ door: { sold: 0, cameIn: 0 } }));
    expect(txt('r4-night-big')).toBe('0');
    expect(screen.queryByTestId('r4-night-empty')).toBeNull();
  });
  it('guest list not showing a line (loading, error, hidden): both night lines stay', () => {
    view(base());
    expect(txt('r4-night-checked')).toBe('12 checked in');
    cleanup();
    view(base({ door: { sold: 0, cameIn: 0 } }));
    expect(txt('r4-night-empty')).toBe('No tickets sold yet');
  });
  it('door read pending (no error yet): no number and no could-not-read line, so nothing flashes', () => {
    view(base({ door: null, doorError: false }));
    expect(screen.queryByTestId('r4-night-big')).toBeNull();
    expect(screen.queryByTestId('r4-night-nocount')).toBeNull();
  });
  it('door read failed: no number, line says what to do, Share still there', () => {
    view(base({ door: null, doorError: true }));
    expect(screen.queryByTestId('r4-night-big')).toBeNull();
    expect(screen.getByTestId('r4-night-nocount')).toBeTruthy();
    expect(txt('r4-night-primary')).toBe('Share this night');
  });
  it('tonight with door ok: big button is Open door scanner linking to the door route; Share is a row', () => {
    view(base({ today: '2026-12-10' }));
    expect(txt('r4-night-primary')).toBe('Open door scanner');
    expect(screen.getByTestId('r4-night-primary').getAttribute('href')).toBe(P3_PATHS.eventDoor('s1'));
    expect(screen.getByTestId('r4-night-share-row')).toBeTruthy();
  });
  it('tonight with door read failed: no scanner button, Share stays the big button', () => {
    view(base({ today: '2026-12-10', door: null }));
    expect(txt('r4-night-primary')).toBe('Share this night');
  });
  it('share disabled: button disabled with the reason line', () => {
    view(base({ shareWhy: 'Only a live event can be shared.' }));
    expect((screen.getByTestId('r4-night-primary') as HTMLButtonElement).disabled).toBe(true);
    expect(txt('r4-night-share-why')).toBe('Only a live event can be shared.');
  });
  it('share tap calls the handler; said line shows', () => {
    const onShare = vi.fn();
    view(base({ onShare, said: 'Link copied. Paste it wherever your group chats.' }));
    fireEvent.click(screen.getByTestId('r4-night-primary'));
    expect(onShare).toHaveBeenCalled();
    expect(screen.getByRole('status').textContent).toMatch(/Link copied/);
  });
  it('cancel enabled opens the sheet; disabled shows the model reason', () => {
    const onCancelOpen = vi.fn();
    view(base({ onCancelOpen }));
    fireEvent.click(screen.getByTestId('r4-night-cancel'));
    expect(onCancelOpen).toHaveBeenCalled();
    cleanup();
    const p = base();
    p.m.cancel = { on: false, why: 'There is no date coming up to cancel.' };
    view(p);
    expect((screen.getByTestId('r4-night-cancel') as HTMLButtonElement).disabled).toBe(true);
    expect(txt('r4-night-cancel-why')).toBe('There is no date coming up to cancel.');
  });
  it('cancel sheet node renders when open', () => {
    view(base({ cancelOpen: true, cancelSheet: <div data-testid="sheet-slot" /> }));
    expect(screen.getByTestId('sheet-slot')).toBeTruthy();
  });
  it.each([
    ['cancelled night', { nightOn: false, nightDate: null }],
    ['draft', { nightOn: false, nightDate: '2026-12-10' }],
  ])('%s: no big number, no scanner, no share-as-big-button; says why; Share stays as a row', (_n, over) => {
    const p = base({ ...over, door: null });
    p.m.cancel = { on: false, why: 'There is no date coming up to cancel.' };
    view(p);
    expect(screen.queryByTestId('r4-night-big')).toBeNull();
    expect(screen.queryByTestId('r4-night-guests-row')).toBeNull();
    expect(screen.getByTestId('r4-night-nonight')).toBeTruthy();
    expect(screen.getByTestId('r4-night-edit')).toBeTruthy();
    expect(screen.queryByTestId('r4-night-primary')).toBeNull();
    expect(screen.getByTestId('r4-night-share-row')).toBeTruthy();
  });
  it('no-night face: Share row is disabled with the reason line, and enabled when there is none', () => {
    const p = base({ nightOn: false, nightDate: null, door: null, shareWhy: 'Only a live event can be shared.' });
    view(p);
    expect((screen.getByTestId('r4-night-share-row') as HTMLButtonElement).disabled).toBe(true);
    expect(txt('r4-night-share-why')).toBe('Only a live event can be shared.');
    cleanup();
    const onShare = vi.fn();
    view(base({ nightOn: false, nightDate: null, door: null, onShare }));
    fireEvent.click(screen.getByTestId('r4-night-share-row'));
    expect(onShare).toHaveBeenCalled();
  });
  it('past night (event finished): cancel disabled with reason, heading falls back to event name', () => {
    const p = base({ nightOn: false, nightDate: null, door: null });
    p.m.cancel = { on: false, why: 'This event has finished. There is no night to cancel.' };
    view(p);
    expect(txt('r4-night-title')).toBe('Friday Social');
    expect(txt('r4-night-cancel-why')).toMatch(/finished/);
  });
  it('repeating night keeps the repeat line; pill and money quiet line stay', () => {
    const p = base({ moneyTile: { label: 'Money in', value: '£120' } as never, moneyQuiet: 'After fees' });
    p.m.repeat = 'Every Thursday, 4 dates coming up';
    view(p);
    expect(txt('r4-night-repeat')).toBe('Every Thursday, 4 dates coming up');
    expect(screen.getByTestId('r4-night-pill')).toBeTruthy();
    expect(txt('r4-night-money')).toMatch(/120/);
    expect(txt('r4-night-money-quiet')).toBe('After fees');
  });
  it('money error: alert with retry', () => {
    const onMoneyRetry = vi.fn();
    view(base({ moneyError: true, onMoneyRetry }));
    fireEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(onMoneyRetry).toHaveBeenCalled();
  });
  it('refund blocks, going block, raffle and guest list render inside the look', () => {
    view(base({ refundNights: [{ occurrenceId: 'o1', date: '2026-11-20' }] as never, raffleNight: { seriesId: 's1' } as never }));
    expect(screen.getByTestId('refund-stub')).toBeTruthy();
    expect(screen.getByTestId('going-stub')).toBeTruthy();
    expect(screen.getByTestId('raffle-row')).toBeTruthy();
    expect(screen.getByTestId('r4-guests')).toBeTruthy();
  });
  it('tap targets are explicit px >= 44', () => {
    view(base());
    for (const id of ['r4-night-primary', 'r4-night-edit', 'r4-night-cancel', 'r4-night-guests-row', 'r4-night-tickets']) {
      expect(parseInt((screen.getByTestId(id) as HTMLElement).style.minHeight, 10)).toBeGreaterThanOrEqual(44);
    }
    cleanup();
    view(base({ today: '2026-12-10' }));
    expect(parseInt((screen.getByTestId('r4-night-share-row') as HTMLElement).style.minHeight, 10)).toBeGreaterThanOrEqual(44);
  });
});
