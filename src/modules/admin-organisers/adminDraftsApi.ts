import { supabase } from '@/integrations/supabase/client';
import { londonDateKey, londonTodayKey } from '@/lib/londonDate';
import { P3_PATHS } from '@/modules/organiser/p3/shell/paths';
import { fetchOrganiserHome, linkedOrganiserIds } from '@/modules/organiser/shared/selfServeApi';
import type { Draft } from './AdminDrafts';

/** The unfinished events this admin started for other people's pages, newest first. Reads only. */
export const adminDraftsKey = (userId: string) => ['admin-drafts', userId] as const;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function startedLabel(createdAt: string, now: Date = new Date()): string {
  const key = londonDateKey(new Date(createdAt));
  if (key === londonTodayKey(now)) return 'Started today';
  return `Started ${Number(key.slice(8, 10))} ${MONTHS[Number(key.slice(5, 7)) - 1]}`;
}

export async function fetchAdminDrafts(userId: string): Promise<Draft[]> {
  const { data, error } = await supabase
    .from('event_series_p5' as never)
    .select('*')
    .eq('lifecycle_status', 'draft')
    .eq('created_by', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  const rows = (data ?? []) as unknown as (Record<string, unknown> & { id: string; name: string | null; created_at: string })[];
  if (!rows.length) return [];
  const home = await fetchOrganiserHome();
  const own = new Set((home.organisers ?? []).filter((o) => o.role === 'owner' || o.role === 'manager').map((o) => o.id));
  // A draft on no page is for nobody else; one on any of the admin's own pages is already on their own screens.
  const others = rows
    .map((row) => ({ row, pages: linkedOrganiserIds(row) }))
    .filter(({ pages }) => pages.length > 0 && !pages.some((id) => own.has(id)));
  if (!others.length) return [];
  const names = await supabase.from('organiser_profiles').select('id, name').in('id', [...new Set(others.map((o) => o.pages[0]))]);
  if (names.error) throw names.error;
  const nameOf = new Map((names.data ?? []).map((o) => [o.id, o.name?.trim()]));
  return others.map(({ row, pages }) => ({
    seriesId: row.id,
    name: row.name?.trim() || 'No name yet',
    organiser: nameOf.get(pages[0]) || 'No name yet',
    when: startedLabel(row.created_at),
    to: P3_PATHS.event(row.id),
  }));
}
