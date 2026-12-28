// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { SHAPES, occ, wsRaw } from './wsFixtures';

/*
 * The plain save of the two one-form screens (Details, Edit night) with a new venue: who holds a place is asked before
 * anything is sent, and a slow batch is sent once. Real screens and real send path, the RPC client answered here.
 */
const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc, auth: {}, from: vi.fn() } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/lib/londonDate', async (orig) => ({
  ...(await orig<typeof import('@/lib/londonDate')>()), londonTodayKey: () => '2026-10-25', londonWallClockNowIso: () => '2026-10-25T12:00:00',
}));
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ isPending: true, data: undefined }) }));
vi.mock('../../r4/EventChoice', () => ({ useEventChoice: () => ({ rows: [], page: null, today: '2026-10-25' }) }));
vi.mock('@/lib/city-canonical', () => ({ resolveCanonicalCity: async () => ({ cityId: 'city-9' }) }));
vi.mock('../../../shared/selfServeApi', async (orig) => ({ ...(await orig<object>()), fetchDateDetailBatched: async () => ({ venueOverride: 'v3' }) }));
vi.mock('../../../shared/publicVenues', async (orig) => ({
  ...(await orig<typeof import('../../../shared/publicVenues')>()),
  useVenueOptions: () => ({ isPending: false, isError: false, data: [
    { id: 'v1', name: 'Old Hall', neighbourhood: null, city_name: 'London', address: null, postcode: null },
    { id: 'v2', name: 'New Club', neighbourhood: null, city_name: 'London', address: null, postcode: null },
  ] }),
}));

import { DetailsScreen } from '../DetailsScreen';
import { R4EditNight } from '../../r4/R4EditNight';
import { pickVenue } from '../../__tests__/pickVenue';

type Raw = Record<string, unknown>;
const WITH_OWN = wsRaw({}, [], [occ('2026-10-30'), occ('2026-11-06', 'scheduled', { has_override: true, override_keys: ['venue_id'] })]);
let raw: Raw;
let ownDates: number;
let batch: () => Promise<unknown>;
const sent = (fn: string) => rpc.mock.calls.filter((c) => c[0] === fn);

beforeEach(() => {
  raw = SHAPES.oneoff; ownDates = 0;
  batch = async () => ({ data: null, error: { message: 'x' } });
  window.sessionStorage.clear();
  rpc.mockReset().mockImplementation(async (fn: string) => {
    if (fn === 'admin_event_workspace_p5') return { data: raw, error: null };
    if (fn === 'organiser_venue_change_check_v1') return { data: { ok: true, holders: 4, guest_list: 0, holders_all: 4, own_venue_dates: ownDates, flyer_url: null, flyer_hidden: false }, error: null };
    if (fn === 'series_command_p5') return { data: { ok: true, new_version: 8, data: {} }, error: null };
    // fewer than two coming dates to choose from: "Which dates?" goes on to the plain save
    if (fn === 'series_scope_change_preview_v1') return { data: { dates: [], totals: { dates: 1, applied: 1, kept: 0, curated_but_inherits: 0 } }, error: null };
    if (fn === 'event_command_batch_p5') return batch();
    return { data: [], error: null };
  });
});
afterEach(cleanup);

const SCREENS = [
  { name: 'Details', element: <DetailsScreen />, place: 'p3-d-pick-place', save: 'p3-save' },
  { name: 'Edit night', element: <R4EditNight />, place: 'r4-edit-place', save: 'r4-edit-save' },
];

describe.each(SCREENS)('$name: the plain save of a new venue', ({ element, place, save }) => {
  const button = () => screen.getByTestId(save) as HTMLButtonElement;
  const pickAndSave = async () => {
    const router = createMemoryRouter([{ path: '/account/p3/events/:seriesId/form', element }, { path: '*', element: <p data-testid="left" /> }], { initialEntries: ['/account/p3/events/ser-1/form'] });
    render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><RouterProvider router={router} /></QueryClientProvider>);
    fireEvent.click(await screen.findByTestId(place));
    await pickVenue('New Club');
    await waitFor(() => expect(button().disabled).toBe(false));
    await act(async () => { fireEvent.click(button()); });
  };

  it('asks who has a place first; nothing is sent until "Change the venue"', async () => {
    await pickAndSave();
    expect((await screen.findByTestId('venue-confirm-people')).textContent).toContain('4 people have a place.');
    expect(sent('series_command_p5')).toHaveLength(0);
    fireEvent.click(screen.getByTestId('venue-confirm-yes'));
    await waitFor(() => expect(sent('series_command_p5')).toHaveLength(1));
    const { command } = (sent('series_command_p5')[0][1] as { p_envelope: { command: Raw } }).p_envelope;
    expect(command).toMatchObject({ acknowledge_people: true, payload: { default_venue_id: 'v2' } });
    expect(command.payload).not.toHaveProperty('acknowledge_people');
  });

  it('"Keep Old Hall" from "Which dates?" closes both sheets, puts the venue back and sends nothing', async () => {
    raw = WITH_OWN;
    const answers = rpc.getMockImplementation()!;
    rpc.mockImplementation(async (fn: string) => (fn === 'series_scope_change_preview_v1'
      ? { data: { dates: [], totals: { dates: 2, applied: 2, kept: 0, curated_but_inherits: 0 } }, error: null }
      : answers(fn)));
    await pickAndSave();
    fireEvent.click(await screen.findByTestId('p3-scope-all'));
    fireEvent.click(await screen.findByTestId('venue-confirm-keep'));
    await waitFor(() => expect(screen.queryByTestId('p3-scope-ready')).toBeNull());
    expect(screen.queryByTestId('venue-confirm')).toBeNull();
    expect(screen.getByTestId(place).textContent).toContain('Old Hall');
    expect(sent('series_command_p5')).toHaveLength(0);
    expect(sent('event_command_batch_p5')).toHaveLength(0);
  });

  it('there is no Undo here, so the sheet does not offer one', async () => {
    await pickAndSave();
    const words = (await screen.findByTestId('venue-confirm')).textContent;
    expect(words).toContain('The email goes 10 minutes after you save.');
    expect(words).not.toContain('Undo');
  });

  it('while the event and its own-venue dates are being saved a second tap sends nothing; a refusal opens Save again', async () => {
    raw = WITH_OWN; ownDates = 1;
    let land: (v: unknown) => void = () => undefined;
    batch = () => new Promise((r) => { land = r; });
    await pickAndSave();
    fireEvent.click(await screen.findByRole('checkbox'));
    fireEvent.click(screen.getByTestId('every-venue-yes'));
    await waitFor(() => expect(sent('event_command_batch_p5')).toHaveLength(1));
    const items = (sent('event_command_batch_p5')[0][1] as { p_items: { envelope: { command: Raw } }[] }).p_items;
    expect(items.map((x) => x.envelope.command.acknowledge_people)).toEqual([true, true]);
    const asked = sent('organiser_venue_change_check_v1').length;
    await waitFor(() => expect(button().disabled).toBe(true));
    await act(async () => { fireEvent.click(button()); });
    expect(sent('organiser_venue_change_check_v1')).toHaveLength(asked);
    expect(sent('event_command_batch_p5')).toHaveLength(1);
    await act(async () => { land({ data: null, error: { message: 'x' } }); });
    await waitFor(() => expect(button().disabled).toBe(false));
  });
});
