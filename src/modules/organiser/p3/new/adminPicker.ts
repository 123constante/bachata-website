import { supabase } from '@/integrations/supabase/client';
import type { HomeOrganiser } from '../../shared/selfServeApi';
import type { WhoPage } from './WhoIsItFor';

/** Admin only: every organiser page an event can be for (admin RLS already allows the read). Writes nothing. */
export interface PickerRow { id: string; name: string; avatar_url: string | null; city_id: string | null; lifecycle_status: string | null; is_active: boolean | null; town: string | null }

/** Never listed: the page is gone. Anything else not live is listed greyed. */
const GONE = ['archived', 'merged'];
/** The API returns at most this many rows at once, so a longer list is read in parts. */
const PART = 500;

export const adminPickerKey = ['admin-create-organisers'] as const;

export async function fetchPickerRows(): Promise<PickerRow[]> {
  const rows: Omit<PickerRow, 'town'>[] = [];
  for (;;) {
    const { data, error } = await supabase
      .from('organiser_profiles')
      .select('id, name, avatar_url, city_id, lifecycle_status, is_active')
      .order('name').order('id')
      .range(rows.length, rows.length + PART - 1);
    if (error) throw error;
    rows.push(...((data ?? []) as Omit<PickerRow, 'town'>[]));
    if (!data?.length || data.length < PART) break;
  }
  const shown = rows.filter((r) => !GONE.includes(r.lifecycle_status ?? ''));
  const ids = [...new Set(shown.flatMap((r) => (r.city_id ? [r.city_id] : [])))];
  const towns = new Map<string, string>();
  if (ids.length) {
    // a town that did not load is left out: the name is enough to pick by
    const { data } = await supabase.from('cities').select('id, name').in('id', ids);
    for (const c of (data ?? []) as { id: string; name: string }[]) towns.set(c.id, c.name);
  }
  return shown.map((r) => ({ ...r, town: r.city_id ? towns.get(r.city_id) ?? null : null }));
}

const isOwn = (o: HomeOrganiser) => o.role === 'owner' || o.role === 'manager';

/** The picker's rows. Only a live page that was not switched off can be picked. */
export function whoPages(rows: readonly PickerRow[], mine: readonly HomeOrganiser[]): WhoPage[] {
  const own = new Set(mine.filter(isOwn).map((o) => o.id));
  return rows.map((r) => ({ id: r.id, name: r.name?.trim() || 'No name yet', photo: r.avatar_url, town: r.town, mine: own.has(r.id), live: r.lifecycle_status === 'live' && r.is_active !== false }));
}

/** The page the event is for, always the row named by `?o=`: the admin's own membership when there is one, else no role. */
export function pickedOrganiser(row: PickerRow, mine: readonly HomeOrganiser[]): HomeOrganiser {
  const own = mine.find((o) => o.id === row.id);
  if (own) return own;
  return {
    id: row.id, name: row.name, slug: null, avatar_url: row.avatar_url, city_id: row.city_id, lifecycle_status: row.lifecycle_status ?? '',
    role: 'viewer', latest_decision: null, series: [],
  } as unknown as HomeOrganiser;
}

/** Which organisers the saved event belongs to. Admins only: an owner's RLS does not give this read. */
export async function readSeriesOrganisers(seriesId: string): Promise<string[]> {
  const { data, error } = await supabase.from('event_series_p5' as never).select('organiser_ids').eq('id', seriesId).maybeSingle();
  if (error) throw error;
  const ids = (data as { organiser_ids?: unknown } | null)?.organiser_ids;
  return Array.isArray(ids) ? ids.filter((x): x is string => typeof x === 'string') : [];
}

/** True when the event belongs to that organiser and nobody else. */
export const isOnlyFor = (ids: readonly string[], organiserId: string): boolean => ids.length === 1 && ids[0] === organiserId;

export const stillForLine = (name: string): string => `Could not change the organiser. This event is still for ${name}.`;
