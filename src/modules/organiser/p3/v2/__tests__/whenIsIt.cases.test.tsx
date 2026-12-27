// @vitest-environment jsdom
// Every state of the drawing (prototype/when-is-it/screens/editor/cases.json), with its own words, on the real page and sheet.
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { EventWorkspace } from '../../../events/eventModel';

const T = vi.hoisted(() => ({ home: undefined as unknown, admin: false, batch: vi.fn(), night: vi.fn(), read: vi.fn() }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u' }, authStatus: 'ready' }) }));
vi.mock('@/hooks/useIsAdmin', () => ({ useIsAdmin: () => ({ isAdmin: T.admin }) }));
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ data: T.home }) }));
vi.mock('../../onboarding/gate', async (orig) => ({ ...((await orig()) as object), useGatedCopy: () => (e: unknown, f: (x: unknown) => string) => f(e) }));
vi.mock('../../../shared/goLiveCheck', async (orig) => ({ ...((await orig()) as object), useGoLiveCheck: () => ({ data: undefined, isError: false }) }));
vi.mock('../../../shared/publicCache', () => ({ invalidatePublicEventCaches: () => undefined }));
vi.mock('../../../shared/publicVenues', async (orig) => ({ ...((await orig()) as object), useVenueOptions: () => ({ data: [], isPending: false }) }));
vi.mock('@/lib/londonDate', async (orig) => ({ ...((await orig()) as object), londonTodayKey: () => '2027-01-02' }));
vi.mock('../../../shared/selfServeApi', async (orig) => ({
  ...((await orig()) as object), runBatchItems: T.batch, runOccurrenceCommand: T.night, fetchDateDetail: () => new Promise(() => undefined),
  fetchCancellationReasons: async () => [{ key: 'venue_closed', label: 'Venue closed' }, { key: 'venue_not_available', label: 'Venue not available' }, { key: 'no_reason', label: 'No reason' }],
}));
vi.mock('../../../shared/runCommands', async (orig) => ({ ...((await orig()) as object), fetchEventWorkspace: T.read }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchEventPage' || k === 'organiserExtraDate' ? true : t[k as string]) }) };
});
import { EditorV2 } from '../EditorV2';
import { WhenIsItSheet, wantsWhenReopen, type WhenIsItProps } from '../WhenIsItSheet';

const CASES = JSON.parse(readFileSync('prototype/when-is-it/screens/editor/cases.json', 'utf8')) as { id: string; shows?: string[]; gone?: string[] }[];
const TODAY = '2027-01-02';
const plus = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const WEEKS = Array.from({ length: 8 }, (_, i) => plus(TODAY, i * 7));
const THIRDS = ['2027-01-16', '2027-03-20', '2027-04-17', '2027-05-15', '2027-06-19'];
const end = { kind: 'none' };
const weekly = { mode: 'weekly', weekdays: [6], end };
const third = { mode: 'monthly', interval: 1, monthly: { kind: 'nth_weekday', nth: 3, weekday: 6 }, end };
type Row = Record<string, unknown>;
const row = (date: string, over: Row = {}) => ({ id: `o-${date}`, occurrence_date: date, lifecycle_status: 'scheduled', version: 1, tickets_sold: 0, going: 0, guest_list: 0, added_by_hand: false, has_override: false, override_keys: [], session_overrides_count: 0, added_sessions_count: 0, ...over });
const event = (rule: unknown, dates: (string | ReturnType<typeof row>)[], series: Row = {}) => ({
  series: { id: 'S', name: 'Night', version: 7, format: 'recurring', lifecycle_status: 'live', recurrence_rule: rule, default_start_date: '2026-01-03', removed_dates: [], passes: null, created_at: null, ...series },
  gallery: [], musicStyles: [], organiserIds: ['org'], endedOn: null, hasMore: false, dates: dates.map((d) => (typeof d === 'string' ? row(d) : d)),
}) as unknown as EventWorkspace;
const booked = { tickets_sold: 3 };
const bookedWeeks = (...n: number[]) => WEEKS.map((d, i) => (n.includes(i) ? row(d, booked) : row(d)));
const DROP = ['2027-01-09', '2027-01-23', '2027-01-30', '2027-02-06', '2027-02-13'];

