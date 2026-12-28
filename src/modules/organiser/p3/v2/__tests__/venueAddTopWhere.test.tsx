// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { EventWorkspace } from '../../../events/eventModel';
import type { WorkspaceDate } from '../../../shared/seriesModel';

const net = vi.hoisted(() => ({ pending: false, error: false, addProps: null as null | Record<string, unknown>, detail: vi.fn(), nearbyId: 'near1' }));
// Prod-shaped rows: an apostrophe name and a null city.
const VENUES = [
  { id: 'v1', name: 'Club Uno', neighbourhood: 'Soho', city_name: 'London', address: null, postcode: null },
  { id: 'v2', name: "O'Neill's Bar", neighbourhood: null, city_name: null, address: null, postcode: null },
  { id: 'v3', name: 'Bar Tres', neighbourhood: null, city_name: 'Bristol', address: null, postcode: null },
];
/** The venue check (organiser_venue_change_check_v1) answers "nobody holds a place, no flyer is hidden": the save under test goes straight on. */
vi.mock('@/modules/organiser/p3/data/venueChange', async (orig) => ({
  ...(await orig<object>()), checkVenuePeople: async () => ({ holders: 0, guestList: 0, holdersAll: 0, ownVenueDates: 0 }), fetchHiddenFlyer: async () => null,
}));
vi.mock('../../../shared/publicVenues', async (orig) => ({
  ...(await orig<typeof import('../../../shared/publicVenues')>()),
  useVenueOptions: () => (net.pending ? { data: undefined, isPending: true, isError: false }
    : net.error ? { data: undefined, isPending: false, isError: true } : { data: VENUES, isPending: false, isError: false }),
}));
// The add sheet and the night page's finder (VenueFlow) are covered by their own tests; here one stub records the props and fires each pick.
const stub = vi.hoisted(() => ({ Add: null as unknown as (p: never) => JSX.Element }));
vi.mock('../../../shared/VenueFlow', () => ({ VenueFix: () => null, VenueFlow: (p: never) => stub.Add(p) }));
vi.mock('../../../shared/VenueAddSheet', () => ({ VenueAddSheet: (p: never) => stub.Add(p) }));
stub.Add = ((p: Record<string, (v: unknown) => void> & { initialQuery?: string }) => {
    net.addProps = p;
    return (
      <div data-testid="venue-add-stub" data-q={p.initialQuery}>
        <button type="button" onClick={() => p.onClose(undefined)}>close</button>
        <button type="button" onClick={() => p.onPickNew({ id: 'new1', name: 'Salsa Bar', city_name: 'Leeds' })}>new</button>
        {/* PROD shape: organiser_create_venue_v1 nearby rows carry no city, so NearbyVenue.city_name is always null. */}
        <button type="button" onClick={() => p.onPickNearby({ id: net.nearbyId, name: 'Near', address: null, postcode: null, city_name: null, distance_m: 20 })}>nearby</button>
        <button type="button" onClick={() => p.onPickListed(VENUES[1])}>listed</button>
        <button type="button" onClick={() => p.onPickNew({ id: 'v1', name: 'Club Uno', city_name: 'London' })}>same</button>
      </div>
    );
}) as unknown as typeof stub.Add;
vi.mock('../../../shared/createCity', () => ({ resolveCreateCityId: async ({ venueCityName }: { venueCityName: string }) => `city-${venueCityName}` }));
vi.mock('../../../shared/selfServeApi', () => ({ dateDetailQueryKey: (id: string) => ['d', id], fetchDateDetail: (id: string) => net.detail(id), fetchCancellationReasons: async () => [], occurrenceProgrammeQueryKey: (id: string) => ['p', id], fetchOccurrenceProgramme: () => new Promise(() => undefined) }));
vi.mock('../../tickets/data', async (orig) => ({ ...((await orig()) as object), useSeriesTypes: () => ({ data: [] }) }));
const shell = vi.hoisted(() => ({ on: false }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchEventPage' ? shell.on : t[k as string]) }) };
});
vi.mock('../../../shared/venueAdd', async (orig) => ({ ...((await orig()) as object), lookupSearch: async () => ({ ok: true, value: [{ name: 'Map Place', street: '1 St', city: 'Leeds', postcode: 'LS1 1AA', lat: 1, lng: 1 }], reason: '' }) }));
vi.mock('@/lib/londonDate', async (orig) => ({ ...((await orig()) as object), londonTodayKey: () => '2026-11-22' }));

