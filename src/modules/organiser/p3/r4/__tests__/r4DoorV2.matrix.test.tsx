// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const fl = vi.hoisted(() => ({ organiserLookNight: false, organiserTicketing: true, organiserRaffleLive: true }));
vi.mock('@/lib/featureFlags', () => ({ flags: fl }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/lib/londonDate', async (orig) => ({ ...(await orig<typeof import('@/lib/londonDate')>()), londonTodayKey: () => '2026-12-01' }));

const door = vi.hoisted(() => ({ fn: vi.fn() }));
vi.mock('../../door/data', async (orig) => ({ ...(await orig<typeof import('../../door/data')>()), fetchDoorList: (...a: unknown[]) => door.fn(...a) }));

const choice = vi.hoisted(() => ({ v: {} as Record<string, unknown> }));
vi.mock('../EventChoice', () => ({ useEventChoice: () => choice.v }));
const wsq = vi.hoisted(() => ({ v: { data: undefined as unknown, isError: false, refetch: () => undefined } }));
vi.mock('@/modules/organiser/shared/runCommands', () => ({ useEventWorkspace: () => wsq.v }));
vi.mock('../../screens/EventPage', () => ({ WorkspaceGate: ({ children }: { children: (ws: unknown) => unknown }) => children({ series: { id: 's1', name: 'Friday Social' }, dates: [] }) }));
vi.mock('../r4Nights', () => ({ nightsOfChoice: () => [{ seriesId: 's1', date: '2026-12-10' }] }));
const rq = vi.hoisted(() => ({ v: { isPending: false, isError: false, data: undefined as unknown, refetch: vi.fn() } }));
vi.mock('../../events/raffle/RaffleParts', () => ({
  ComingSoonRaffle: () => <p data-testid="soon" />, SeriesSwitchCard: () => <div data-testid="switch-card" />,
  rowFor: (_r: unknown, n: unknown) => ({ ...(n as object), ...(rq.v as { row?: object }).row }),
  useRaffleNights: () => rq.v,
}));
vi.mock('../../events/raffle/RaffleSheet', () => ({ RaffleSheet: () => <div data-testid="raffle-sheet" /> }));
vi.mock('../r4RaffleModel', async (orig) => ({ ...(await orig<typeof import('../r4RaffleModel')>()), r4RaffleOf: (...a: unknown[]) => rf.of(...a) }));
const rf = vi.hoisted(() => ({ of: vi.fn() }));

vi.mock('../../screens/P3Going', () => ({ P3NightGoing: () => null }));
import { R4GuestList } from '../R4GuestList';
import { R4NightV2, type R4NightV2Props } from '../R4NightV2';
import { r4NightOf } from '../r4NightModel';
import { R4Raffle } from '../R4Raffle';
import { R4DoorInvite } from '../R4DoorInvite';
import { P3_PATHS } from '../../shell/paths';

const wrap = (el: React.ReactNode) => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter>{el}</MemoryRouter></QueryClientProvider>);
afterEach(() => { cleanup(); door.fn.mockReset(); fl.organiserLookNight = false; fl.organiserRaffleLive = true; });
const v2 = (id: string) => screen.getByTestId(id).closest('[data-v2]');

const rows = [
  { ticketId: 't1', firstName: 'Ana', quantity: 2, typeName: 'General', checkedInAt: '2026-12-10T21:30:00Z' },
  { ticketId: 't2', firstName: 'Bo', quantity: 1, typeName: null, checkedInAt: null },
  { ticketId: 't3', firstName: null, quantity: null, typeName: 'VIP', checkedInAt: null },
];
const list = (over: object = {}) => ({ result: 'ok', rows, truncated: false, inCount: 1, totalCount: 3, loadedAt: 0, ...over });

describe('R4GuestList flag OFF is the old DOM, ON is V2 with the same data', () => {
  it('OFF: no data-v2, old chips and rows', async () => {
    door.fn.mockResolvedValue(list());
    wrap(<R4GuestList seriesId="s1" />);
    await screen.findByTestId('r4-guests-list');
    expect(document.querySelector('[data-v2]')).toBeNull();
    expect(screen.queryByTestId('r4-guests-big')).toBeNull();
  });
  it('ON: big number is in of all (server totals, equal to the chips here), scanner button, rows with pills, chips filter', async () => {
    fl.organiserLookNight = true;
    door.fn.mockResolvedValue(list());
    wrap(<R4GuestList seriesId="s1" />);
    await screen.findByTestId('r4-guests-list');
    expect(v2('r4-guests')).toBeTruthy();
    expect(screen.getByTestId('r4-guests-big').textContent).toBe('1 of 3');
    expect(screen.getByTestId('r4-guests-scanner').getAttribute('href')).toBe(P3_PATHS.eventDoor('s1'));
    expect(screen.getAllByTestId('r4-guests-row')).toHaveLength(3);
    expect(screen.getByTestId('r4-guests-chip-in').textContent).toBe('In 1');
    fireEvent.click(screen.getByTestId('r4-guests-chip-not_yet'));
    expect(screen.getAllByTestId('r4-guests-row')).toHaveLength(2);
    fireEvent.click(screen.getByTestId('r4-guests-chip-in'));
    expect(screen.getAllByTestId('r4-guests-row')[0].textContent).toContain('Ana');
    expect(screen.getAllByTestId('r4-guests-row')[0].textContent).toMatch(/In \d\d:\d\d/);
  });
  it('ON: a truncated list shows the server totals, never the row count', async () => {
    fl.organiserLookNight = true;
    door.fn.mockResolvedValue(list({ rows: rows.map((r) => ({ ...r, checkedInAt: null })), truncated: true, inCount: 120, totalCount: 600 }));
    wrap(<R4GuestList seriesId="s1" />);
    expect((await screen.findByTestId('r4-guests-big')).textContent).toBe('120 of 600');
  });
  const twoIn = rows.map((r, i) => (i < 2 ? { ...r, checkedInAt: '2026-12-10T21:40:00Z' } : r));
  it.each([
    ['both totals null', { inCount: null, totalCount: null }],
    ['only inCount null', { inCount: null, totalCount: 600 }],
    ['only totalCount null', { inCount: 50, totalCount: null }],
  ])('ON %s: the number falls back to the chip counts, never half a server total', async (_n, over) => {
    fl.organiserLookNight = true;
    door.fn.mockResolvedValue(list({ rows: twoIn, ...over }));
    wrap(<R4GuestList seriesId="s1" />);
    expect((await screen.findByTestId('r4-guests-big')).textContent).toBe('2 of 3');
    expect(screen.getByTestId('r4-guests-chip-in').textContent).toBe('In 2');
    cleanup();
    wrap(<R4GuestList seriesId="s1" embedded />);
    expect((await screen.findByTestId('r4-guests-line')).textContent).toBe('2 of 3 checked in');
  });
  it('ON: both totals present and different from the chips: the server totals win', async () => {
    fl.organiserLookNight = true;
    door.fn.mockResolvedValue(list({ rows: twoIn, inCount: 50, totalCount: 600 }));
    wrap(<R4GuestList seriesId="s1" />);
    expect((await screen.findByTestId('r4-guests-big')).textContent).toBe('50 of 600');
    expect(screen.getByTestId('r4-guests-chip-in').textContent).toBe('In 2');
  });
  it('ON: empty face has the second line', async () => {
    fl.organiserLookNight = true;
    door.fn.mockResolvedValue(list({ rows: [] }));
    wrap(<R4GuestList seriesId="s1" />);
    expect((await screen.findByTestId('r4-guests-empty-share')).textContent).toBe('Share the night to sell tickets.');
  });
  it('ON embedded: one line, no 72px number, no scanner button', async () => {
    fl.organiserLookNight = true;
    door.fn.mockResolvedValue(list());
    wrap(<R4GuestList seriesId="s1" embedded />);
    expect((await screen.findByTestId('r4-guests-line')).textContent).toBe('1 of 3 checked in');
    expect(screen.queryByTestId('r4-guests-big')).toBeNull();
    expect(screen.queryByTestId('r4-guests-scanner')).toBeNull();
  });
  it.each([
    ['empty', { rows: [] }, 'r4-guests-empty', 'No tickets yet'],
    ['wrong night', { result: 'wrong_night', rows: [] }, 'r4-guests-no-night', 'There is no night on now, so there is no guest list.'],
    ['truncated', { truncated: true, totalCount: 600 }, 'r4-guests-truncated', 'Showing the first 3 of 600.'],
  ])('ON %s keeps its line', async (_n, over, id, words) => {
    fl.organiserLookNight = true;
    door.fn.mockResolvedValue(list(over));
    wrap(<R4GuestList seriesId="s1" />);
    expect((await screen.findByTestId(id)).textContent).toBe(words);
  });
  it('ON: not allowed hides everything; error keeps Try again', async () => {
    fl.organiserLookNight = true;
    door.fn.mockResolvedValue(list({ result: 'not_allowed', rows: [] }));
    const a = wrap(<R4GuestList seriesId="s1" />);
    await waitFor(() => expect(door.fn).toHaveBeenCalled());
    await waitFor(() => expect(a.container.textContent).toBe(''));
    cleanup();
    door.fn.mockRejectedValue(new Error('x'));
    wrap(<R4GuestList seriesId="s1" />);
    expect((await screen.findByTestId('r4-guests-error', {}, { timeout: 5000 })).textContent).toContain('Could not load the guest list.');
    expect(screen.getByText('Try again')).toBeTruthy();
  });
});

const night = (over: object = {}) => ({ kind: 'night', chip: 'open', steps: [{ word: 'Open', state: 'done' }, { word: 'Closed', state: 'now' }, { word: 'Winner', state: 'next' }], winner: null, locked: null, story: { title: 'Raffle open', body: 'We pick one winner.', more: ['Winner: not picked yet', 'You can close it.'] }, action: { action: 'close', label: 'Close the raffle', enabled: true, why: null }, ...over });
const setRaffle = (m: unknown) => { rq.v = { isPending: false, isError: false, data: { kind: 'ok', read: {} }, refetch: vi.fn() }; rf.of.mockReturnValue(m); choice.v = { today: '2026-12-01', rows: [{ id: 's1' }], page: null }; };

describe('R4Raffle flag OFF old DOM, ON V2', () => {
  it('OFF: no data-v2', () => { setRaffle(night()); wrap(<R4Raffle />); expect(document.querySelector('[data-v2]')).toBeNull(); expect(screen.getByTestId('r4-raffle-story').textContent).toBe('Raffle openWe pick one winner.Winner: not picked yetYou can close it.'); expect(screen.queryByText('Pick the winner')).toBeNull(); });
  it('ON: the story comes before the one big button, which opens the sheet; no count and no Pick the winner', () => {
    fl.organiserLookNight = true; setRaffle(night());
    wrap(<R4Raffle />);
    expect(v2('r4-raffle')).toBeTruthy();
    const s = screen.getByTestId('r4-raffle-story');
    expect(s.textContent).toBe('Raffle openWe pick one winner.Winner: not picked yetYou can close it.');
    expect(s.compareDocumentPosition(screen.getByTestId('r4-raffle-action')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByTestId('r4-raffle').textContent).not.toMatch(/entered/i);
    expect(screen.queryByText('Pick the winner')).toBeNull();
    expect(screen.getByTestId('r4-raffle-back').getAttribute('href')).toBe(P3_PATHS.event('s1'));
    fireEvent.click(screen.getByTestId('r4-raffle-action'));
    expect(screen.getByTestId('raffle-sheet')).toBeTruthy();
  });
  it('ON: a disabled action keeps its reason; winner and locked keep their words', () => {
    fl.organiserLookNight = true;
    setRaffle(night({ chip: 'drawn', winner: 'Maya', locked: { title: 'Raffle locked', body: 'b' }, action: { action: 'message', label: 'Message us', enabled: false, why: 'Only owners.' } }));
    wrap(<R4Raffle />);
    expect(screen.getByTestId('r4-raffle-winner').textContent).toContain('Maya');
    expect(screen.getByTestId('r4-raffle-locked').textContent).toContain('Raffle locked');
    expect((screen.getByTestId('r4-raffle-action') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText('Only owners.')).toBeTruthy();
  });
  it('ON: error, no-access and loading states keep their words', () => {
    fl.organiserLookNight = true; setRaffle(night());
    rq.v = { ...rq.v, isError: true } as never;
    wrap(<R4Raffle />);
    expect(screen.getByTestId('r4-raffle-error').textContent).toContain('We couldn\u2019t load the raffle. Nothing was changed.');
    cleanup();
    rq.v = { isPending: false, isError: false, data: { kind: 'refused' }, refetch: vi.fn() } as never;
    wrap(<R4Raffle />);
    expect(screen.getByTestId('r4-raffle-noaccess')).toBeTruthy();
    cleanup();
    rq.v = { isPending: true, isError: false, data: undefined, refetch: vi.fn() } as never;
    wrap(<R4Raffle />);
    expect(screen.getByTestId('r4-raffle-loading')).toBeTruthy();
  });
});

const ready = (over: object = {}) => ({ loading: false, error: false, retry: vi.fn(), rows: [{ id: 's1', name: 'Friday Social' }, { id: 's2', name: 'Sat' }], event: { id: 's1', name: 'Friday Social', next: { date: '2026-12-11' } }, eventId: 's1', choose: vi.fn(), ...over });
const setInvite = (c: Record<string, unknown>, ws: object = { data: { dates: [{ id: 'o1', occurrence_date: '2026-12-11', lifecycle_status: 'live' }] }, isError: false }) => { choice.v = c; wsq.v = { refetch: vi.fn(), ...ws } as never; };

describe('R4DoorInvite flag OFF old DOM, ON V2', () => {
  it('OFF: no data-v2', () => { setInvite(ready()); wrap(<R4DoorInvite />); expect(document.querySelector('[data-v2]')).toBeNull(); });
  it('ON: Copy mints on tap only, shows the link card, share, facts, preview row', async () => {
    fl.organiserLookNight = true; setInvite(ready());
    const mint = vi.fn().mockResolvedValue({ result: 'ok', token: 'tok123', expiresAt: '2026-12-12T12:00:00Z' });
    Object.assign(navigator, { clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } });
    wrap(<R4DoorInvite mint={mint} />);
    expect(v2('r4-door-invite')).toBeTruthy();
    expect(mint).not.toHaveBeenCalled();
    expect(screen.getByTestId('r4-door-invite-intro')).toBeTruthy();
    expect(screen.getByTestId('r4-door-invite-pick')).toBeTruthy();
    expect(screen.getByTestId('r4-door-invite-facts').textContent).toContain('They see names only, never money.');
    expect(screen.getByTestId('r4-door-invite-preview').getAttribute('href')).toBe(P3_PATHS.eventDoor('s1'));
    fireEvent.click(screen.getByTestId('r4-door-invite-copy'));
    expect(mint).toHaveBeenCalledWith('s1', 'o1');
    expect((await screen.findByTestId('r4-door-invite-url')).textContent).toContain('tok123');
    expect(screen.getByTestId('r4-door-invite-share')).toBeTruthy();
  });
  it('ON: Copy is disabled with its reason when there is no night; loading and error states', () => {
    fl.organiserLookNight = true;
    setInvite(ready({ event: { id: 's1', name: 'Friday Social', next: null } }));
    wrap(<R4DoorInvite />);
    expect((screen.getByTestId('r4-door-invite-copy') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByTestId('r4-door-invite-why').textContent).toBe('There is no night coming up to invite door staff to.');
    cleanup();
    setInvite(ready({ loading: true }));
    wrap(<R4DoorInvite />);
    expect(screen.getByTestId('r4-door-invite-loading')).toBeTruthy();
    cleanup();
    const c = ready({ error: true });
    setInvite(c);
    wrap(<R4DoorInvite />);
    fireEvent.click(screen.getByText('Try again'));
    expect(c.retry).toHaveBeenCalled();
    expect(screen.getByTestId('r4-door-invite-error').textContent).toContain('We couldn\u2019t load your nights. Nothing was changed.');
  });
  it('ON: a failed mint keeps its reason and the button stays usable', async () => {
    fl.organiserLookNight = true; setInvite(ready());
    wrap(<R4DoorInvite mint={vi.fn().mockResolvedValue({ result: 'not_allowed' })} />);
    fireEvent.click(screen.getByTestId('r4-door-invite-copy'));
    await waitFor(() => expect(screen.getByTestId('r4-door-invite-why').textContent).toBeTruthy());
    expect((screen.getByTestId('r4-door-invite-copy') as HTMLButtonElement).disabled).toBe(false);
  });
});

describe('Night page with the guest list inside: one big number, one orange button', () => {
  const page = (today: string, door2 = { sold: 41, cameIn: 12 }, ticketing = true) => {
    const m = r4NightOf({ row: { id: 's1', name: 'Friday Social', lifecycle: 'live', status: { key: 'live', past: false, label: 'Live' }, next: { date: '2026-12-10', status: 'scheduled' }, nextTime: '9pm', nextStart: '21:00', publicEventRef: 's1' } as never, name: 'Friday Social', place: 'Soho', repeatWords: null, door: door2, cancellable: true });
    return { id: 's1', m, door: door2, today, nightOn: true, nightDate: '2026-12-10', ticketing, moneyTile: null, moneyQuiet: null, doorError: false, moneyError: false, onMoneyRetry: () => {}, refundNights: [], raffleNight: null, onRaffleOpen: () => {}, shareWhy: null, said: null, onShare: () => {}, cancelOpen: false, onCancelOpen: () => {}, cancelSheet: null, toast: null } as R4NightV2Props;
  };
  it.each([['tonight', '2026-12-10'], ['upcoming', '2026-12-01']])('%s face', async (_n, today) => {
    fl.organiserLookNight = true;
    door.fn.mockResolvedValue(list());
    const { container } = wrap(<R4NightV2 {...page(today)} />);
    await screen.findByTestId('r4-guests-line');
    const all = Array.from(container.querySelectorAll<HTMLElement>('*'));
    expect(all.filter((e) => e.style.fontSize === '72px')).toHaveLength(1);
    expect(all.filter((e) => e.style.minHeight === '52px' && e.style.background === 'rgb(29, 10, 3)')).toHaveLength(1);
  });
  it.each([['tonight', '2026-12-10'], ['upcoming', '2026-12-01']])('%s: the checked-in fact shows exactly once (the guest list line)', async (_n, today) => {
    fl.organiserLookNight = true;
    door.fn.mockResolvedValue(list());
    wrap(<R4NightV2 {...page(today)} />);
    await screen.findByTestId('r4-guests-line');
    await waitFor(() => expect(screen.queryByTestId('r4-night-checked')).toBeNull());
    expect(screen.queryAllByText(/checked in/)).toHaveLength(1);
    expect(screen.getByTestId('r4-night-big').textContent).toBe('41');
  });
  it('empty night: the no-tickets fact shows exactly once (the guest list lines)', async () => {
    fl.organiserLookNight = true;
    door.fn.mockResolvedValue(list({ rows: [], inCount: 0, totalCount: 0 }));
    wrap(<R4NightV2 {...page('2026-12-01', { sold: 0, cameIn: 0 })} />);
    await screen.findByTestId('r4-guests-empty');
    await waitFor(() => expect(screen.queryByTestId('r4-night-empty')).toBeNull());
    expect(screen.queryAllByText(/^No tickets/)).toHaveLength(1);
    expect(screen.getByTestId('r4-guests-empty-share')).toBeTruthy();
    expect(screen.getByTestId('r4-night-big').textContent).toBe('0');
  });
  it('guest list errors: the night card keeps its own checked-in line', async () => {
    fl.organiserLookNight = true;
    door.fn.mockRejectedValue(new Error('x'));
    wrap(<R4NightV2 {...page('2026-12-10')} />);
    await screen.findByTestId('r4-guests-error', {}, { timeout: 5000 });
    expect(screen.getByTestId('r4-night-checked').textContent).toBe('12 checked in');
  });
  it('no guest list on the page (ticketing off): the night card keeps its own checked-in line', () => {
    fl.organiserLookNight = true;
    wrap(<R4NightV2 {...page('2026-12-10', { sold: 41, cameIn: 12 }, false)} />);
    expect(screen.queryByTestId('r4-night-guests')).toBeNull();
    expect(screen.getByTestId('r4-night-checked').textContent).toBe('12 checked in');
    expect(door.fn).not.toHaveBeenCalled();
  });
});