const onClose = vi.fn();
const goSignIn = vi.fn();
const wrap = (n: React.ReactNode, url = '/e') => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const all = (x: React.ReactNode) => <QueryClientProvider client={client}><MemoryRouter initialEntries={[url]}>{x}</MemoryRouter></QueryClientProvider>;
  const r = render(all(n));
  return (x: React.ReactNode) => r.rerender(all(x));
};
const el = (ws: EventWorkspace, p: Partial<WhenIsItProps> = {}) => <WhenIsItSheet ws={ws} today={TODAY} viewer="organiser" onClose={onClose} goSignIn={goSignIn} {...p} />;
const sheet = (ws: EventWorkspace, p: Partial<WhenIsItProps> = {}) => { const again = wrap(el(ws, p)); return (next: EventWorkspace) => again(el(next, p)); };
/** The whole organiser page on the "Every <day>" tab, then its own "Add a date" chip. */
const page = async (ws: EventWorkspace) => { wrap(<EditorV2 ws={ws} />, '/e?tab=every'); fireEvent.click(await screen.findByTestId('every-link-add-date')); };
const flush = () => act(async () => { await new Promise((r) => { setTimeout(r, 0); }); });
const tap = async (name: string | RegExp) => { fireEvent.click(screen.getAllByRole('button', { name }).at(-1)!); await flush(); };
const reason = async (label = 'Venue not available') => { await waitFor(() => screen.getAllByTestId('cancel-reason')); fireEvent.click(screen.getAllByTestId('cancel-reason').find((b) => b.textContent?.includes(label))!); };
const saveBtn = () => screen.getByTestId('vf-save') as HTMLButtonElement;
const ready = () => waitFor(() => expect(saveBtn().disabled).toBe(false));
const preview = (remove: string[], cancel: string[] = []) => [{ data: { will_remove: remove, will_cancel_booked: cancel } }];
const err = (message: string, code = 'P0001') => Object.assign(new Error(message), { code });
const text = () => (document.body.textContent ?? '').replace(/\s+/g, ' ');

const toMonthly = async () => {
  T.batch.mockResolvedValueOnce(preview(DROP.filter((d) => d !== DROP[0] && d !== DROP[1]).concat('2027-02-27'), [DROP[0], DROP[1]]));
  sheet(event(weekly, bookedWeeks(1, 3)));
  await tap('Every month'); await tap('3rd'); await ready();
};

