// Festival headliners (organiser side), Website slice 1 (docs/briefs/headliners-web-data.md on
// brief/headliners-web-data). Port of bachata-admin lib/festivalHeadliners.ts (main, 2026-12-06).
// Storage: event_series_festival_artist_p5.is_headliner via series_festival_artists_get_v1 / _set_v1
// (admin migration 20261206172442). The set RPC is a FULL REPLACE and rejects extra keys, so every
// helper here keeps all non-headliner rows unchanged and the payload is exactly
// {person_id, role, is_headliner}. Stored position = array order sent.
//
// Removal matches admin: removeHeadliner drops the person's headliner row (whether this list added
// it or it was an existing row that got flagged); that person's non-headliner rows stay.

import { supabase } from '@/integrations/supabase/client';

type UntypedRpc = { rpc(fn: string, args?: Record<string, unknown>): PromiseLike<{ data: unknown; error: { message: string } | null }> };
const db = supabase as unknown as UntypedRpc;

export const MAX_HEADLINERS = 6;

export type FestivalArtistRole = 'teacher' | 'dj' | 'performer';

export type FestivalArtistRow = {
  person_id: string;
  role: FestivalArtistRole;
  name: string | null;
  is_headliner: boolean;
};

const ROLES: readonly string[] = ['teacher', 'dj', 'performer'];

export const toFestivalArtistRow = (r: unknown): FestivalArtistRow | null => {
  if (!r || typeof r !== 'object') return null;
  const o = r as Record<string, unknown>;
  if (typeof o.person_id !== 'string' || typeof o.role !== 'string' || !ROLES.includes(o.role)) return null;
  return {
    person_id: o.person_id,
    role: o.role as FestivalArtistRole,
    name: typeof o.name === 'string' ? o.name : null,
    is_headliner: o.is_headliner === true,
  };
};

export async function loadFestivalArtists(seriesId: string): Promise<FestivalArtistRow[]> {
  const { data, error } = await db.rpc('series_festival_artists_get_v1', { p_series_id: seriesId });
  if (error) throw error;
  return (Array.isArray(data) ? data : []).map(toFestivalArtistRow).filter((r): r is FestivalArtistRow => r !== null);
}

/** The set RPC rejects extra keys: exactly {person_id, role, is_headliner}, for EVERY row. */
export const toFestivalArtistsPayload = (rows: FestivalArtistRow[]) =>
  rows.map((r) => ({ person_id: r.person_id, role: r.role, is_headliner: r.is_headliner }));

export async function saveFestivalArtists(seriesId: string, rows: FestivalArtistRow[]): Promise<void> {
  const { error } = await db.rpc('series_festival_artists_set_v1', {
    p_series_id: seriesId,
    p_artists: toFestivalArtistsPayload(rows),
  });
  if (error) throw error;
}

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** Headliner rows first (in their current order), every other row after, unchanged. */
const split = (rows: FestivalArtistRow[]) => ({
  heads: rows.filter((r) => r.is_headliner),
  others: rows.filter((r) => !r.is_headliner),
});

export const headlinerCount = (rows: FestivalArtistRow[]) => rows.filter((r) => r.is_headliner).length;

export const isHeadliner = (rows: FestivalArtistRow[], personId: string) =>
  rows.some((r) => r.is_headliner && same(r.person_id, personId));

/** Refused (rows returned unchanged) at the cap or when the person is already a headliner. */
export function addHeadliner(
  rows: FestivalArtistRow[],
  person: { person_id: string; role: FestivalArtistRole; name: string | null },
): FestivalArtistRow[] {
  const { heads, others } = split(rows);
  if (heads.length >= MAX_HEADLINERS || isHeadliner(rows, person.person_id)) return rows;
  const idx = others.findIndex((r) => same(r.person_id, person.person_id) && r.role === person.role);
  if (idx >= 0) {
    const flagged = { ...others[idx], is_headliner: true, name: others[idx].name ?? person.name };
    return [...heads, flagged, ...others.filter((_, i) => i !== idx)];
  }
  return [...heads, { ...person, is_headliner: true }, ...others];
}

export function removeHeadliner(rows: FestivalArtistRow[], personId: string): FestivalArtistRow[] {
  const { heads, others } = split(rows);
  return [...heads.filter((r) => !same(r.person_id, personId)), ...others];
}

export function reorderHeadliners(rows: FestivalArtistRow[], orderedPersonIds: string[]): FestivalArtistRow[] {
  const { heads, others } = split(rows);
  const rank = (r: FestivalArtistRow) => {
    const i = orderedPersonIds.findIndex((id) => same(id, r.person_id));
    return i < 0 ? orderedPersonIds.length : i;
  };
  const sorted = heads.map((r, i) => ({ r, i })).sort((a, b) => rank(a.r) - rank(b.r) || a.i - b.i).map((x) => x.r);
  return [...sorted, ...others];
}
