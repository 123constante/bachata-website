// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider, type QueryObserverOptions } from '@tanstack/react-query';
import type { FestivalArtistRow } from '../../../events/festivalHeadliners';

const io = vi.hoisted(() => ({ load: vi.fn(), save: vi.fn(), ws: null as unknown }));
vi.mock('../../../events/festivalHeadliners', async (orig) => ({
  ...(await orig<typeof import('../../../events/festivalHeadliners')>()),
  loadFestivalArtists: (...a: unknown[]) => io.load(...a),
  saveFestivalArtists: (...a: unknown[]) => io.save(...a),
}));
vi.mock('../EventPage', () => ({ WorkspaceGate: ({ children }: { children: (ws: unknown) => unknown }) => children(io.ws) }));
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
import { closeGate, getGate, subscribeGate } from '../../onboarding/gate';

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
afterEach(() => { cleanup(); closeGate(); });

// The real GuardedBack and leave guard (not mocked), on real routes: the event page is the Back target.
const HL_PATH = `${P3_PATHS.event('s1')}/headliners`;
const mountRouted = (qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })) => render(
  <QueryClientProvider client={qc}>
    <MemoryRouter initialEntries={[HL_PATH]}>
      <Routes>
        <Route path={HL_PATH} element={<HeadlinersScreen />} />
        <Route path={P3_PATHS.event('s1')} element={<p data-testid="event-page">event</p>} />
      </Routes>
    </MemoryRouter>
  </QueryClientProvider>,
);

describe('HeadlinersScreen review fix 1 (PR #2916 r1)', () => {
  it('fix 1: Back with an unsaved pick asks first; Keep editing keeps the pick; Leave goes', async () => {
    io.load.mockResolvedValue([r('a', 'teacher', true), r('b', 'dj', true)]);
    mountRouted();
    await screen.findByTestId('p3-headliners-list');
    fireEvent.click(screen.getAllByTestId('p3-headliner-remove')[0]);
    fireEvent.click(screen.getByTestId('p3-edit-back'));
    expect(screen.queryByTestId('event-page')).toBeNull();
    expect(screen.getByText('Leave without saving?')).toBeTruthy();
    fireEvent.click(screen.getByTestId('p3-keep-editing'));
    expect(names()).toEqual(['b']);
    fireEvent.click(screen.getByTestId('p3-edit-back'));
    fireEvent.click(screen.getByTestId('p3-leave-go'));
    await screen.findByTestId('event-page');
    expect(io.save).not.toHaveBeenCalled();
  });

  it('fix 1: Back with nothing changed leaves without asking', async () => {
    io.load.mockResolvedValue([r('a', 'teacher', true)]);
    mountRouted();
    await screen.findByTestId('p3-headliners-list');
    fireEvent.click(screen.getByTestId('p3-edit-back'));
    await screen.findByTestId('event-page');
  });

  it('fix 2: reopening reads the list again and edits wait for that read; the save carries rows added elsewhere', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    io.load.mockResolvedValueOnce([r('a', 'teacher', true)]);
    const first = mountRouted(qc);
    await screen.findByTestId('p3-headliners-list');
    first.unmount();
    let land: (v: FestivalArtistRow[]) => void = () => {};
    io.load.mockReturnValueOnce(new Promise<FestivalArtistRow[]>((res) => { land = res; }));
    io.save.mockResolvedValue(undefined);
    mountRouted(qc);
    expect(io.load).toHaveBeenCalledTimes(2);
    // the cached list is not editable while the fresh read is out
    expect(screen.getByTestId('p3-headliners-loading')).toBeTruthy();
    expect(screen.queryByTestId('p3-headliner-remove')).toBeNull();
    await act(async () => { land([r('a', 'teacher', true), r('x', 'dj', false), r('y', 'dj', true)]); });
    await screen.findByTestId('p3-headliners-list');
    expect(names()).toEqual(['a', 'y']);
    fireEvent.click(screen.getAllByTestId('p3-headliner-remove')[0]);
    fireEvent.click(saveBtn());
    await screen.findByTestId('p3-headliners-saved');
    // the full replace is built on the fresh read: x and y (added elsewhere since the first visit) are kept
    expect((io.save.mock.calls[0][1] as FestivalArtistRow[]).map((x) => [x.person_id, x.is_headliner])).toEqual([['y', true], ['x', false]]);
  });

  it('fix 3: an onboarding refusal opens the finish-your-details gate, no "check your connection" line, picks kept', async () => {
    io.load.mockResolvedValue([r('a', 'teacher', true), r('b', 'dj', true)]);
    io.save.mockRejectedValueOnce({ message: 'permission_denied: onboarding_incomplete', details: JSON.stringify({ missing: ['bio'], organiser_id: 'o1' }) });
    const unsub = subscribeGate(() => {}); // the P3 frame's GateHost listens in the app
    mountRouted();
    await screen.findByTestId('p3-headliners-list');
    fireEvent.click(screen.getAllByTestId('p3-headliner-down')[0]);
    fireEvent.click(saveBtn());
    await waitFor(() => expect(getGate()).not.toBeNull());
    unsub();
    expect(getGate()?.organiserId).toBe('o1');
    expect(getGate()?.at).toBe(HL_PATH);
    expect(screen.queryByText(/check your connection/i)).toBeNull();
    expect(names()).toEqual(['b', 'a']);
    expect(saveBtn().disabled).toBe(false);
  });
});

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