import { WhereSheet, type SheetMode } from '../WhereSheet';
import { MemoryRouter } from 'react-router-dom';
import { NightBody } from '../NightBody';
import { EveryBody } from '../EveryBody';
import { setVenueSaveInFlight } from '../../../shared/venueAdd';

const flag = (on: boolean) => { vi.stubEnv('VITE_ENABLE_VENUE_ADD', 'true'); vi.stubEnv('VITE_ENABLE_VENUE_ADD_TOP', on ? 'true' : 'false'); };
beforeEach(() => { net.pending = false; net.error = false; net.addProps = null; net.nearbyId = 'near1'; net.detail.mockReset().mockResolvedValue({ venueId: 'v1', venueOverride: null }); });
afterEach(() => { cleanup(); setVenueSaveInFlight(false); vi.unstubAllEnvs(); });

const sheet = (mode: SheetMode, over: { current?: string | null; result?: unknown } = {}) => {
  const onSave = vi.fn(async () => over.result); const onClose = vi.fn();
  render(<WhereSheet current={over.current === undefined ? 'v1' : over.current} mode={mode} dateWords="Thursday 26 November" onSave={onSave} onClose={onClose} />);
  return { onSave, onClose };
};
const search = () => screen.getByLabelText('Search for a venue') as HTMLInputElement;
const type = (v: string) => fireEvent.change(search(), { target: { value: v } });
const before = (a: Element, b: Element) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

type Case = { name: string; term: string; error?: boolean; saving?: boolean; words: string };
const CASES: Case[] = [
  { name: 'empty search', term: '', words: '+ Add a new venue' },
  { name: 'matches', term: 'club', words: '+ Add a new venue' },
  { name: 'no match', term: '  Salsa Bar Leeds ', words: '+ Add Salsa Bar Leeds' },
  { name: 'venues error', term: '', error: true, words: '+ Add a new venue' },
  { name: 'save in flight', term: '', saving: true, words: 'Saving your last venue…' },
];

describe.each([false, true])('edit-event WhereSheet, top flag %s', (on) => {
  describe.each<SheetMode>(['night', 'usual'])('mode %s', (mode) => {
    it.each(CASES)('$name', (c) => {
      flag(on);
      net.error = !!c.error;
      sheet(mode);
      if (c.term) type(c.term);
      if (c.saving) act(() => setVenueSaveInFlight(true));
      const btn = screen.queryByTestId('where-add') as HTMLButtonElement | null;
      if (!on) {
        expect(btn).toBeNull();
        if (!c.error) {
          const soon = screen.getByTestId('where-add-soon') as HTMLButtonElement;
          expect(soon.disabled).toBe(true);
          expect(soon.textContent).toBe('Adding venues: coming soon');
        }
        expect(screen.queryByTestId('where-none')).toBeNull();
        return;
      }
      expect(btn).toBeTruthy();
      expect(btn!.textContent).toBe(c.words);
      expect(btn!.disabled).toBe(!!c.saving);
      expect(before(search(), btn!)).toBe(true);
      expect(screen.queryByTestId('where-add-soon')).toBeNull();
      const rows = screen.queryByTestId('where-rows');
      if (c.error) expect(rows).toBeNull();
      else expect(before(btn!, rows!)).toBe(true);
      if (c.name === 'no match') {
        expect(screen.getByTestId('where-none').textContent).toBe('No venue called Salsa Bar Leeds.');
        expect(screen.queryByText('No venue matches that name.')).toBeNull();
      } else expect(screen.queryByTestId('where-none')).toBeNull();
    });
  });
});

