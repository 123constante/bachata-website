import type { getSupabase } from '@/integrations/supabase/getSupabase';

// A dancer who types their name gets a new web address (P1040). The old one,
// unclaimed-<first 8 of the id>, must still find them.
const OLD_DANCER_SLUG = /^unclaimed-([0-9a-f]{8})(?:-\d+)?$/;

export async function findByOldDancerSlug(
  supabase: Awaited<ReturnType<typeof getSupabase>>,
  param: string,
): Promise<{ id: string; slug: string | null } | null> {
  const head = OLD_DANCER_SLUG.exec(param)?.[1];
  if (!head) return null;
  const { data, error } = await supabase
    .from('dancer_profiles')
    .select('id, slug')
    .gte('id', `${head}-0000-0000-0000-000000000000`)
    .lte('id', `${head}-ffff-ffff-ffff-ffffffffffff`)
    .limit(2);
  if (error) throw error;
  return data?.length === 1 ? data[0] : null;
}