const RUN: Record<string, () => Promise<void> | void> = {
  'weekly-many': () => page(event(weekly, WEEKS)),
  'monthly-skip-month': () => page(event(third, THIRDS, { removed_dates: ['2027-02-20'] })),
  'pick-one': () => page(event(null, ['2027-01-16'])),
  'pick-many': async () => { await page(event(null, ['2027-01-16', '2027-02-13', '2027-03-20'])); expect(text()).toContain('Your dates (3)'); await tap('Sat 16 Jan'); await waitFor(() => screen.getAllByTestId('cancel-reason')); },
  'no-dates': () => { sheet(event(null, ['2026-12-19'])); },
  'suggest-old-picked': () => { sheet(event(null, ['2026-09-19', '2026-10-17', '2026-11-21', '2026-12-19'])); },
  'switch-preview': toMonthly,
  'switch-save': async () => {
    await toMonthly();
    T.batch.mockResolvedValue([{}]);
    T.read.mockResolvedValue(event(third, THIRDS, { version: 8 }));
    await tap('Save and take off 6 dates');
    await reason();
    // one reason for both booked nights, sent with exactly the dates that were shown
    expect(T.batch).toHaveBeenCalledTimes(1);
    await tap('Yes, save and cancel them');
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(T.batch.mock.calls[1][0][0].shown).toMatchObject({ cancel: ['2027-01-09', '2027-01-23'], reason: 'Venue not available' });
    cleanup();
  },
  'skip-week-quiet': async () => { sheet(event(weekly, WEEKS.filter((d) => d !== '2027-01-16'), { removed_dates: ['2027-01-16'] })); await tap('Skip Sat 9 Jan'); },
  'skip-month-quiet': () => { sheet(event(third, THIRDS, { removed_dates: ['2027-02-20'] })); },
  'cancel-night-reason': async () => { sheet(event(weekly, bookedWeeks(1)), { buyers: () => null }); await tap('Skip Sat 9 Jan'); await waitFor(() => screen.getAllByTestId('cancel-reason')); },
  'remove-picked-reason': async () => { sheet(event(null, ['2027-01-16', '2027-02-13'])); await tap('Month after'); await tap('Sat 13 Feb'); await waitFor(() => screen.getAllByTestId('cancel-reason')); },
  'cancelled-night-restore': async () => { wrap(<EditorV2 ws={event(weekly, [row(WEEKS[0], { lifecycle_status: 'cancelled' }), ...WEEKS.slice(1)])} />, `/e?night=o-${WEEKS[0]}`); await screen.findByTestId('bring-open'); },
  'past-locked': () => { sheet(event(weekly, ['2026-12-26', ...WEEKS]), { pastLink: '2026-12-26' }); },
  'save-failed': async () => { T.batch.mockRejectedValue(err('boom')); sheet(event(third, THIRDS)); await tap('Skip Sat 16 Jan'); await tap('Save dates'); },
  'version-conflict': async () => {
    T.batch.mockRejectedValueOnce(err('version_conflict: 8')).mockResolvedValue([{}]);
    const read = sheet(event(weekly, WEEKS));
    await tap('Skip Sat 9 Jan'); await tap('Save dates');
    expect(text()).toContain('These dates changed while you were choosing. Your choices are still here.');
    read(event(weekly, WEEKS, { version: 8 }));
    expect(text()).toContain('No night on 9 Jan.');
    await tap('Try again');
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    cleanup();
  },
  'signed-out-roundtrip': async () => {
    T.batch.mockRejectedValue(err('JWT expired', 'PGRST301'));
    const ws = event(null, ['2027-01-16']);
    sheet(ws); await tap('Sat 23 Jan'); await tap('Save dates');
    expect(text()).toContain('Sign in to save. Your choices stay here.');
    await tap('Sign in to save');
    expect(goSignIn).toHaveBeenCalledTimes(1);
    cleanup();
    // back from signing in: a new page, and the sheet opens by itself
    expect(wantsWhenReopen('S')).toBe(true);
    wrap(<EditorV2 ws={ws} />);
    await screen.findByTestId('vf-save');
  },
  'no-signal': async () => { T.batch.mockRejectedValue(new TypeError('Failed to fetch')); sheet(event(weekly, WEEKS)); await tap('Skip Sat 9 Jan'); await tap('Save dates'); },
  'team-read-only': () => { T.home = { organisers: [{ id: 'org', role: 'contributor', series: [{ id: 'S' }] }] }; wrap(<EditorV2 ws={event(weekly, WEEKS)} />, '/e?tab=every'); },
  'paused-readonly': () => page(event(weekly, WEEKS, { lifecycle_status: 'paused' })),
  'limit-30': () => { sheet(event(null, Array.from({ length: 30 }, (_, i) => plus(TODAY, i * 7)))); },
  'admin-past': async () => { sheet(event(null, ['2026-12-19', '2027-01-16']), { viewer: 'admin' }); await tap('Month before'); expect((screen.getByRole('button', { name: 'Sun 20 Dec' }) as HTMLButtonElement).disabled).toBe(false); },
  'when-cancelled-night': () => { sheet(event(weekly, WEEKS.map((d, i) => row(d, i === 1 ? { lifecycle_status: 'cancelled' } : {})))); },
  'cancel-night-failed': async () => {
    T.night.mockRejectedValueOnce(err('boom')).mockResolvedValue({});
    const read = sheet(event(weekly, bookedWeeks(1)));
    await tap('Skip Sat 9 Jan'); await reason(); await tap('Yes, cancel it');
    expect(text()).toContain('That did not work.');
    expect(screen.getByTestId('cancel-picked').textContent).toBe('Venue not available');
    await tap('Try again');
    read(event(weekly, WEEKS.map((d, i) => row(d, i === 1 ? { lifecycle_status: 'cancelled' } : {})), { version: 8 }));
  },
  'booked-dot': () => { sheet(event(weekly, bookedWeeks(1))); },
  'close-unsaved': async () => { sheet(event(weekly, WEEKS)); await tap('Every month'); await tap('Close'); },
  'unusual-rule': () => { sheet(event({ ...weekly, interval: 2 }, WEEKS.filter((_, i) => i % 2 === 0))); },
};
/** Words that live on another part of the page than the one this test mounts. */
const NOT_HERE: Record<string, string[]> = {
  // `gone` words that stay in the page BEHIND the sheet are checked on the sheet itself, below.
  'team-read-only': ['Add a date'],
};

beforeEach(() => { T.home = undefined; T.admin = false; T.batch.mockReset().mockResolvedValue([{}]); T.night.mockReset().mockResolvedValue({}); onClose.mockReset(); goSignIn.mockReset(); sessionStorage.clear(); });
afterEach(cleanup);

describe('every drawn state', () => {
  it('the list is complete', () => expect(Object.keys(RUN).sort()).toEqual(CASES.map((c) => c.id).sort()));
  it.each(CASES.map((c) => [c.id, c] as const))('%s', async (id, c) => {
    await RUN[id]();
    for (const w of c.shows ?? []) await waitFor(() => expect(text()).toContain(w));
    for (const w of c.gone ?? []) if (!NOT_HERE[id]?.includes(w)) expect(text()).not.toContain(w);
  });
  it('team member: the date controls are hidden by the page class; Share stays', async () => {
    await RUN['team-read-only']();
    expect(screen.getByTestId('ev2-page').className).toContain('when-team');
    const css = readFileSync('src/modules/organiser/p3/v2/whenIsIt.css', 'utf8');
    for (const id of ['every-link-add-date', 'every-all-dates', 'adf-fab', 'cancel-open']) expect(css).toMatch(new RegExp(`\\.when-team[^{]*${id}`));
  });
});