describe('edit-event WhereSheet, flag on', () => {
  it('loading: no add button yet', () => {
    flag(true); net.pending = true; sheet('night');
    expect(screen.queryByTestId('where-add')).toBeNull();
  });
  it('venue add off: top flag alone changes nothing', () => {
    vi.stubEnv('VITE_ENABLE_VENUE_ADD', 'false'); vi.stubEnv('VITE_ENABLE_VENUE_ADD_TOP', 'true');
    sheet('night');
    expect(screen.queryByTestId('where-add')).toBeNull();
    expect(screen.getByTestId('where-add-soon')).toBeTruthy();
  });
  it('tap opens the add sheet with the trimmed search; closing returns with the search kept', () => {
    flag(true); sheet('usual');
    type("  O'Brien ");
    fireEvent.click(screen.getByTestId('where-add'));
    expect(screen.getByTestId('venue-add-stub').getAttribute('data-q')).toBe("O'Brien");
    expect(screen.queryByLabelText('Search for a venue')).toBeNull();
    fireEvent.click(screen.getByText('close'));
    expect(screen.queryByTestId('venue-add-stub')).toBeNull();
    expect(search().value).toBe("  O'Brien ");
  });
  it.each([
    ['new', 'new1', 'Leeds'],
    ['nearby', 'near1', null],
  ])('%s pick saves the id with its city', (btn, id, city) => {
    flag(true); const { onSave } = sheet('night');
    fireEvent.click(screen.getByTestId('where-add'));
    fireEvent.click(screen.getByText(btn));
    expect(onSave).toHaveBeenCalledWith(id, { city_name: city });
  });
  it('listed pick saves the id the old way (no picked city)', () => {
    flag(true); const { onSave } = sheet('night');
    fireEvent.click(screen.getByTestId('where-add'));
    fireEvent.click(screen.getByText('listed'));
    expect(onSave).toHaveBeenCalledWith('v2');
  });
  it.each([
    ['the server error', 'Version conflict', 'Version conflict'],
    ['the fallback', null, /^Couldn\u2019t save the venue\. Try again\.$/],
  ])('failed save after a new pick: back on the Where sheet, search kept, %s under the search', async (_n, error, text) => {
    flag(true); sheet('usual', { result: { ok: false, error } });
    type('Salsa');
    fireEvent.click(screen.getByTestId('where-add'));
    fireEvent.click(screen.getByText('new'));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toMatch(text);
    expect(screen.queryByTestId('venue-add-stub')).toBeNull();
    expect(search().value).toBe('Salsa');
    expect(before(search(), alert)).toBe(true);
  });
  it('picking the venue already current just closes, no command', () => {
    flag(true); const { onSave, onClose } = sheet('night');
    fireEvent.click(screen.getByTestId('where-add'));
    fireEvent.click(screen.getByText('same'));
    expect(onSave).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });
});

type Step = { command: { payload: Record<string, unknown> } };
const qc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

