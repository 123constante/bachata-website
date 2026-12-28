// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { SHAPES } from './wsFixtures';
import { heldRefusal } from '../../onboarding/gateRule';
import { closeGate, getGate, subscribeGate } from '../../onboarding/gate';
import { KEPT_BACK_STATE, keptDraft } from '../../onboarding/keptDraft';

/*
 * keptVenuePick (P536, brief organiser-lost-save): a first event's Details, "Change venue", a venue picked, Save
 * refused with onboarding_incomplete (contact_confirm). The gate sheet opens. Closed, or completed and "Back to your
 * event", the picked venue is still the one on screen. Red on main: the v2 editor's event page (organiserEditorV2,
 * weekly and one-off events) never passed the kept edit on to Details, so the venue came back as the stored one.
 */

const rpc = vi.hoisted(() => vi.fn());
/** The venue check (organiser_venue_change_check_v1) answers "nobody holds a place, no flyer is hidden": the save under test goes straight on. */
vi.mock('@/modules/organiser/p3/data/venueChange', async (orig) => ({
  ...(await orig<object>()), checkVenuePeople: async () => ({ holders: 0, guestList: 0, holdersAll: 0, ownVenueDates: 0 }), fetchHiddenFlyer: async () => null,
}));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc, auth: {}, from: vi.fn() } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/lib/londonDate', async (orig) => ({ ...(await orig<typeof import('@/lib/londonDate')>()), londonTodayKey: () => '2026-10-25' }));
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ isPending: true, data: undefined }) }));
vi.mock('@/lib/city-canonical', () => ({ resolveCanonicalCity: async () => ({ cityId: 'city-9' }) }));
const VENUES = [
  { id: 'v1', name: 'Old Hall', neighbourhood: null, city_name: 'London', address: null, postcode: null },
  { id: 'v2', name: 'New Club', neighbourhood: null, city_name: 'London', address: null, postcode: null },
];
vi.mock('../../../shared/publicVenues', async (orig) => ({
  ...(await orig<typeof import('../../../shared/publicVenues')>()),
  useVenueOptions: () => ({ isPending: false, isError: false, data: VENUES }),
}));
vi.mock('../../v2/EditorV2', () => ({ EditorV2: () => <p data-testid="editor-v2" /> }));

import { DetailsScreen } from '../DetailsScreen';
import { R4EditorGate } from '../../v2/EditorGate';
import { pickVenue } from '../../__tests__/pickVenue';

// the refusal the walk met: missing contact_confirm only
const ONBOARDING = { code: 'P0001', ...heldRefusal('o1'), details: JSON.stringify({ organiser_id: 'o1', missing: ['contact_confirm'] }) };
const OTHER = { code: 'P0001', message: 'permission_denied' };
let sends: unknown[] = [];
let answer: 'onboarding' | 'other' | 'ok' = 'onboarding';
let unsub: () => void = () => {};
beforeEach(() => {
  sends = [];
  window.sessionStorage.clear();
  unsub = subscribeGate(() => {});
  rpc.mockImplementation(async (name: string, args: Record<string, unknown>) => {
    if (name === 'admin_event_workspace_p5') return { data: SHAPES.oneoff, error: null };
    if (name === 'series_command_p5') {
      sends.push(args.p_envelope);
      if (answer === 'ok') return { data: { ok: true, new_version: 8, data: {} }, error: null };
      return { data: null, error: answer === 'onboarding' ? ONBOARDING : OTHER };
    }
    return { data: [], error: null };
  });
});
afterEach(() => { cleanup(); closeGate(); unsub(); answer = 'onboarding'; });

function show(path: string, state: unknown = null) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter([
    { path: '/account/p3/events/:seriesId', element: <R4EditorGate fallback={<p data-testid="fallback" />} /> },
    { path: '/account/p3/events/:seriesId/details', element: <DetailsScreen /> },
  ], { initialEntries: [{ pathname: path, state }] });
  render(<QueryClientProvider client={qc}><RouterProvider router={router} /></QueryClientProvider>);
  return router;
}
const place = () => screen.getByTestId('p3-d-place').textContent;

async function pickNewClubAndSave() {
  show('/account/p3/events/ser-1/details');
  await screen.findByTestId('p3-d-place');
  expect(place()).toBe('Old Hall');
  fireEvent.click(screen.getByTestId('p3-d-pick-place'));
  await pickVenue('New Club');
  await waitFor(() => expect(screen.queryByTestId('venue-find')).toBeNull());
  expect(place()).toBe('New Club');
  await waitFor(() => expect((screen.getByTestId('p3-save') as HTMLButtonElement).disabled).toBe(false));
  await act(async () => { fireEvent.click(screen.getByTestId('p3-save')); });
  await waitFor(() => expect(sends).toHaveLength(1));
}

describe('P536: the picked venue survives the onboarding gate', () => {
  it('gate closed without completing: the picked venue is still on screen, no error line', async () => {
    await pickNewClubAndSave();
    expect(getGate()).toMatchObject({ missing: ['contact_confirm'] });
    closeGate();
    expect(place()).toBe('New Club');
    expect(screen.queryByTestId('p3-save-error')).toBeNull();
  });

  it('RED ON MAIN: gate completed, "Back to your event" on the v2 event page: Details again with the picked venue', async () => {
    await pickNewClubAndSave();
    expect(keptDraft('ser-1')).toMatchObject({ screen: 'details', draft: { venueId: 'v2' } });
    cleanup();
    closeGate();
    answer = 'ok';
    const router = show('/account/p3/events/ser-1', KEPT_BACK_STATE);
    await waitFor(() => expect(router.state.location.pathname).toBe('/account/p3/events/ser-1/details'));
    await screen.findByTestId('p3-details-kept');
    expect(place()).toBe('New Club');
    // nothing is sent until the person taps Save
    expect(sends).toHaveLength(1);
  });

  it('a plain visit to the v2 event page leaves a kept edit alone (no forward)', async () => {
    await pickNewClubAndSave();
    cleanup();
    closeGate();
    show('/account/p3/events/ser-1');
    await screen.findByTestId('editor-v2');
    expect(keptDraft('ser-1')?.screen).toBe('details');
  });

  it('a refusal that is not onboarding: the error line as today, no gate, nothing kept, the pick stays', async () => {
    answer = 'other';
    await pickNewClubAndSave();
    expect(await screen.findByTestId('p3-save-error')).toBeTruthy();
    expect(getGate()).toBeNull();
    expect(keptDraft('ser-1')).toBeNull();
    expect(place()).toBe('New Club');
  });
});
