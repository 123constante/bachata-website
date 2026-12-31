// @vitest-environment jsdom
// Organiser app, job A: one case per data shape, and the two sends (Put it live, delete).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const TODAY = '2027-01-08';
const h = vi.hoisted(() => ({
  series: [] as Record<string, unknown>[], role: 'owner', error: false,
  past: [] as Record<string, unknown>[], ready: false, missing: [] as { code: string; section: string }[], profile: [] as { area: string; organiserId: string; fields: string[] }[],
  run: vi.fn(),
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
const page = () => ({ id: 'o1', name: 'Sabor Nights', role: h.role, series: h.series });
const home = () => ({ today: TODAY, organisers: [page()] });
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ data: home(), isPending: false }) }));
vi.mock('../../r4/EventChoice', async () => {
  const { rowsOf } = await import('../../data/home');
  return { useEventChoice: () => ({ rows: h.error ? [] : rowsOf(home() as never, 'o1'), today: TODAY, page: page(), loading: false, error: h.error, retry: () => {} }) };
});
vi.mock('../../r4/r4Notices', () => ({ confirmationOf: () => null, HomeNotices: () => null, RemovedToast: () => null, useNoPageRedirect: () => ({ loading: false, to: null }) }));
vi.mock('../../r4/R4HomeBell', () => ({ R4BellPanel: () => <p>jobs</p>, R4JobsProvider: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock('../../data/useP3RefLink', () => ({ useP3RefLink: () => (l: string) => l }));
vi.mock('../../shell/useNewEventPath', () => ({ useNewEventPath: () => () => '/new' }));
vi.mock('../../dash/pastNights', () => ({ usePastNights: () => ({ loading: false, nights: h.past }), fetchDoorNight: async () => ({ result: 'ok', inCount: 12, totalCount: 40, rows: [] }) }));
vi.mock('../../data/sessions', () => ({ useDateProgramme: () => ({ data: undefined }), draftsOf: () => [] }));
vi.mock('@/components/account/profiles/ProfileSwitcher', () => ({ default: () => null }));
vi.mock('../../screens/EventPage', () => ({ WorkspaceGate: ({ children }: { children: (ws: unknown, place: null) => ReactNode }) => <>{children({ series: { id: 's1', name: 'Summer Party', version: 3, lifecycle_status: 'draft' }, dates: [] }, null)}</> }));
vi.mock('../../r4/useRowOnAnyPage', () => ({ useRowOnAnyPage: () => ({ page: page() }) }));
vi.mock('../../../shared/goLiveCheck', async (orig) => ({ ...(await orig<object>()), useGoLiveCheck: () => ({ data: { ready: h.ready, eventMissing: h.missing, recommended: [], profileRuleApplies: true, profileMissing: h.profile }, isError: false, refetch: () => {} }), goLiveFixHref: () => '/fix' }));
vi.mock('../../v2/SaveBar', () => ({ useV2Save: () => ({ run: h.run, thrown: { current: new Error('refused') } }) }));
vi.mock('../../onboarding/gate', () => ({ useGatedCopy: () => () => 'That did not work.' }));

import { OrgEventsScreen } from '../OrgEventsScreen';
import { OrgDraftScreen } from '../OrgDraftScreen';
import { onDayOf, orgDay, orgNightsOf } from '../../data/home';
import { r4TabsFor } from '../../r4/r4Model';

const night = (date: string, over: Record<string, unknown> = {}) => ({ occurrence_id: `occ-${date}`, occurrence_date: date, lifecycle_status: 'scheduled', materialised_start_utc: `${date}T20:00:00Z`, ...over });
const ev = (name: string, dates: unknown[], over: Record<string, unknown> = {}) => ({ id: name, name, slug: name, format: 'recurring', category: 'party', lifecycle_status: 'live', default_cover_image_url: 'x', upcoming_count: dates.length, next_dates: dates, ...over });
function Where() { const l = useLocation(); return <output data-testid="where">{l.pathname + l.search}</output>; }
const mount = (el: ReactNode) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={['/x']}><Routes><Route path="*" element={el} /></Routes><Where /></MemoryRouter>
  </QueryClientProvider>,
);
const text = () => screen.getByTestId('oa-events').textContent ?? '';

beforeEach(() => { h.series = []; h.role = 'owner'; h.error = false; h.past = []; h.ready = false; h.missing = []; h.profile = []; h.run.mockReset(); });
afterEach(cleanup);

describe('which nights an event still has', () => {
  it.each([
    ['none', ev('a', []), []],
    ['one coming', ev('a', [night('2027-01-10')]), [['2027-01-10', false, false]]],
    ['past one dropped', ev('a', [night('2027-01-01')]), []],
    ['past midnight year end', ev('a', [night('2028-12-31')]), [['2028-12-31', false, false]]],
    ['tonight', ev('a', [night(TODAY)]), [[TODAY, false, true]]],
    ['running festival', ev('a', [night('2027-01-07', { end_date: '2027-01-09' })]), [['2027-01-07', false, true]]],
    ['festival without end_date: as today', ev('a', [night('2027-01-07')]), []],
    ['cancelled key', ev('a', [], { home_cancelled_nights: [night('2027-01-15')] }), [['2027-01-15', true, false]]],
    ['cancelled key of the wrong shape', ev('a', [], { home_cancelled_nights: null }), []],
  ])('%s', (_n, series, want) => {
    expect(orgNightsOf(series as never, TODAY).map((x) => [x.date, x.cancelled, x.on])).toEqual(want);
  });
  it('keeps only today\u2019s sessions when the server says the day; all of them when it does not', () => {
    const rows = [{ original: { day_offset: 0 } }, { original: { day_offset: 1 } }, { original: {} }];
    expect(onDayOf(rows, 1)).toEqual([rows[1], rows[2]]);
  });
  it('writes the row date', () => { expect(orgDay('2027-01-08')).toBe('Fri 8 Jan'); });
  it('Money is the owner\u2019s alone', () => {
    expect(r4TabsFor('owner')).toEqual(['events', 'money', 'more']);
    for (const r of ['manager', 'contributor', null]) expect(r4TabsFor(r)).toEqual(['events', 'more']);
  });
});

describe('Events tab', () => {
  it('no events: add the first one', () => {
    mount(<OrgEventsScreen />);
    expect(text()).toContain('Add your first event');
  });
  it('a contributor with nothing is told to ask the owner', () => {
    h.role = 'contributor';
    mount(<OrgEventsScreen />);
    expect(text()).toContain('Ask the owner');
    expect(screen.queryByTestId('oa-new')).toBeNull();
  });
  it('one coming: it is the next event', () => {
    h.series = [ev('Friday Sensual', [night('2027-01-10')])];
    mount(<OrgEventsScreen />);
    expect(text()).toContain('NEXT EVENT, SUN 10 JAN');
    expect(screen.queryByTestId('oa-door')).toBeNull();
  });
  it('two tonight: two cards, earlier first', () => {
    h.series = [ev('Rooftop', [night(TODAY, { materialised_start_utc: `${TODAY}T21:30:00Z` })]), ev('Friday Sensual', [night(TODAY)])];
    mount(<OrgEventsScreen />);
    const cards = screen.getAllByTestId('oa-hero').map((c) => c.textContent);
    expect(cards[0]).toContain('TODAY, 20:00');
    expect(cards[1]).toContain('TODAY, 21:30');
  });
  it('a draft is listed as not live, with its own screen', () => {
    h.series = [ev('Summer Party', [], { lifecycle_status: 'draft' })];
    mount(<OrgEventsScreen />);
    expect(screen.getByTestId('oa-draft').getAttribute('href')).toBe('/account/p3/events/Summer%20Party/draft');
  });
  it('a cancelled night is listed and is never the big card', () => {
    h.series = [ev('Friday Sensual', [], { home_cancelled_nights: [night('2027-01-10')] }), ev('Sunday Social', [night('2027-01-12')])];
    mount(<OrgEventsScreen />);
    expect(screen.getByTestId('oa-hero').textContent).toContain('Sunday Social');
    expect(screen.getByTestId('oa-coming').textContent).toContain('Cancelled');
  });
  it('the day after: how many came', () => {
    h.series = [ev('Friday Sensual', [night('2027-01-15')])];
    h.past = [{ key: 'k', seriesId: 'Friday Sensual', occurrenceId: 'o', date: '2027-01-07', name: 'Friday Sensual', cancelled: false, cameIn: 38, ticketsSold: 40 }];
    mount(<OrgEventsScreen />);
    expect(text()).toContain('38 came in');
  });
  it('a running festival stays big', () => {
    h.series = [ev('Winter Fest', [night('2027-01-07', { end_date: '2027-01-09' })])];
    mount(<OrgEventsScreen />);
    expect(screen.getByTestId('oa-hero').textContent).toContain('TODAY');
  });
  it('load error: says so, with Try again', () => {
    h.error = true;
    mount(<OrgEventsScreen />);
    expect(screen.getByRole('button', { name: /try again/i })).toBeTruthy();
  });
  it('more than 100 events: every one has a row', () => {
    h.series = Array.from({ length: 120 }, (_, i) => ev(`Event ${i}`, [night('2027-02-01')]));
    mount(<OrgEventsScreen />);
    expect(screen.getAllByTestId('oa-coming')).toHaveLength(119);
  });
});

describe('draft screen', () => {
  it('not ready: Put it live opens the fix screen and sends nothing', () => {
    h.missing = [{ code: 'cover', section: 'details' }];
    mount(<OrgDraftScreen />);
    fireEvent.click(screen.getByTestId('oa-live'));
    expect(screen.getByTestId('where').textContent).toBe('/fix');
    expect(h.run).not.toHaveBeenCalled();
  });
  it('only the organiser page is unfinished: it is listed, and Put it live opens it', () => {
    h.profile = [{ area: 'organiser', organiserId: 'o1', fields: ['photo', 'city'] }];
    mount(<OrgDraftScreen />);
    expect(screen.getByTestId('oa-left').textContent).toContain('Finish your profile');
    fireEvent.click(screen.getByTestId('oa-live'));
    expect(screen.getByTestId('where').textContent).not.toContain('/events/s1');
    expect(h.run).not.toHaveBeenCalled();
  });
  it('ready: a second tap while sending sends nothing more', async () => {
    h.ready = true;
    let done: (v: boolean) => void = () => {};
    h.run.mockImplementation(() => new Promise<boolean>((r) => { done = r; }));
    mount(<OrgDraftScreen />);
    fireEvent.click(screen.getByTestId('oa-live'));
    fireEvent.click(screen.getByTestId('oa-live'));
    expect(h.run).toHaveBeenCalledTimes(1);
    await act(async () => done(true));
    expect(screen.getByTestId('where').textContent).toBe('/account/p3');
  });
  it('refused: stays, says why, and can be tried again', async () => {
    h.ready = true;
    h.run.mockResolvedValue(false);
    mount(<OrgDraftScreen />);
    await act(async () => { fireEvent.click(screen.getByTestId('oa-live')); });
    expect(screen.getByRole('alert').textContent).toBe('That did not work.');
    expect((screen.getByTestId('oa-live') as HTMLButtonElement).disabled).toBe(false);
  });
  it.each([['owner', true], ['manager', false]])('%s: Delete draft shown = %s', (role, shown) => {
    h.role = role as string;
    mount(<OrgDraftScreen />);
    expect(!!screen.queryByTestId('oa-delete')).toBe(shown);
  });
});