describe('P348 headliners nits', () => {
  it('nit 1: a disabled add button is grey, not orange', async () => {
    io.load.mockResolvedValue([r('a', 'teacher', true)]);
    mount();
    await screen.findByTestId('p3-headliners-list');
    const performer = screen.getByTestId('p3-headliners-add-performer') as HTMLButtonElement;
    expect(performer.disabled).toBe(true);
    expect(performer.style.color).toBe('rgb(156, 163, 175)');
    expect((screen.getByTestId('p3-headliners-add-teacher') as HTMLElement).style.color).toBe('rgb(194, 65, 12)');
  });

  it('nit 1: at 6 all three add buttons are grey', async () => {
    io.load.mockResolvedValue(['a', 'b', 'c', 'd', 'e', 'f'].map((id) => r(id, 'teacher', true)));
    mount();
    await screen.findByTestId('p3-headliners-list');
    for (const role of ['teacher', 'dj', 'performer']) {
      expect((screen.getByTestId(`p3-headliners-add-${role}`) as HTMLElement).style.color, role).toBe('rgb(156, 163, 175)');
    }
  });

  it('nit 2: the read does not re-run on reconnect', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    io.load.mockResolvedValue([r('a', 'teacher', true)]);
    render(<QueryClientProvider client={qc}><MemoryRouter><HeadlinersScreen /></MemoryRouter></QueryClientProvider>);
    await screen.findByTestId('p3-headliners-list');
    const q = qc.getQueryCache().find({ queryKey: ['organiser', 'festival-artists', 's1'] });
    // The option is set at runtime (HeadlinersScreen.tsx); the static QueryOptions type omits it.
    expect((q?.options as QueryObserverOptions | undefined)?.refetchOnReconnect).toBe(false);
  });

  it('nit 3: browser Back with the people picker open closes the picker, shows the leave sheet, keeps the picks', async () => {
    io.load.mockResolvedValue([r('a', 'teacher', true)]);
    mountRouted();
    await screen.findByTestId('p3-headliners-list');
    fireEvent.click(screen.getByTestId('p3-headliners-add-teacher'));
    fireEvent.click(screen.getByText('pick'));
    expect(names()).toEqual(['a', 'p9']);
    fireEvent.click(screen.getByTestId('p3-headliners-add-dj'));
    expect(screen.getByTestId('picker')).toBeTruthy();
    const { requestLeave } = await import('@/modules/areas/shared/leaveGuard');
    act(() => { requestLeave(() => {}); });
    expect(screen.getByText('Leave without saving?')).toBeTruthy();
    expect(screen.queryByTestId('picker')).toBeNull();
    fireEvent.click(screen.getByTestId('p3-keep-editing'));
    expect(names()).toEqual(['a', 'p9']);
  });

  it('nit 4: opened offline, the screen shows the load-error card with Try again, not Loading for ever', async () => {
    const { onlineManager } = await import('@tanstack/react-query');
    onlineManager.setOnline(false);
    try {
      io.load.mockResolvedValue([r('a', 'teacher', true)]);
      mount();
      await screen.findByTestId('p3-headliners-load-error');
      expect(screen.queryByTestId('p3-headliners-loading')).toBeNull();
      expect(screen.getByText('Try again')).toBeTruthy();
      expect(screen.getByText(/Check your connection/)).toBeTruthy();
    } finally {
      onlineManager.setOnline(true);
    }
  });
});
