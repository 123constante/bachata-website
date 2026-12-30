// Can dancers looking for a partner see this dancer? The server's own list answers (it holds the rules: public,
// dancer role, not hidden); what the profile itself lacks is said without asking it.
import { rpcLoose } from '@/integrations/supabase/rpcLoose';
import type { MyDancerEdit } from '../../api/types';

type Seen = Pick<MyDancerEdit, 'based_city_id' | 'avatar_url' | 'is_active'>;

export const SEEN = 'Dancers looking for a partner can see you.';
export const NOT_PUBLIC = 'Your dancer profile is not public, so dancers looking for a partner cannot see you.';

/** What the profile lacks, in words; null = nothing we can tell from here. */
export const partnerGap = (p: Seen): string | null => {
  if (p.is_active === false) return 'Your profile is paused, so dancers looking for a partner cannot see you.';
  const missing = [!p.based_city_id && 'city', !p.avatar_url?.trim() && 'photo'].filter(Boolean);
  return missing.length ? `Add your ${missing.join(' and ')} so dancers looking for a partner can see you.` : null;
};

/** Is the caller in the list other dancers get? Throws when the read fails. */
export const fetchPartnerSeen = async (cityId: string): Promise<boolean> => {
  const { data, error } = await rpcLoose('get_partner_seekers_v1', { p_city_id: cityId });
  if (error) throw error;
  const rows = (data as { rows?: unknown } | null)?.rows;
  if (!Array.isArray(rows)) throw new Error('bad reply');
  return rows.some((r) => (r as { me?: unknown } | null)?.me === true);
};
