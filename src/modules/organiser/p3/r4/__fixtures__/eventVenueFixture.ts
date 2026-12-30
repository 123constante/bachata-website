import type { QueryClient } from '@tanstack/react-query';
import { eventWorkspaceQueryKey } from '../../../shared/runCommands';
import { dateDetailQueryKey } from '../../../shared/selfServeApi';
import { parseEventWorkspace, type EventWorkspace } from '../../../events/eventModel';
import { venueOptionsQueryKey, type VenueOption } from '../../../shared/publicVenues';
import { keepDraft, newVenueDraft } from '../../../shared/venueLookup';
import type { AboutCtx } from './eventAboutFixture';

/**
 * Data for the ev-v-venue* cases of the event fixture page (the Venue chip's "Find it by" sheet, "Which one is it?", "Is this it?" and the nearby check:
 * docs/briefs/ev-venue-desc-fixtures-c1-frames.md). Each case starts on the Bachata Fridays night page (Fri 11 Dec), or its Every tab for ev-v-venue-findby-every;
 * the taps in eventVenueTaps.json (real app controls) bring up the frame. The venue the night has now is The Vaults Bar, Soho (a saved venue in the venue list).
 * No case reaches a network: the venue-lookup edge function, the browser map search (Photon) and the map tiles are answered locally while a venue case is
 * mounted, and venue_save_v3 answers "nearby" (The Vaults Bar, 40 m) from eventFixture.tsx's stub (installVenueStubs / venueRpc here).
 * ev-v-venue-isthis and -nearby go through "Sample Dance Rooms" / "Vaults Basement" as the brief says.
 * Batch C2 adds the cases after "None of these": the "Is this it?" card's own small boxes (name, website, photo, step-free), and the night page after a venue is picked.
 * ev-v-venue-saved creates "Sample Dance Rooms" (venue_save_v3 answers ok), then the night's venue-change command is answered here and written
 * into the cache (the date owns a venue, so the page says "Live now" with the Undo link); resolve_city_id answers nothing found so no cities table is read.
 * ev-v-venue-existing-saved picks The Vaults Bar, the night's own venue: the sheet just closes and nothing is sent. The night starts owning a change Undo cannot reset
 * (its frame shows "Live now for Fri 11 Dec." and no Undo link).
 * Not covered exactly (app differs from the frame; no app screen changed):
 * ev-v-venue-isthis, -form, -form-noname draw a real map with blank tiles (frame: a grey "Map with a pin" box);
 * ev-v-venue-saved: the page also says "Saved for Friday 11 December only" with Undo (frame has neither); the venue-change step is the app's real one.
 * Not covered at all: ev-v-venue-photo-added: "Photo added" and "Remove" appear only after a file is chosen, a file cannot be tapped, and a photo cannot be
 * stubbed in without faking the screen. ev-v-venue-photo (the empty Photo panel) is covered.
 */
export const VENUE_CASES = [
  'ev-v-venue-findby', 'ev-v-venue-findby-every', 'ev-v-venue-name', 'ev-v-venue-postcode', 'ev-v-venue-link',
  'ev-v-venue-results', 'ev-v-venue-find-empty', 'ev-v-venue-nearby', 'ev-v-venue-isthis',
  'ev-v-venue-none-of-these', 'ev-v-venue-form', 'ev-v-venue-form-noname', 'ev-v-venue-web', 'ev-v-venue-photo', 'ev-v-venue-dancers', 'ev-v-venue-saved', 'ev-v-venue-existing-saved',
] as const;
export type VenueCase = (typeof VENUE_CASES)[number];
export const isVenueCase = (c: string): c is VenueCase => (VENUE_CASES as readonly string[]).includes(c);

const VAULTS_ID = '00000000-0000-4000-8000-0000000000e1';
const NEW_ID = '00000000-0000-4000-8000-0000000000e2';
const VENUES: VenueOption[] = [
  { id: VAULTS_ID, name: 'The Vaults Bar', neighbourhood: 'Soho', city_name: 'London', address: 'Soho', postcode: null },
];
const SAMPLE = { name: 'Sample Dance Rooms', housenumber: '14', street: 'Example Road', postcode: 'E1 1AA', city: 'London', lat: 51.5154, lng: -0.0717 };
const BASEMENT = { name: 'Vaults Basement', housenumber: '2', street: 'Example Street', postcode: 'W1 1AA', city: 'London', lat: 51.5136, lng: -0.1357 };

export const venueStart = (c: VenueCase, ctx: Pick<AboutCtx, 'BF'>): string => (c === 'ev-v-venue-findby-every' ? `${ctx.BF}?tab=every` : ctx.BF);