describe('lines for hand-added and over-the-limit dates', () => {
  const extra = event(weekly, [...WEEKS, row('2027-01-06', { added_by_hand: true }), row('2027-01-13', { added_by_hand: true, lifecycle_status: 'cancelled' })]);
  it('hand-added dates are named under the grid; read-only leaves out how to take one off', () => {
    sheet(extra);
    expect(text()).toContain('These dates you picked also stay on:Wed 6 JanTo take one off, choose \u201cI pick the dates\u201d.');
    cleanup();
    sheet(extra, { viewer: 'team' });
    expect(text()).toContain('These dates you picked also stay on:Wed 6 Jan');
    expect(text()).not.toContain('To take one off');
  });
  it('more than 30 dates to come says how many', () => {
    sheet(event(null, Array.from({ length: 32 }, (_, i) => plus(TODAY, i * 7))));
    expect(text()).toContain('You have 32 dates. You can add more only under 30.');
    expect(text()).not.toContain('at most');
  });
});

describe('the six situations', () => {
  it('leaving: Reload asks first, Back asks first and keeps the choices', async () => {
    sheet(event(weekly, WEEKS));
    const reload = () => { const e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; };
    expect(reload()).toBe(false);
    await tap('Skip Sat 9 Jan');
    expect(reload()).toBe(true);
    act(() => { window.history.replaceState(null, ''); window.dispatchEvent(new PopStateEvent('popstate')); });
    expect(text()).toContain('Leave without saving?');
    await tap('Keep choosing');
    expect(text()).toContain('No night on 9 Jan.');
    expect(onClose).not.toHaveBeenCalled();
  });
  it('Back with nothing changed closes', () => {
    sheet(event(weekly, WEEKS));
    act(() => { window.history.replaceState(null, ''); window.dispatchEvent(new PopStateEvent('popstate')); });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
  it('nothing changed: Save closes and sends nothing', async () => {
    sheet(event(weekly, WEEKS)); await tap('Save dates');
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(T.batch).not.toHaveBeenCalled();
  });
  it('a repeat press sends once', async () => {
    T.batch.mockReturnValue(new Promise(() => undefined));
    sheet(event(weekly, WEEKS)); await tap('Skip Sat 9 Jan');
    fireEvent.click(saveBtn()); fireEvent.click(saveBtn());
    expect(T.batch).toHaveBeenCalledTimes(1);
    expect(saveBtn().textContent).toBe('Saving...');
  });
  it('Save waits for the list of dates that change', async () => {
    T.batch.mockReturnValue(new Promise(() => undefined));
    sheet(event(weekly, WEEKS)); await tap('Every month'); await tap('3rd');
    expect(saveBtn().disabled).toBe(true);
    expect(text()).toContain('Checking which dates change');
  });
  it('dates still loading: no half sheet, no Save', () => {
    sheet({ ...event(weekly, WEEKS), hasMore: true, nextBefore: '2027-02-01' } as EventWorkspace);
    expect(screen.queryByTestId('vf-save')).toBeNull();
    expect(text()).toContain('Loading your dates');
  });
  it('a date skipped somewhere else meanwhile is not brought back by this save', async () => {
    const read = sheet(event(weekly, WEEKS)); await tap('Skip Sat 9 Jan');
    read(event(weekly, WEEKS.filter((d) => d !== '2027-01-23'), { version: 8, removed_dates: ['2027-01-23'] }));
    expect(text()).toContain('No night on 9 Jan and 23 Jan.');
    await tap('Save dates');
    expect(T.batch.mock.calls[0][0].map((x: { envelope: { command: { kind: string } } }) => x.envelope.command.kind)).toEqual(['series.skip_date']);
  });
  it('booked, but no tickets sold: says so', async () => {
    sheet(event(weekly, WEEKS.map((d, i) => row(d, i === 1 ? { going: 2 } : {})))); await tap('Skip Sat 9 Jan');
    expect(text()).toContain('People have booked this night.');
  });
  it.each(['one_off', 'course', 'festival'])('%s keeps the dates list', (format) => {
    wrap(<EditorV2 ws={event(null, [], { format })} />, '/e?tab=every');
    const open = screen.queryByTestId('ev2-add-date') ?? screen.queryAllByTestId('every-link-add-date')[0];
    expect(open).toBeTruthy();
    fireEvent.click(open);
    expect(screen.queryByTestId('vf-save')).toBeNull();
    expect(screen.queryByRole('dialog', { name: /When is/ })).toBeNull();
  });
});
