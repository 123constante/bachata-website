// @vitest-environment jsdom
/**
 * Page-details brief, job 2, Part C: the event name on Home is tappable (small arrow, 44 px) and opens that
 * event (P3_PATHS.event, the path "Open this event" uses). Match home: in the kicker or the big title, by hero;
 * V2 home: in the kicker. The details row sits below the hero (its own suite covers what it shows).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { R4_NO_JOBS } from '../useR4Jobs';

const stripe = vi.hoisted(() => ({ row: { charges_enabled: true, details_submitted: true, payouts_enabled: true } as unknown }));
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ data: undefined }) }));
vi.mock('../../data/useP3RefLink', () => ({ useP3RefLink: () => (l: string) => l }));
vi.mock('../../dash/pastNights', () => ({ fetchDoorNight: vi.fn(async () => ({ result: 'error' })) }));
vi.mock('@/modules/organiser/shared/profileProgress', () => ({ PROFILE_WIZARD_PATH: '/account/o/complete', useProfileProgress: () => ({ data: { publishReady: true, requiredLeft: 0 } }) }));
vi.mock('../../tickets/data', () => ({ organiserOfSeries: () => null, useStripe: () => ({ query: { isSuccess: true, isPending: false, data: stripe.row } }) }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<typeof import('@/lib/featureFlags')>();
  const on = new Set(['organiserTicketing', 'organiserHomeV2', 'organiserMatchHome', 'stripeNudgeV2']);
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (on.has(String(k)) ? true : k === 'organiserMatchStates' || k === 'organiserDraftV2' ? false : (t as Record<string | symbol, unknown>)[k]) }) };
});
import { R4HomeMatch } from '../R4HomeMatch';
import { R4HomeV2 } from '../R4HomeV2';
import { P3_PATHS } from '../../shell/paths';

const row = (id: string, date: string | null, extra = {}) => ({
  id, name: `Ev ${id}`, lifecycle: 'live', status: { key: 'live', past: false, label: 'Live' }, next: date ? { date, status: 'scheduled' } : null,
  nextTime: '9pm', nextStart: '21:00', publicEventRef: id, cover: 'x', ...extra,
});
const choice = (rows: unknown[]) => ({
  loading: false, error: false, noPage: false, retry: vi.fn(), rows, today: '2026-12-11', eventId: null, event: null, choose: () => {},
  page: { id: 'o1', role: 'owner', series: [] },
}) as never;
const last = { seriesId: 'z', name: 'Friday Social', cameIn: 31, sold: 40 };
function Where() { return <span data-testid="where">{useLocation().pathname}</span>; }
type Home = 'match' | 'v2';
const show = (h: Home, c: never, clock: 'before' | 'night' | 'after', l: typeof last | null = null) => render(
  <QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={['/home']}><Routes>
    <Route path="/home" element={h === 'match' ? <R4HomeMatch c={c} clock={clock} last={l} jobs={R4_NO_JOBS} /> : <R4HomeV2 c={c} clock={clock} last={l} />} />
    <Route path="*" element={<Where />} />
  </Routes></MemoryRouter></QueryClientProvider>,
);
afterEach(cleanup);

describe('the event name opens that event', () => {
  it.each<[string, Home, unknown[], 'before' | 'night' | 'after', typeof last | null, 'r4-home-kicker' | 'r4-home-title', string]>([
    ['match, selling: the kicker (the date is the big title)', 'match', [row('a', '2026-12-26')], 'before', null, 'r4-home-kicker', 'a'],
    ['match, tonight: the kicker', 'match', [row('a', '2026-12-11')], 'night', null, 'r4-home-kicker', 'a'],
    ['match, after: the kicker names last night', 'match', [row('a', '2026-12-18')], 'after', last, 'r4-home-kicker', 'z'],
    ['match, draft (go-live hero): the kicker', 'match', [row('d', '2026-12-26', { lifecycle: 'draft' })], 'before', null, 'r4-home-kicker', 'd'],
    ['v2, selling: the kicker', 'v2', [row('a', '2026-12-26')], 'before', null, 'r4-home-kicker', 'a'],
    ['v2, tonight: the kicker', 'v2', [row('a', '2026-12-11')], 'night', null, 'r4-home-kicker', 'a'],
    ['v2, after: the kicker names last night', 'v2', [row('a', '2026-12-18')], 'after', last, 'r4-home-kicker', 'z'],
  ])('%s', (_n, h, rows, clock, l, where, id) => {
    show(h, choice(rows), clock, l);
    const link = screen.getAllByTestId('r4-home-event-link');
    expect(link).toHaveLength(1);
    expect(screen.getByTestId(where).contains(link[0])).toBe(true);
    // A small arrow, and a tap height of at least 44 px.
    expect(link[0].querySelector('svg[aria-hidden="true"]')).toBeTruthy();
    expect(parseInt(link[0].style.minHeight, 10)).toBeGreaterThanOrEqual(44);
    fireEvent.click(link[0]);
    expect(screen.getByTestId('where').textContent).toBe(P3_PATHS.event(id));
  });

  it.each<[string, Home]>([['match', 'match'], ['v2', 'v2']])('%s, no events: no name, no link', (_n, h) => {
    show(h, choice([]), 'before');
    expect(screen.queryByTestId('r4-home-event-link')).toBeNull();
  });

  it('match: every control the hero had is still there (primary, All events)', () => {
    show('match', choice([row('a', '2026-12-26')]), 'before');
    expect(screen.getByTestId('r4-home-primary').textContent).toBe('Share this event');
    expect(screen.getByTestId('r4-home-all-events')).toBeTruthy();
    expect(screen.getByTestId('r4-home-title').textContent).toBe('Sat 26 Dec');
    expect(screen.getByTestId('r4-home-kicker').textContent).toBe('Next event \u00b7 Ev a');
  });
});
