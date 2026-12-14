// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { EventWorkspace } from '../../../events/eventModel';

const hoisted = vi.hoisted(() => ({ on: false }));
vi.mock('../../../shared/publicVenues', () => ({ useVenueOptions: () => ({ data: [{ id: 'v1', name: 'Club Uno', neighbourhood: 'Soho', city_name: 'London' }], isPending: false }) }));
vi.mock('../../../events/programmeSeriesApi', async (orig) => ({ ...((await orig()) as object), fetchOrganiserPages: async () => [{ id: 'a', name: 'Casa Bachata' }] }));
vi.mock('../ClassInvites', async (orig) => ({ ...((await orig()) as object), fetchUnclaimedTeachers: async () => [], listClassInvites: async () => [] }));
vi.mock('@/lib/londonDate', async (orig) => ({ ...((await orig()) as object), londonTodayKey: () => '2026-11-22' }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  const flags = new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchEventPage' ? hoisted.on : t[k as string]) });
  return { ...m, flags };
});
const rooms = vi.hoisted(() => ({ list: [] as { id: string; name: string }[] }));
vi.mock('../../data/sessions', async (orig) => ({ ...((await orig()) as object), useVenueRooms: () => ({ data: rooms.list }) }));
vi.mock('../../tickets/data', () => ({
  useSeriesTypes: () => ({ data: [], isSuccess: true, isError: false, refetch: () => {} }),
  useSummary: () => ({ data: { ok: true, types: [] }, isSuccess: true, isError: false, refetch: () => {} }),
}));
vi.mock('../../../events/eventsApi', async (orig) => ({ ...((await orig()) as object), useOrganiserHome: () => ({ data: { organisers: [{ role: 'owner', series: [{ id: 's1' }] }] } }) }));
vi.mock('../../../screens/CancelEventSheet', () => ({ useCancelReasons: () => ({ data: [{ key: 'no_reason', label: 'No reason' }], isError: false, refetch: () => undefined }) }));
import { EveryBody } from '../EveryBody';

const ws = () => ({
  series: { id: 's1', version: 7, format: 'recurring', name: 'Thursdays', lifecycle_status: 'live', recurrence_rule: { mode: 'weekly', interval: 1, weekdays: [4], end: { kind: 'none' } }, default_venue_id: 'v1', default_description: 'Old words', default_cover_image_url: null, default_ticket_url: null, passes: null, default_start_date: '2026-01-01', created_at: null },
  program: [{ day: { id: 'd1' }, sections: [{ section: { id: 's1', kind: 'class' }, items: [{ item: { id: 'early', type: 'class', title: 'Salsa basics', start_time: '19:30', end_time: '21:00', venue_room_id: 'r2' } }] }] }],
  gallery: [], musicStyles: ['Bachata', 'Sensual'], organiserIds: ['a'], endedOn: null, dates: [{ id: 'a', occurrence_date: '2026-11-26', lifecycle_status: 'scheduled', version: 1, has_override: false, override_keys: [], session_overrides_count: 0, added_sessions_count: 0, materialised_start_utc: null }],
}) as unknown as EventWorkspace;
const mount = (saveNow = vi.fn(async () => ({ ok: true, error: null }))) => {
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter><EveryBody ws={ws()} day="Thursday" saveNow={saveNow as never} /></MemoryRouter></QueryClientProvider>);
  return saveNow;
};
afterEach(() => { cleanup(); hoisted.on = false; });


describe('Every tab timeline room names (flag on)', () => {
  it('shows the room name when the venue has 2 rooms', async () => {
    hoisted.on = true; rooms.list = [{ id: 'r1', name: 'Main room' }, { id: 'r2', name: 'Studio' }];
    mount();
    expect((await screen.findByTestId('nn-block-0')).textContent).toContain('to 9pm \u00b7 Studio');
  });
  it('shows no room name when the venue has 1 room', () => {
    hoisted.on = true; rooms.list = [{ id: 'r2', name: 'Studio' }];
    mount();
    expect(screen.getByTestId('nn-block-0').textContent).not.toContain('Studio');
  });
});
