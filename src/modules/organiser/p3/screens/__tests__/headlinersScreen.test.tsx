// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { FestivalArtistRow } from '../../../events/festivalHeadliners';

const io = vi.hoisted(() => ({ load: vi.fn(), save: vi.fn(), ws: null as unknown }));
vi.mock('../../../events/festivalHeadliners', async (orig) => ({
  ...(await orig<typeof import('../../../events/festivalHeadliners')>()),
  loadFestivalArtists: (...a: unknown[]) => io.load(...a),
  saveFestivalArtists: (...a: unknown[]) => io.save(...a),
}));
vi.mock('../EventPage', () => ({ WorkspaceGate: ({ children }: { children: (ws: unknown) => unknown }) => children(io.ws) }));
vi.mock('../EditTray', () => ({ GuardedBack: () => <a href="#back">Back</a> }));
const picker = vi.hoisted(() => ({ next: 'p9', name: 'New Person' }));
vi.mock('../../v2/PeoplePickerScreen', () => ({
  Avatar: ({ name }: { name: string }) => <span>{name[0]}</span>,
  PeoplePickerScreen: ({ role, onIds, onPick }: { role: string; onIds: ReadonlySet<string>; onPick: (r: unknown) => void }) => (
    <div data-testid="picker" data-role={role} data-on={[...onIds].join(',')}>
      <button type="button" onClick={() => onPick({ id: picker.next, name: picker.name, sublabel: '', avatarUrl: null })}>pick</button>
    </div>
  ),
}));

import { HeadlinersScreen, headlinerSaveError } from '../HeadlinersScreen';
import { R4NightV2 } from '../../r4/R4NightV2';
import { r4NightOf } from '../../r4/r4NightModel';
import { P3_PATHS } from '../../shell/paths';

vi.mock('../P3Going', () => ({ P3NightGoing: () => null }));
vi.mock('../../r4/R4GuestList', () => ({ R4GuestList: () => null, useGuestListLine: () => null }));
vi.mock('../../r4/R4NightRefund', () => ({ R4NightRefund: () => null }));
vi.mock('../../events/raffle/RaffleParts', () => ({ RaffleRow: () => null }));

// Prod shapes (series_festival_artists_get_v1): teacher/dj/performer rows, most is_headliner=false, names nullable.
const r = (id: string, role: FestivalArtistRow['role'], h = false, name: string | null = `N-${id}`): FestivalArtistRow =>
  ({ person_id: id, role, name, is_headliner: h });
const wsOf = (over: Record<string, unknown> = {}) => ({ series: { id: 's1', name: 'Fest', format: 'festival', lifecycle_status: 'published', ...over }, dates: [] });

const mount = () => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter><HeadlinersScreen /></MemoryRouter>
  </QueryClientProvider>,
);
const names = () => screen.queryAllByTestId('p3-headliner-row').map((e) => e.getAttribute('data-person'));
const saveBtn = () => screen.getByTestId('p3-headliners-save') as HTMLButtonElement;

beforeEach(() => { io.ws = wsOf(); io.load.mockReset(); io.save.mockReset(); picker.next = 'p9'; });
afterEach(cleanup);

