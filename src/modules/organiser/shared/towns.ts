// Towns anywhere (search_towns_v1), and where a place is: the one mapping the front door and the signed-in venue screens share.
import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { VenueWhere } from './VenueEditSheet';
import { withTimeout, type MapResult } from './venueAdd';

/** `id`: the town_key (or a city id), sent back as it is. `city`: the town is a part of that city. `cityId`: the city's own id, once it has one. */
export interface Town { id: string; name: string; code?: string; country?: string; city?: string; cityId?: string }
const TOWN_LIMITED = 'town_search_limited';
export const TOWN_LIMITED_LINE = 'Too many town searches. Wait a minute, then try again.';

type UntypedRpc = { rpc(fn: string, args: Record<string, unknown>): PromiseLike<{ data: unknown; error: { message: string; code?: string } | null }> };
const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');

/** Throws TOWN_LIMITED when asked too often, 'town_search_failed' for anything else. */
export async function searchTowns(query: string): Promise<Town[]> {
  const { data, error } = await (supabase as unknown as UntypedRpc).rpc('search_towns_v1', { p_query: query.trim(), p_limit: 10 });
  if (error) throw new Error(error.code === '54000' || error.message === 'rate_limited' ? TOWN_LIMITED : 'town_search_failed');
  return (Array.isArray(data) ? (data as Record<string, unknown>[]) : []).filter((r) => str(r?.town_key) && str(r?.town_name)).map((r) => ({
    id: str(r.town_key), name: str(r.town_name),
    ...(str(r.country_code) ? { code: str(r.country_code) } : {}), ...(str(r.country_name) ? { country: str(r.country_name) } : {}),
    ...(str(r.big_city) && str(r.big_city) !== str(r.town_name) ? { city: str(r.big_city) } : {}), ...(str(r.city_id) ? { cityId: str(r.city_id) } : {}),
  }));
}
export const isTownLimited = (e: unknown): boolean => e instanceof Error && e.message === TOWN_LIMITED;

/** "Newcastle" typed is "Newcastle upon Tyne" too. */
const isTown = (found: string, typed: string): boolean => {
  const f = found.toLowerCase();
  const t = typed.toLowerCase();
  return f === t || f.startsWith(`${t} `) || f.startsWith(`${t}-`);
};
/** A UK map result in the typed town. The town list leaves out small UK towns, so the map is asked first. */
export const ukHit = (rows: MapResult[], city: string): MapResult | undefined =>
  city ? rows.find((r) => r.country === 'GB' && isTown(r.city, city)) : undefined;

/** The country of a typed town, so the map search for it is not pulled to London. Undefined = a UK town, or not known. */
export async function typedAbroad(city: string): Promise<{ city: string; code: string } | undefined> {
  if (city.length < 2) return undefined;
  const found = await withTimeout(searchTowns(city), 5000).catch((): Town[] => []);
  // A UK town of that name wins: Cambridge typed here is not the one in the United States.
  if (found.some((t) => t.code === 'GB' && isTown(t.name, city))) return undefined;
  // The whole name only: a town that merely starts alike says nothing about the country.
  const code = found.find((t) => t.name.toLowerCase() === city.toLowerCase())?.code;
  return code && code !== 'GB' ? { city, code } : undefined;
}

/** Typing settles for a moment before a search goes out. */
export function useSettled(value: string, ms = 300): string {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}
export const useTowns = (q: string, on: boolean) => useQuery({
  queryKey: ['door-towns', q], queryFn: () => searchTowns(q), enabled: on && q.length >= 2, staleTime: 5 * 60 * 1000, retry: (n, e) => !isTownLimited(e) && n < 1, networkMode: 'always',
});

const REGIONS = (() => { try { return new Intl.DisplayNames(['en'], { type: 'region' }); } catch { return null; } })();
const countryName = (code: string | null | undefined): string | undefined => {
  try { return code && /^[A-Z]{2}$/.test(code) ? REGIONS?.of(code) : undefined; } catch { return undefined; }
};
/** Roughly the UK, without most of the Republic of Ireland: only for a pin whose country nobody named. */
const nearUk = (p: { lat: number; lng: number }) => p.lat > 49.8 && p.lat < 61 && p.lng > -8.7 && p.lng < 1.8 && !(p.lat < 54 && p.lng < -5.6 && !(p.lat < 50.5));
export const isAbroad = (code: string | null | undefined, pin?: { lat: number | null; lng: number | null } | null): boolean =>
  code ? code !== 'GB' : !!pin && pin.lat !== null && pin.lng !== null && !nearUk({ lat: pin.lat, lng: pin.lng });
/** Where a place is, for the venue screens; undefined = in the UK with nothing to add, so the screen is as it was. */
export function whereOf(v: { city?: string | null; code?: string | null; district?: string | null; pin?: { lat: number | null; lng: number | null } | null }): VenueWhere | undefined {
  const city = v.city?.trim() ?? '';
  const district = v.district?.trim() && v.district.trim() !== city ? { district: v.district.trim() } : {};
  if (isAbroad(v.code, v.pin)) return { city, abroad: true, ...(countryName(v.code) ? { country: countryName(v.code), code: v.code ?? undefined } : {}), ...district };
  return 'district' in district ? { city, ...district } : undefined;
}
export const whereOfTown = (t: Town | null | undefined): VenueWhere | undefined => (t ? whereOf({ city: t.city ?? t.name, code: t.code, district: t.city ? t.name : null }) : undefined);

/** The country code of a saved venue, for its currency. Null while loading, failed or not known. */
export function useVenueCountry(id: string | null | undefined): string | null {
  const q = useQuery({
    queryKey: ['venue-country', id], enabled: !!id, staleTime: 10 * 60 * 1000, retry: 1,
    queryFn: async () => {
      const { data, error } = await supabase.from('venues').select('country').eq('id', id as string).maybeSingle();
      if (error) throw error;
      const c = str((data as { country?: unknown } | null)?.country).toUpperCase();
      return /^[A-Z]{2}$/.test(c) ? c : null;
    },
  });
  return q.data ?? null;
}
