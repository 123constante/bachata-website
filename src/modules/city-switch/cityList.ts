// The city picker's list (list_city_picker_v1), read once per page load. Its own small store, not
// react-query: CityProvider reads it, and that renders above (and without) a query client in places.
import { useEffect, useSyncExternalStore } from 'react';
import { getSupabase } from '@/integrations/supabase/getSupabase';
import { allRows } from '@/lib/allRows';
import { cityBounds, cityCentre, hasCentre } from '@/lib/cityCentre';
import { registerCityNames } from '@/lib/cityDisplayName';
import { isRealCitySlug } from '@/lib/cityValidity';

export type City = { slug: string; name: string; country: string; code: string; lat: number; lng: number; week: number; aliases: string[] };
type Row = { slug: string; name: string; country_name: string | null; country_code: string | null; lat: number; lng: number; events_next_7d: number | null; aliases: string[] | null };
export type CityList = { state: 'ready' | 'loading' | 'error'; cities: City[] };

export const SAVED_CITY_KEY = 'activeCitySlug';
export const LONDON = 'london-gb';

export const flag = (code: string) => String.fromCodePoint(...[...code.toUpperCase()].map((c) => 127397 + c.charCodeAt(0)));

/** A row with no position cannot go on the map, so it is left out. */
export async function fetchCityList(): Promise<City[]> {
  const supabase = await getSupabase();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the types are regenerated once the RPC is live
  const rows = await allRows<Row>((from, to) => (supabase as any).rpc('list_city_picker_v1').range(from, to));
  const cities = rows
    .filter((r) => r.slug && r.lat != null && r.lng != null)
    .map((r) => ({
      slug: r.slug, name: r.name, country: r.country_name ?? '', code: r.country_code ?? '',
      lat: Number(r.lat), lng: Number(r.lng), week: Number(r.events_next_7d ?? 0), aliases: r.aliases ?? [],
    }));
  registerCityNames(cities);
  return cities;
}

const EMPTY: CityList = { state: 'loading', cities: [] };
let snapshot = EMPTY;
let inFlight = false;
const listeners = new Set<() => void>();
const publish = (next: CityList) => { snapshot = next; listeners.forEach((l) => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

function load() {
  if (inFlight || snapshot.state === 'ready') return;
  inFlight = true;
  publish(EMPTY);
  fetchCityList()
    // An empty list is a fault too: there is always London.
    .then((cities) => publish(cities.length ? { state: 'ready', cities } : { state: 'error', cities }))
    .catch(() => publish({ state: 'error', cities: [] }))
    .finally(() => { inFlight = false; });
}

export function useCityList(enabled = true): CityList & { retry: () => void } {
  const list = useSyncExternalStore(subscribe, () => snapshot, () => EMPTY);
  useEffect(() => { if (enabled) load(); }, [enabled]);
  return { ...list, retry: load };
}

/** Tests only. */
export function resetCityList() {
  snapshot = EMPTY;
  inFlight = false;
}

/** The city a new visit to "/" opens: the saved pick while it still exists, else London. */
export async function savedCityOrLondon(): Promise<string> {
  let saved: string | null = null;
  try { saved = localStorage.getItem(SAVED_CITY_KEY); } catch { /* no storage (server, private mode): London */ }
  if (!saved || saved === LONDON) return LONDON;
  try {
    const cities = await fetchCityList();
    if (cities.length) return cities.some((c) => c.slug === saved) ? saved : LONDON;
  } catch { /* the list is down: ask about this one city instead */ }
  try {
    return (await isRealCitySlug(saved)) ? saved : LONDON;
  } catch {
    return saved; // nothing answers (no signal): never guess London
  }
}

type Place = { centre: [number, number]; bounds: [[number, number], [number, number]] };

/** Where a city's map opens and how far it drags. null = not known (yet): never London's map under another name. */
export function cityPlace(slug: string, state: CityList['state'], cities: City[]): Place | null {
  const known = { centre: cityCentre(slug), bounds: cityBounds(slug) };
  if (slug === LONDON) return known;
  const c = cities.find((x) => x.slug === slug);
  if (c) return { centre: [c.lat, c.lng], bounds: [[c.lat - 0.22, c.lng - 0.45], [c.lat + 0.22, c.lng + 0.45]] };
  return state !== 'loading' && hasCentre(slug) ? known : null;
}
