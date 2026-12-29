// @vitest-environment jsdom
// Admin editor job 1: who counts as owner, the admin bar, and every status move sending its one real command.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { EventWorkspace } from '../../../events/eventModel';

const h = vi.hoisted(() => ({ admin: true, pending: false, role: null as string | null, navigate: vi.fn(), code: vi.fn(), organisers: [] as unknown[], pauseUntil: false }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'refLinks' ? true : k === 'pauseUntil' ? h.pauseUntil : t[k as string]) }) };
});
vi.mock('react-router-dom', async (orig) => ({ ...((await orig()) as object), useNavigate: () => h.navigate }));
vi.mock('@/hooks/useIsAdmin', () => ({ useIsAdmin: () => ({ isAdmin: h.admin, isPending: h.pending, isError: false, signedIn: true, refetch: () => undefined }) }));
vi.mock('@/lib/londonDate', async (orig) => ({ ...((await orig()) as object), londonTodayKey: () => '2026-12-28' }));
vi.mock('../../../events/eventsApi', () => ({ useOrganiserHome: () => ({ data: { organisers: h.organisers } }) }));
vi.mock('../../../events/programmeSeriesApi', () => ({ fetchOrganiserPages: async (ids: string[]) => ids.map((id) => ({ id, name: `Page ${id}`, avatarUrl: null })), useSeriesRole: () => ({ role: h.role, myPages: [{ id: 'p2', name: 'Two', role: 'owner', lifecycle_status: 'live', series: [] }], loading: false }) }));
vi.mock('../../screens/CancelEventSheet', () => ({ useCancelReasons: () => ({ data: [], isError: false, refetch: () => undefined }) }));
vi.mock('../../new/adminPicker', async (orig) => ({ ...((await orig()) as object), fetchPickerRows: async () => [] }));
vi.mock('../../../shared/selfServeApi', async (orig) => ({ ...((await orig()) as object), fetchChangeBlocks: async () => ({ onSale: false, paid: 0, passes: 0, guestList: 0, raffle: 0 }) }));
vi.mock('../../data/repeat', () => ({ previewRepeat: async () => ({}) }));
vi.mock('../../data/useP3Data', () => ({ useP3ShareCode: (id?: string) => { h.code(id); return { data: id ? { code: 'abc123', disabled: false } : undefined }; } }));
import { AdminBar, adminBarWords } from '../AdminBar';
import { EventStatus } from '../useEventStatus';
import { adminMoves } from '../EventStatusSheets';
import { OrgSheet } from '../OrgSheet';
import { effectiveRole } from '../../../shared/effectiveRole';
import { useP3RefLink } from '../../data/useP3RefLink';

const night = (id: string, d: string, over: Record<string, unknown> = {}) => ({ id, occurrence_date: d, lifecycle_status: 'scheduled', version: 1, tickets_sold: 0, going: 0, guest_list: 0, ...over });
const TONIGHT = night('t', '2026-12-28');
const COMING = [night('a', '2027-01-04', { tickets_sold: 3, going: 2 }), night('b', '2027-01-11')];
const mk = (life: string, over: Record<string, unknown> = {}, dates: unknown[] = COMING, ids = ['o1']) => ({
  series: { id: 's1', version: 7, format: 'recurring', name: 'Mondays', lifecycle_status: life, recurrence_rule: { mode: 'weekly', weekdays: [1] }, created_at: '2026-01-01T00:00:00Z', removed_dates: [], ...over },
  organiserIds: ids, dates, endedOn: null, pausedOn: null, hasMore: false,
}) as unknown as EventWorkspace;

type Res = { ok: boolean; error: string | null; raw?: { text: string; network: boolean } };
let save: ReturnType<typeof vi.fn>;
const wrap = (el: React.ReactNode) => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter>{el}</MemoryRouter></QueryClientProvider>);
const openBar = (ws: EventWorkspace) => { wrap(<AdminBar ws={ws} saveNow={save as never} />); tap('ap-status'); };
const tap = (id: string) => fireEvent.click(screen.getByTestId(id));
const sent = () => save.mock.calls.map((c) => (c[0] as { command: unknown }[]).map((s) => s.command));

beforeEach(() => { h.admin = true; h.pending = false; h.pauseUntil = false; h.organisers = []; h.navigate.mockReset(); h.code.mockReset(); save = vi.fn(async (): Promise<Res> => ({ ok: true, error: null })); });
afterEach(cleanup);

describe('effectiveRole', () => {
  it.each([[true, 'manager', 'owner'], [true, null, 'owner'], [false, 'owner', 'owner'], [false, 'manager', 'manager'], [false, null, null], [false, undefined, null]] as const)('admin %s, role %s -> %s', (isAdmin, role, want) => {
    expect(effectiveRole({ isAdmin }, role)).toBe(want);
  });
});

