import type { QueryClient } from '@tanstack/react-query';
import { eventWorkspaceQueryKey } from '../../../shared/runCommands';
import { parseEventWorkspace, type EventWorkspace } from '../../../events/eventModel';
import { venueOptionsQueryKey, type VenueOption } from '../../../shared/publicVenues';
import type { AboutCtx } from './eventAboutFixture';

/**
 * Data for the ev-v-venue* cases of the event fixture page (the Venue chip's "Find it by" sheet, "Which one is it?", "Is this it?" and the nearby check:
 * docs/briefs/ev-venue-desc-fixtures-c1-frames.md). Each case starts on the Bachata Fridays night page (Fri 11 Dec), or its Every tab for ev-v-venue-findby-every;
 * the taps in eventVenueTaps.json (real app controls) bring up the frame. The venue the night has now is The Vaults Bar, Soho (a saved venue in the venue list).
 * No case reaches a network: the venue-lookup edge function, the browser map search (Photon) and the map tiles are answered locally while a venue case is
 * mounted, and organiser_create_venue_v1 answers "nearby" (The Vaults Bar, 40 m) from eventFixture.tsx's stub (installVenueStubs / venueRpc here).
 * Differences (the app draws it differently; no app screen changed): the sheet says "This changes Friday 11 December only." (frame: "Fri 11 Dec");
 * the nearby sheet's title reads "Add a venue" and the body is the same card; the "Map with a pin" box is a real map with tiles blanked, not a grey box.
 * ev-v-venue-isthis and -nearby go through "Sample Dance Rooms" / "Vaults Basement" as the brief says.
 * Not covered: none that the app cannot show (see the test for each case's words).
 */
export const VENUE_CASES = [
  'ev-v-venue-findby', 'ev-v-venue-findby-every', 'ev-v-venue-name', 'ev-v-venue-postcode', 'ev-v-venue-link',
  'ev-v-venue-results', 'ev-v-venue-find-empty', 'ev-v-venue-nearby', 'ev-v-venue-isthis',
] as const;
export type VenueCase = (typeof VENUE_CASES)[number];
export const isVenueCase = (c: string): c is VenueCase => (VENUE_CASES as readonly string[]).includes(c);

const VAULTS_ID = '00000000-0000-4000-8000-0000000000e1';
const VENUES: VenueOption[] = [
  { id: VAULTS_ID, name: 'The Vaults Bar', neighbourhood: 'Soho', city_name: 'London', address: 'Soho', postcode: null },
];
const SAMPLE = { name: 'Sample Dance Rooms', housenumber: '14', street: 'Example Road', postcode: 'E1 1AA', city: 'London', lat: 51.5154, lng: -0.0717 };
const BASEMENT = { name: 'Vaults Basement', housenumber: '2', street: 'Example Street', postcode: 'W1 1AA', city: 'London', lat: 51.5136, lng: -0.1357 };

export const venueStart = (c: VenueCase, ctx: Pick<AboutCtx, 'BF'>): string => (c === 'ev-v-venue-findby-every' ? `${ctx.BF}?tab=every` : ctx.BF);

/** The night's venue (The Vaults Bar, Soho) and the venue list the picker reads. */
export function seedVenue(qc: QueryClient, ctx: AboutCtx) {
  const raw = ctx.workspaceOf(ctx.BF, 'Bachata Fridays', 'recurring', ctx.FRIDAYS, 'live') as { series: { series: Record<string, unknown> } };
  raw.series.series.default_venue_id = VAULTS_ID;
  qc.setQueryData<EventWorkspace>(eventWorkspaceQueryKey(ctx.BF), parseEventWorkspace(raw));
  qc.setQueryData(venueOptionsQueryKey, VENUES);
}

/** Local answer to the venue-lookup edge function: a name search finds two places; every other mode finds nothing. */
export function venueFunction(name: string, body: unknown): Promise<{ data: unknown; error: null }> {
  if (name !== 'venue-lookup') return new Promise(() => undefined);
  const mode = (body as { body?: { mode?: string } })?.body?.mode;
  if (mode === 'search') return Promise.resolve({ data: { ok: true, results: [SAMPLE, BASEMENT] }, error: null });
  return Promise.resolve({ data: { ok: false, reason: 'not_found' }, error: null });
}

/** Local answer to organiser_create_venue_v1: a pin close to The Vaults Bar answers "nearby" (40 m); anything else is created. */
export function venueRpc(fn: string, args: unknown): { data: unknown; error: null } | null {
  if (fn !== 'organiser_create_venue_v1') return null;
  const p = (args as { p?: { name?: string; confirm_new?: boolean } })?.p;
  if (p?.name === BASEMENT.name && !p.confirm_new) {
    return { data: { ok: false, reason: 'nearby', venues: [{ id: VAULTS_ID, name: 'The Vaults Bar', address: 'Soho', postcode: null, city_name: 'London', distance_m: 40 }] }, error: null };
  }
  return { data: { ok: true, id: '00000000-0000-4000-8000-0000000000e2', name: p?.name ?? '', city_name: 'London' }, error: null };
}

const BLANK_TILE = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
/** While a venue case is mounted: the browser map search (Photon) answers locally and the map draws blank tiles, so nothing reaches a network. Returns the undo. */
export function installVenueStubs(): () => void {
  const realFetch = globalThis.fetch;
  globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (url.includes('photon.komoot.io')) {
      const f = (r: typeof SAMPLE) => ({ geometry: { coordinates: [r.lng, r.lat] }, properties: { name: r.name, housenumber: r.housenumber, street: r.street, postcode: r.postcode, city: r.city, countrycode: 'GB' } });
      return Promise.resolve(new Response(JSON.stringify({ features: [f(SAMPLE), f(BASEMENT)] }), { status: 200 }));
    }
    return realFetch(input, init);
  }) as typeof fetch;
  let undoTiles = () => undefined as void;
  let gone = false;
  void import('leaflet').then(({ default: L }) => {
    if (gone) return;
    const proto = L.TileLayer.prototype as unknown as { getTileUrl: (c: unknown) => string };
    const real = proto.getTileUrl;
    proto.getTileUrl = () => BLANK_TILE;
    undoTiles = () => { proto.getTileUrl = real; };
  });
  return () => { gone = true; globalThis.fetch = realFetch; undoTiles(); };
}