describe('callers send the picked city, never a silent null', () => {
  const ws = () => ({
    series: { id: 's1', version: 7, format: 'recurring', name: 'Thursdays', lifecycle_status: 'live', recurrence_rule: { mode: 'weekly', interval: 1, weekdays: [4], end: { kind: 'none' } }, default_venue_id: 'v1', default_city_id: 'c-old', default_description: null, default_cover_image_url: null, default_ticket_url: null, default_local_start_time: '19:30', passes: null },
    program: [], gallery: [], musicStyles: [], organiserIds: [], endedOn: null, dates: [],
  }) as unknown as EventWorkspace;
  const date = { id: 'o1', occurrence_date: '2026-11-26', version: 3, lifecycle_status: 'scheduled', has_override: false, override_keys: [], session_overrides_count: 0, added_sessions_count: 0 } as unknown as WorkspaceDate;
  const openWhere = () => fireEvent.click(screen.getByTestId('fact-where').querySelector('button')!);

  const night = async (onSave: unknown) => {
    shell.on = true;
    render(<QueryClientProvider client={qc()}><MemoryRouter><NightBody ws={ws()} date={date} onSave={onSave as never} onBack={vi.fn()} onCancelNight={vi.fn()} onBringBack={vi.fn()} /></MemoryRouter></QueryClientProvider>);
    await waitFor(() => expect(net.detail).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 0));
    fireEvent.click(screen.getByTestId('nb-chip-venue'));
    fireEvent.click(screen.getByTestId('vf-how-name'));
  };
  afterEach(() => { shell.on = false; });

  // B1: nearby rows come with no city. In the cache: the cached city. Not in the cache: no city from the pick (null = inherit).
  it.each([
    ['new', 'new1', 'new1', 'city-Leeds'],
    ['nearby', 'v3', 'v3', 'city-Bristol'],
    ['nearby', 'near1', 'near1', null],
  ])('night page %s pick (%s): occurrence override carries the right city', async (btn, nearbyId, id, city) => {
    flag(true); net.nearbyId = nearbyId;
    const onSave = vi.fn(async () => ({ ok: true, error: null }));
    await night(onSave);
    fireEvent.click(screen.getByText(btn));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    const steps = (onSave.mock.calls[0] as unknown as [Step[]])[0];
    expect(steps[0].command.payload).toEqual({ venue_id: id, city_id: city });
  });
  it('night page listed pick keeps today’s path (null city row sends null)', async () => {
    flag(true);
    const onSave = vi.fn(async () => ({ ok: true, error: null }));
    await night(onSave);
    fireEvent.click(screen.getByText('listed'));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect((onSave.mock.calls[0] as unknown as [Step[]])[0][0].command.payload).toEqual({ venue_id: 'v2', city_id: null });
  });
  it.each([
    ['new', 'new1', 'new1', 'city-Leeds'],
    ['nearby', 'v3', 'v3', 'city-Bristol'],
    ['nearby', 'near1', 'near1', null],
  ])('EveryBody %s pick (%s): series default carries the right city', async (btn, nearbyId, id, city) => {
    flag(true); net.nearbyId = nearbyId;
    const saveNow = vi.fn(async () => ({ ok: true, error: null }));
    render(<QueryClientProvider client={qc()}><EveryBody ws={ws()} day="Thursday" saveNow={saveNow} /></QueryClientProvider>);
    openWhere();
    fireEvent.click(screen.getByTestId('where-add'));
    fireEvent.click(screen.getByText(btn));
    await waitFor(() => expect(saveNow).toHaveBeenCalledTimes(1));
    const [steps, beforeRows] = saveNow.mock.calls[0] as unknown as [Step[], Record<string, unknown>[]];
    expect(steps[0].command.payload).toMatchObject({ default_venue_id: id });
    if (city) {
      expect(steps[0].command.payload).toMatchObject({ default_city_id: city });
      expect(beforeRows[0]).toMatchObject({ default_venue_id: 'v1', default_city_id: 'c-old' });
    } else {
      // No city known: the event keeps its city (key left out), never overwritten with null.
      expect(steps[0].command.payload).not.toHaveProperty('default_city_id');
      expect(beforeRows[0]).not.toHaveProperty('default_city_id');
    }
  });
  it('EveryBody failed save after a new pick: the error line shows on the Where sheet', async () => {
    flag(true);
    const saveNow = vi.fn(async () => ({ ok: false, error: 'Version conflict' }));
    render(<QueryClientProvider client={qc()}><EveryBody ws={ws()} day="Thursday" saveNow={saveNow} /></QueryClientProvider>);
    openWhere();
    fireEvent.click(screen.getByTestId('where-add'));
    fireEvent.click(screen.getByText('new'));
    expect((await screen.findByRole('alert')).textContent).toBe('Version conflict');
    expect(screen.queryByTestId('venue-add-stub')).toBeNull();
  });
});