/** The night's venue (The Vaults Bar, Soho) and the venue list the picker reads. */
export function seedVenue(qc: QueryClient, c: VenueCase, ctx: AboutCtx) {
  const raw = ctx.workspaceOf(ctx.BF, 'Bachata Fridays', 'recurring', ctx.FRIDAYS, 'live') as { series: { series: Record<string, unknown> } };
  raw.series.series.default_venue_id = VAULTS_ID;
  // ev-v-venue-existing-saved: the frame's night already owns a change Undo cannot put back (so "Live now for Fri 11 Dec." shows, with no Undo link).
  if (c === 'ev-v-venue-existing-saved') {
    const occ = (raw as unknown as { occurrences: Array<{ occurrence_date: string }> }).occurrences;
    const i = occ.findIndex((o) => o.occurrence_date === '2026-12-11');
    if (i >= 0) occ[i] = { ...occ[i], has_override: true, override_keys: ['music_style_ids'] } as (typeof occ)[number];
  }
  qc.setQueryData<EventWorkspace>(eventWorkspaceQueryKey(ctx.BF), parseEventWorkspace(raw));
  qc.setQueryData(venueOptionsQueryKey, VENUES);
  qc.setQueryData(['p3-venue-rooms', VAULTS_ID], []);
  // The venue finder reads the country of the venue the event has now, and may save the new one.
  [VAULTS_ID, NEW_ID, ...VENUES.map((v) => v.id)].forEach((id) => qc.setQueryData(['venue-country', id], 'GB'));
  // The venue the night changes to in ev-v-venue-saved: its rooms are read once it is the night's venue.
  qc.setQueryData(['p3-venue-rooms', NEW_ID], []);
}

/** Local answer to the venue-lookup edge function: a name search finds two places; every other mode finds nothing. */
export function venueFunction(name: string, body: unknown): Promise<{ data: unknown; error: null }> {
  if (name !== 'venue-lookup') return new Promise(() => undefined);
  const mode = (body as { body?: { mode?: string } })?.body?.mode;
  if (mode === 'find') {
    const fact = (value: unknown, state = value === null ? 'not_found' : 'found') => ({ value, source: 'overture', state });
    const row = (r: typeof SAMPLE, ref: string) => ({
      kind: 'place', venue_id: null, place_ref: ref, match: 'maybe', photo_url: null, draft: false, closed: false,
      facts: { name: fact(r.name), street: fact(`${r.housenumber} ${r.street}`), postcode: fact(r.postcode), city: fact(r.city), website: fact(null), phone: fact(null), pin: fact({ lat: r.lat, lng: r.lng }), station: fact(null), parking: fact(null), wheelchair: fact(null) },
    });
    const none = fact(null);
    const ours = { kind: 'ours', venue_id: VAULTS_ID, place_ref: null, match: 'strong', photo_url: null, draft: false, closed: false, facts: { name: fact('The Vaults Bar'), street: fact('Soho'), postcode: none, city: fact('London'), website: none, phone: none, pin: none, station: none, parking: none, wheelchair: none } };
    return Promise.resolve({ data: { ok: true, candidates_state: 'found', candidates: [ours, row(SAMPLE, 'fx:1'), row(BASEMENT, 'fx:2')] }, error: null });
  }
  if (mode === 'search') return Promise.resolve({ data: { ok: true, results: [SAMPLE, BASEMENT] }, error: null });
  return Promise.resolve({ data: { ok: false, reason: 'not_found' }, error: null });
}

/**
 * Local answer to the venue calls: venue_save_v3 (a pin close to The Vaults Bar answers "nearby" (40 m); anything else is created),
 * resolve_city_id (nothing found, so the cities table is never read) and the night's set_override command, which is written into the cache.
 */
export function venueRpc(fn: string, args: unknown, qc?: QueryClient | null, ctx?: Pick<AboutCtx, 'BF'> & { userId?: string }): { data: unknown; error: null } | null {
  if (fn === 'resolve_city_id') return { data: null, error: null };
  if (fn === 'occurrence_command_p5' && qc && ctx) {
    const e = (args as { p_envelope?: { target_id?: string; command?: { kind?: string; payload?: { venue_id?: string | null } } } })?.p_envelope;
    const venueId = e?.command?.payload?.venue_id;
    if (e?.command?.kind === 'occurrence.set_override' && e.target_id && typeof venueId === 'string') {
      const old = qc.getQueryData<EventWorkspace>(eventWorkspaceQueryKey(ctx.BF));
      if (old) qc.setQueryData<EventWorkspace>(eventWorkspaceQueryKey(ctx.BF), { ...old, dates: old.dates.map((d) => (d.id === e.target_id ? { ...d, has_override: true, override_keys: ['venue_id'] } : d)) });
      const det = qc.getQueryData<Record<string, unknown>>(dateDetailQueryKey(e.target_id, ctx.userId));
      if (det) qc.setQueryData(dateDetailQueryKey(e.target_id, ctx.userId), { ...det, venueOverride: venueId, venueId });
    }
    return { data: { ok: true, new_version: 8 }, error: null };
  }
  if (fn !== 'venue_save_v3') return null;
  const p = (args as { p?: { facts?: { name?: string }; different_place?: boolean } })?.p;
  if (p?.facts?.name === BASEMENT.name && !p.different_place) {
    return { data: { ok: false, reason: 'nearby', venues: [{ id: VAULTS_ID, name: 'The Vaults Bar', address: 'Soho', postcode: null, city_name: 'London', distance_m: 40 }] }, error: null };
  }
  return { data: { ok: true, id: NEW_ID, version: 1, name: p?.facts?.name ?? '', city_name: 'London' }, error: null };
}

const clearDrafts = () => keepDraft(newVenueDraft(), null);
const BLANK_TILE = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
/** While a venue case is mounted: the browser map search (Photon) answers locally and the map draws blank tiles, so nothing reaches a network. Clears the add-a-venue draft too. Returns the undo. */
export function installVenueStubs(): () => void {
  // The add-a-venue form keeps a draft in sessionStorage: a case must never open on the form the last case left.
  clearDrafts();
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
  return () => { gone = true; clearDrafts(); globalThis.fetch = realFetch; undoTiles(); };
}