describe('HeadlinersScreen', () => {
  it('loads and renders headliners in stored order, non-headliners hidden; untouched Save is disabled and sends nothing', async () => {
    io.load.mockResolvedValue([r('b', 'dj', true), r('a', 'teacher', true), r('c', 'performer')]);
    mount();
    await screen.findByTestId('p3-headliners-list');
    expect(names()).toEqual(['b', 'a']);
    expect(saveBtn().disabled).toBe(true);
    fireEvent.click(saveBtn());
    expect(io.save).not.toHaveBeenCalled();
  });

  it('loading, then load error with retry; never saves before the load', async () => {
    io.load.mockRejectedValueOnce(new Error('net'));
    mount();
    expect(screen.getByTestId('p3-headliners-loading')).toBeTruthy();
    await screen.findByTestId('p3-headliners-load-error');
    expect(screen.queryByTestId('p3-headliners-save')).toBeNull();
    io.load.mockResolvedValue([]);
    fireEvent.click(screen.getByText('Try again'));
    await screen.findByTestId('p3-headliners-empty');
    expect(io.save).not.toHaveBeenCalled();
  });

  it('empty says what dancers see meanwhile', async () => {
    io.load.mockResolvedValue([r('x', 'teacher')]);
    mount();
    expect((await screen.findByTestId('p3-headliners-empty')).textContent).toMatch(/No headliners yet.*teachers from the programme/);
  });

  it('performer: button disabled with its reason (prod people search refuses p_role performing); loaded performer rows still show', async () => {
    io.load.mockResolvedValue([r('a', 'performer', true)]);
    mount();
    const btn = (await screen.findByTestId('p3-headliners-add-performer')) as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
    expect(screen.getByTestId('p3-headliners-performer-why').textContent).toMatch(/teachers and DJs only/);
    expect(screen.getByTestId('p3-headliner-row').textContent).toMatch(/Performer/);
  });

  it.each([['teacher', 'teaching'], ['dj', 'djing']])('add %s opens the picker with role %s and stores %s', async (role, pickerRole) => {
    io.load.mockResolvedValue([r('a', 'teacher', true)]);
    io.save.mockResolvedValue(undefined);
    mount();
    fireEvent.click(await screen.findByTestId(`p3-headliners-add-${role}`));
    const p = screen.getByTestId('picker');
    expect(p.getAttribute('data-role')).toBe(pickerRole);
    expect(p.getAttribute('data-on')).toBe('a');
    fireEvent.click(screen.getByText('pick'));
    expect(names()).toEqual(['a', 'p9']);
    fireEvent.click(saveBtn());
    await waitFor(() => expect(io.save).toHaveBeenCalledTimes(1));
    expect(io.save.mock.calls[0][1].map((x: FestivalArtistRow) => [x.person_id, x.role, x.is_headliner])).toEqual([['a', 'teacher', true], ['p9', role, true]]);
  });

  it('at 6 the add buttons are disabled with the reason written', async () => {
    io.load.mockResolvedValue(['1', '2', '3', '4', '5', '6'].map((id) => r(id, 'dj', true)));
    mount();
    await screen.findByTestId('p3-headliners-full');
    for (const role of ['teacher', 'dj', 'performer']) expect((screen.getByTestId(`p3-headliners-add-${role}`) as HTMLButtonElement).disabled).toBe(true);
  });

  it('reorder + remove then save: payload is exactly {person_id, role, is_headliner} for EVERY row', async () => {
    io.load.mockResolvedValue([r('a', 'teacher', true), r('b', 'dj', true, null), r('c', 'performer', true), r('z', 'teacher')]);
    io.save.mockResolvedValue(undefined);
    mount();
    await screen.findByTestId('p3-headliners-list');
    fireEvent.click(screen.getAllByTestId('p3-headliner-up')[2]); // c above b
    fireEvent.click(screen.getAllByTestId('p3-headliner-remove')[0]); // drop a
    expect(names()).toEqual(['c', 'b']);
    fireEvent.click(saveBtn());
    fireEvent.click(saveBtn()); // pending: no double send
    await screen.findByTestId('p3-headliners-saved');
    expect(io.save).toHaveBeenCalledTimes(1);
    expect(io.save.mock.calls[0]).toEqual(['s1', expect.anything()]);
    const sent = (io.save.mock.calls[0][1] as FestivalArtistRow[]).map(({ person_id, role, is_headliner }) => ({ person_id, role, is_headliner }));
    expect(sent).toEqual([
      { person_id: 'c', role: 'performer', is_headliner: true },
      { person_id: 'b', role: 'dj', is_headliner: true },
      { person_id: 'z', role: 'teacher', is_headliner: false },
    ]);
    expect(saveBtn().disabled).toBe(true);
  });

  it('save error keeps picks and order, words the refusal, retry sends again', async () => {
    io.load.mockResolvedValue([r('a', 'teacher', true), r('b', 'dj', true)]);
    io.save.mockRejectedValueOnce({ message: 'invalid_payload: at most 6 headliners' }).mockResolvedValueOnce(undefined);
    mount();
    await screen.findByTestId('p3-headliners-list');
    fireEvent.click(screen.getAllByTestId('p3-headliner-down')[0]);
    fireEvent.click(saveBtn());
    expect((await screen.findByTestId('p3-headliners-error')).textContent).toMatch(/at most 6 headliners/);
    expect(names()).toEqual(['b', 'a']);
    await act(async () => { fireEvent.click(screen.getByText('Try again')); });
    await screen.findByTestId('p3-headliners-saved');
    expect(io.save).toHaveBeenCalledTimes(2);
  });

  it('words both server refusals and a generic fallback', () => {
    expect(headlinerSaveError({ message: 'permission_denied: this event has ended' })).toMatch(/has ended/);
    expect(headlinerSaveError({ message: 'invalid_payload: at most 6 headliners' })).toMatch(/at most 6/);
    expect(headlinerSaveError(new Error('fetch failed'))).toMatch(/try again/);
  });

  it('ended event: read-only with the reason, no add/move/remove/save', async () => {
    io.ws = wsOf({ lifecycle_status: 'ended' });
    io.load.mockResolvedValue([r('a', 'teacher', true)]);
    mount();
    await screen.findByTestId('p3-headliners-ended');
    expect(names()).toEqual(['a']);
    for (const id of ['p3-headliners-add', 'p3-headliners-save', 'p3-headliner-up', 'p3-headliner-remove']) expect(screen.queryByTestId(id)).toBeNull();
  });

  it('not a festival: says so with a back link, no load', () => {
    io.ws = wsOf({ format: 'class' });
    mount();
    expect(screen.getByTestId('p3-headliners-not-festival').textContent).toMatch(/festivals only/);
    expect(io.load).not.toHaveBeenCalled();
  });
});

describe('R4NightV2 Headliners row', () => {
  const props = (headliners: boolean | undefined) => ({
    id: 's1', m: r4NightOf({ row: { id: 's1', name: 'Fest', lifecycle: 'live', status: { key: 'live', past: false, label: 'Live' }, next: null, publicEventRef: 's1' } as never, name: 'Fest', place: null, repeatWords: null, door: null, cancellable: true }),
    door: null, today: '2026-12-01', nightOn: false, nightDate: null, ticketing: false, moneyTile: null, moneyQuiet: null, doorError: false, moneyError: false,
    onMoneyRetry: () => {}, refundNights: [], raffleNight: null, onRaffleOpen: () => {}, shareWhy: null, said: null, onShare: () => {},
    cancelOpen: false, onCancelOpen: () => {}, cancelSheet: null, toast: null, headliners,
  });
  it.each([[true, true], [false, false], [undefined, false]])('headliners=%s shows row: %s, above Description and pictures', (on, shown) => {
    render(<MemoryRouter><R4NightV2 {...props(on)} /></MemoryRouter>);
    const row = screen.queryByTestId('r4-night-headliners');
    expect(!!row).toBe(shown);
    if (row) {
      expect(row.getAttribute('href')).toBe(`${P3_PATHS.event('s1')}/headliners`);
      expect(row.nextElementSibling?.getAttribute('data-testid')).toBe('r4-night-details');
    }
  });
});