describe('useP3RefLink', () => {
  const url = 'https://x.test/event/a';
  it('an admin gets the plain link and no code is read', () => {
    const { result } = renderHook(() => useP3RefLink('o1'));
    expect(result.current(url)).toBe(url);
    expect(h.code).not.toHaveBeenCalledWith('o1');
  });
  it('a member keeps the ref code', () => {
    h.admin = false;
    const { result } = renderHook(() => useP3RefLink('o1'));
    expect(result.current(url)).toContain('ref=abc123');
  });
});

describe('admin bar', () => {
  it.each([[[], 'Editing an event with no organiser'], [['Ana'], "Editing Ana's event"], [['Ana', 'Bo', 'Cy'], 'Editing Ana +2']])('%j', (names, want) => { expect(adminBarWords(names)).toBe(want); });
  it('names the organiser, links to the admin site and shows the status', async () => {
    wrap(<AdminBar ws={mk('live')} saveNow={save as never} />);
    expect(screen.getByTestId('ap-admin-back').getAttribute('href')).toBe('http://localhost:3000/admin');
    expect(screen.getByTestId('ap-status').textContent).toBe('Live');
    await screen.findByText("Editing Page o1's event");
  });
});

describe('each move sends its one real command', () => {
  const rows: [string, EventWorkspace, () => void, unknown][] = [
    ['put a draft live', mk('draft'), () => tap('as-live'), { kind: 'series.set_lifecycle', payload: { to: 'live' } }],
    ['put a paused event live', mk('paused'), () => tap('as-live'), { kind: 'series.set_lifecycle', payload: { to: 'live' } }],
    ['bring back from ended', mk('ended'), () => tap('as-live'), { kind: 'series.set_lifecycle', payload: { to: 'live' } }],
    ['pause', mk('live'), () => { tap('as-pause'); tap('evs-confirm'); }, { kind: 'series.set_lifecycle', payload: { to: 'paused' } }],
    ['end, no date tonight', mk('live'), () => { tap('as-end'); expect(screen.queryByTestId('evs-ask')).toBeNull(); tap('evs-confirm'); }, { kind: 'series.end_run', payload: {} }],
    ['end, tonight not running', mk('live', {}, [TONIGHT, ...COMING]), () => { tap('as-end'); fireEvent.click(screen.getByText('No')); tap('evs-confirm'); }, { kind: 'series.end_run', payload: { today_session: 'not_running' } }],
    ['stop repeating, one date off', mk('live'), () => { tap('as-stop'); fireEvent.click(screen.getAllByTestId('stop-keep')[1]); tap('stop-go'); }, { kind: 'series.stop_repeating', payload: { keep_occurrence_ids: ['a'] } }],
    ['keep past nights', mk('live'), () => { tap('as-off'); tap('as-keep'); tap('as-off-go'); }, { kind: 'series.remove', payload: {} }],
    ['keep past nights, tonight ran', mk('live', {}, [TONIGHT]), () => { tap('as-off'); tap('as-keep'); fireEvent.click(screen.getByText('Yes, it ran')); tap('as-off-go'); }, { kind: 'series.remove', payload: { today_session: 'ran' } }],
    ['hide everything', mk('live'), () => { tap('as-off'); tap('as-hide'); tap('as-off-go'); }, { kind: 'series.set_lifecycle', payload: { to: 'archived' } }],
    ['hide an ended event', mk('ended'), () => { tap('as-off'); tap('as-off-go'); }, { kind: 'series.set_lifecycle', payload: { to: 'archived' } }],
  ];
  it.each(rows)('%s', async (_n, ws, go, want) => {
    openBar(ws);
    go();
    await waitFor(() => expect(screen.queryByTestId('v2-sheet')).toBeNull());
    expect(sent()).toEqual([[want]]);
    expect(save.mock.calls[0][3]).toMatchObject({ noUndo: true });
    // An admin stays on the event: never My events.
    expect(h.navigate).not.toHaveBeenCalled();
    expect(screen.getByTestId('ap-admin-bar')).toBeTruthy();
  });

  it('pause until: "Not sure yet" sends one pause with no date', async () => {
    h.pauseUntil = true;
    openBar(mk('live'));
    tap('as-pause'); tap('evs-not-sure'); tap('evs-confirm');
    await waitFor(() => expect(sent()).toEqual([[{ kind: 'series.set_lifecycle', payload: { to: 'paused', back_on: null } }]]));
    expect(h.navigate).not.toHaveBeenCalled();
  });

  it('every move offered in every status has a save behind it: nothing opens onto "Not saved"', async () => {
    for (const life of ['draft', 'pending_review', 'rejected', 'live', 'paused', 'ended']) {
      for (const m of adminMoves(life, true)) {
        save.mockClear();
        openBar(mk(life));
        tap(`as-${m}`);
        if (m === 'off') { tap('as-hide'); tap('as-off-go'); }
        if (m === 'stop') tap('stop-go');
        if (m === 'draft') fireEvent.click(await screen.findByTestId('draft-go'));
        if (m === 'pause' || m === 'end') tap('evs-confirm');
        await waitFor(() => expect(save, `${life} ${m}`).toHaveBeenCalledTimes(1));
        await waitFor(() => expect(screen.queryByTestId('v2-sheet')).toBeNull());
        expect(document.body.textContent).not.toContain('Not saved');
        cleanup();
      }
    }
    expect(adminMoves('archived', true)).toEqual([]);
  });
});

