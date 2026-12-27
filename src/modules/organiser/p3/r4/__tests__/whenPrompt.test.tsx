// @vitest-environment jsdom
/** "When is your next one?" on Home and My events: every home and events state of prototype/when-is-it/screens/public-home/cases.json. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc, from: vi.fn(), storage: { from: vi.fn() } } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/hooks/useIsAdmin', () => ({ useIsAdmin: () => ({ isAdmin: false }) }));
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ data: undefined }) }));
vi.mock('../../data/useP3RefLink', () => ({ useP3RefLink: () => (l: string) => l }));
vi.mock('../../dash/pastNights', () => ({ fetchDoorNight: vi.fn(async () => null) }));
vi.mock('@/modules/organiser/shared/profileProgress', () => ({ PROFILE_WIZARD_PATH: '/x', useProfileProgress: () => ({ data: undefined }) }));
vi.mock('../../tickets/data', () => ({ organiserOfSeries: () => null, useStripe: () => ({ query: { isSuccess: true, isPending: false, data: null } }) }));

import cases from '../../../../../../prototype/when-is-it/screens/public-home/cases.json';
import { rawWorkspace } from '../../../events/__tests__/fixtures';
import { rowOf, type HomeSeriesRow } from '../../data/home';
import { R4_NO_JOBS } from '../useR4Jobs';
import { R4HomeMatch } from '../R4HomeMatch';
import { R4EventsMatch } from '../R4EventsMatch';

const TODAY = '2026-12-27';
const series = (id: string, name: string, dates: string[], o: Record<string, unknown> = {}) => rowOf({
  id, name, slug: id, format: 'recurring', category: 'party', lifecycle_status: 'live', default_local_start_time: '21:00', default_cover_image_url: null,
  created_at: `${TODAY}T10:00:00Z`, upcoming_count: dates.length, cancelled_upcoming_count: 0, latest_decision: null,
  next_dates: dates.map((d) => ({ occurrence_id: `o-${d}`, occurrence_date: d, lifecycle_status: 'scheduled', materialised_start_utc: `${d}T21:00:00Z`, has_own_changes: false })),
  ...o,
} as unknown as HomeSeriesRow, TODAY);
const social = series('soc', 'Example Saturday Social', []);
const friday = series('fri', 'Example Friday Class', []);
const busy = series('busy', 'Example Sunday Class', ['2027-01-03']);
const cancelledOnly = series('soc', 'Example Saturday Social', [], {
  cancelled_upcoming_count: 1,
  next_dates: [{ occurrence_id: 'o-c', occurrence_date: '2027-01-02', lifecycle_status: 'cancelled', materialised_start_utc: null, has_own_changes: false }],
});
type Row = ReturnType<typeof series>;
const ROWS: Record<string, Row[]> = {
  'home-empty': [friday], 'home-one': [social], 'home-many': [busy, social], 'home-past': [social], 'home-cancelled': [cancelledOnly],
  'events-none': [social], 'events-many': [busy, social],
};
const show = (screenName: 'home' | 'events', rows: Row[], role = 'owner') => {
  const c = { loading: false, error: false, noPage: false, retry: () => {}, page: { id: 'o1', role, series: rows.map((r) => ({ id: r.id })) }, rows, today: TODAY, eventId: null, event: null, choose: () => {} } as never;
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter>
      {screenName === 'home' ? <R4HomeMatch c={c} clock="before" last={null} jobs={R4_NO_JOBS} /> : <R4EventsMatch c={c} redirect={{ loading: false, to: null }} confirmation={null} />}
    </MemoryRouter></QueryClientProvider>,
  );
};
const text = () => document.body.textContent ?? '';
let failRead = false;
beforeEach(() => {
  failRead = false;
  sessionStorage.clear();
  rpc.mockReset();
  rpc.mockImplementation(async (fn: string, a: { p_series_id?: string }) => (fn === 'admin_event_workspace_p5'
    ? failRead ? { data: null, error: { message: 'Failed to fetch' } } : { data: rawWorkspace({ id: a.p_series_id, format: 'recurring', lifecycle_status: 'live', recurrence_rule: null, version: 1 }, []), error: null }
    : { data: null, error: null }));
});
afterEach(cleanup);

describe('every drawn state', () => {
  it.each((cases as { id: string; taps?: string[]; shows: string[] }[]).filter((c) => !c.id.startsWith('pub-')))('$id', async (c) => {
    show(c.id.startsWith('home') ? 'home' : 'events', ROWS[c.id]);
    for (const t of c.taps ?? []) fireEvent.click(screen.getByText(t));
    for (const w of c.shows) await waitFor(() => expect(text()).toContain(w), { timeout: 5000 });
  }, 15000);
});

describe('who and what gets the prompt', () => {
  const none = (rows: Row[], role?: string) => { show('home', rows, role); expect(screen.queryByTestId('home-when-prompt')).toBeNull(); };
  it('a coming date: no prompt', () => none([busy]));
  it('a team member who cannot change dates: no prompt', () => none([social], 'contributor'));
  it.each(['draft', 'paused', 'ended'])('%s: no prompt', (lifecycle_status) => none([series('x', 'X', [], { lifecycle_status })]));
  it.each(['one_off', 'course', 'festival'])('a finished %s: no prompt', (format) => none([series('x', 'X', [], { format })]));
});

describe('the sheet', () => {
  it('the event cannot be read: says so with Try again, never a half-drawn sheet', async () => {
    failRead = true;
    show('home', [social]);
    fireEvent.click(screen.getByTestId('home-when-open'));
    await screen.findByText('We could not load your dates.', undefined, { timeout: 5000 });
    expect(screen.queryByText('Every week')).toBeNull();
    failRead = false;
    fireEvent.click(screen.getByText('Try again'));
    await screen.findByText('Every week');
  }, 15000);
  it('back from signing in: the sheet opens again with the choices kept', async () => {
    const choices = { ans: 'month', wd: 6, nths: [2], off: [], added: [], first: '2027-01-02' };
    sessionStorage.setItem('whenIsIt:soc', JSON.stringify({ choices, signIn: true }));
    show('home', [social]);
    const month = await screen.findByText('Every month', undefined, { timeout: 5000 });
    expect(month.closest('button')?.getAttribute('aria-pressed')).toBe('true');
  }, 15000);
});
