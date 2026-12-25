// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const fl = vi.hoisted(() => ({ organiserLookNight: false, organiserRaffleLive: true }));
vi.mock('@/lib/featureFlags', () => ({ flags: fl }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
const hq = vi.hoisted(() => ({ v: {} as Record<string, unknown> }));
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => hq.v }));
vi.mock('@tanstack/react-query', async (orig) => ({ ...(await orig<typeof import('@tanstack/react-query')>()), useQuery: () => hq.v }));
vi.mock('../../screens/EventPage', () => ({ WorkspaceGate: ({ children }: { children: (ws: unknown) => unknown }) => children({ series: { id: 's2', name: 'Sunday Social' }, dates: [] }) }));
vi.mock('../../events/raffle/RaffleParts', () => ({
  ComingSoonRaffle: () => null, SeriesSwitchCard: () => null, rowFor: () => null,
  useRaffleNights: (id: string) => ({ isPending: false, isError: false, data: { kind: 'refused', id }, refetch: () => undefined }),
}));
vi.mock('../../events/raffle/RaffleSheet', () => ({ RaffleSheet: () => null }));
import { EventChoiceProvider } from '../EventChoice';
import { R4Raffle } from '../R4Raffle';

const series = (id: string, name: string, date: string) => ({
  id, name, slug: id, format: 'social', category: 'social', lifecycle_status: 'live', default_local_start_time: '20:00', default_cover_image_url: null,
  created_at: '2026-12-01T10:00:00Z', default_venue_name: 'The Studio', upcoming_count: 1, cancelled_upcoming_count: 0, latest_decision: null,
  next_dates: [{ occurrence_id: `${id}-d`, occurrence_date: date, lifecycle_status: 'scheduled', materialised_start_utc: `${date}T20:00:00`, has_own_changes: false }],
});
const page = (id: string, name: string, s: unknown) => ({ id, name, role: 'owner', series: [s] });
const one = page('a', 'Aaa', series('s2', 'Sunday Social', '2026-12-13'));
const two = [page('a', 'Aaa', series('s1', 'Friday Social', '2026-12-11')), page('b', 'Bbb', series('s2', 'Sunday Social', '2026-12-13'))];
const loaded = (organisers: unknown[]) => ({ data: { today: '2026-12-10', organisers }, isPending: false, isError: false, refetch: () => undefined });

const show = () => render(<MemoryRouter><EventChoiceProvider><R4Raffle /></EventChoiceProvider></MemoryRouter>);
afterEach(() => { cleanup(); fl.organiserLookNight = false; });

describe.each([['old look', false], ['Timeline look', true]])('Raffle screen opened by link: %s', (_n, look) => {
  // The first page by name is the selected one, so with two pages the event is on the other.
  it.each([['one page', [one]], ['two pages, event on the unselected one', two]])('%s: shows its night', (_c, organisers) => {
    fl.organiserLookNight = look;
    hq.v = loaded(organisers);
    show();
    expect(screen.queryByTestId('r4-raffle-nonight')).toBeNull();
    expect(screen.getByTestId('r4-raffle-noaccess')).toBeTruthy(); // drawn only when a night was found
    if (!look) expect(screen.getByTestId('r4-raffle-when').textContent).toContain('13');
  });
  it('home still loading: loading, never "no event"', () => {
    fl.organiserLookNight = look;
    hq.v = { data: undefined, isPending: true, isError: false, refetch: () => undefined };
    show();
    expect(screen.getByTestId('r4-raffle-loading')).toBeTruthy();
    expect(screen.queryByTestId('r4-raffle-nonight')).toBeNull();
  });
});