describe('what the sheet says', () => {
  it('a running course and an event with no rule have no Stop repeating', () => {
    openBar(mk('live', { format: 'course' }));
    expect(screen.queryByTestId('as-stop')).toBeNull();
    cleanup();
    openBar(mk('live', { recurrence_rule: null }));
    expect(screen.queryByTestId('as-stop')).toBeNull();
  });
  it('the booked count comes first on Stop repeating and on Take it off', () => {
    openBar(mk('live'));
    tap('as-stop');
    expect(screen.getByTestId('stop-booked-count').textContent).toBe('5 people booked on 1 coming date.');
    cleanup();
    openBar(mk('live'));
    tap('as-off');
    expect(screen.getByTestId('as-booked').textContent).toBe('5 people booked on 1 coming date.');
  });
  it('Stop repeating is blocked when coming dates are missing from the read', () => {
    openBar({ ...mk('live'), hasMore: true } as EventWorkspace);
    tap('as-stop');
    expect(screen.getByTestId('stop-unseen')).toBeTruthy();
    expect((screen.getByTestId('stop-go') as HTMLButtonElement).disabled).toBe(true);
    cleanup();
    openBar({ ...mk('live', {}, [...COMING, night('p', '2026-12-21')]), hasMore: true } as EventWorkspace);
    tap('as-stop');
    expect((screen.getByTestId('stop-go') as HTMLButtonElement).disabled).toBe(false);
  });
  it('tonight must be answered before End and Keep past nights', () => {
    openBar(mk('live', {}, [TONIGHT]));
    tap('as-off'); tap('as-keep');
    expect((screen.getByTestId('as-off-go') as HTMLButtonElement).disabled).toBe(true);
    tap('as-hide');
    expect((screen.getByTestId('as-off-go') as HTMLButtonElement).disabled).toBe(false);
  });
});

describe('refusals keep the sheet open', () => {
  const refuse = (text: string, network = false) => { save = vi.fn(async (): Promise<Res> => ({ ok: false, error: 'shared words', raw: { text, network } })); };
  it('a draft that is not ready shows the server reason', async () => {
    refuse('publish_blocked: Add at least one session with a start time before publishing.');
    openBar(mk('draft'));
    tap('as-live');
    expect((await screen.findByTestId('evs-error')).textContent).toBe('Add at least one session with a start time before publishing.');
    expect(screen.getByTestId('as-live')).toBeTruthy();
    expect(save.mock.calls[0][3].ranNothing({ text: 'x', network: false })).toBe(true);
    expect(save.mock.calls[0][3].ranNothing({ text: 'x', network: true })).toBe(false);
  });
  it('booked dates refuse Keep past nights with the date', async () => {
    refuse('series_has_sales guest_list 2027-01-04');
    openBar(mk('live'));
    tap('as-off'); tap('as-keep'); tap('as-off-go');
    expect((await screen.findByTestId('evs-error')).textContent).toContain('People are on the guest list for');
    expect(screen.getByTestId('as-keep').getAttribute('aria-pressed')).toBe('true');
  });
  it('no signal: the choices stay and the same button tries again', async () => {
    refuse('Failed to fetch', true);
    openBar(mk('live'));
    tap('as-stop');
    fireEvent.click(screen.getAllByTestId('stop-keep')[0]);
    tap('stop-go');
    expect((await screen.findByTestId('evs-error')).textContent).toBe('Not saved. Your choices are still here.');
    expect((screen.getAllByTestId('stop-keep')[0] as HTMLInputElement).checked).toBe(false);
    tap('stop-go');
    await waitFor(() => expect(save).toHaveBeenCalledTimes(2));
  });
});

describe('who sees the status link', () => {
  const link = () => wrap(<EventStatus ws={mk('live')} weekly={false} saveNow={save as never} />);
  it.each([['owner', true], ['manager', true], [null, false]] as const)('member role %s: %s', (role, want) => {
    h.admin = false;
    h.organisers = role ? [{ id: 'o1', role, series: [{ id: 's1' }] }] : [];
    link();
    expect(screen.queryByTestId('evs-link') !== null).toBe(want);
  });
  it('an admin who runs nothing sees it', () => { link(); expect(screen.getByTestId('evs-link')).toBeTruthy(); });
});

describe('who may change the organisers', () => {
  it.each([[true, null, true], [false, 'owner', true], [false, 'manager', true], [false, null, false]] as const)('admin %s, role %s: %s', async (admin, role, can) => {
    h.admin = admin; h.role = role;
    wrap(<OrgSheet stored={['p1']} names={{ p1: 'One' }} seriesId="s1" lifecycle="live" onSave={vi.fn()} onClose={vi.fn()} />);
    // an admin has the search over every live page; an organiser the list of their own
    expect(screen.queryByRole('combobox') !== null).toBe(can && !admin);
    await waitFor(() => expect(screen.queryByRole('searchbox') !== null).toBe(admin));
  });
});
