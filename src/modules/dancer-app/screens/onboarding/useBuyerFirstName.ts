import { useEffect, useState } from 'react';
import { rpcLoose } from '@/integrations/supabase/rpcLoose';

/** Longest name the welcome box takes from get_my_buyer_name_v1 (the RPC already caps it at 40). */
const MAX = 40;

/**
 * The ticket buyer's first name from their Stripe payment (get_my_buyer_name_v1, signed-in, no argument),
 * read once when `enabled` is true at mount. Returns null while it runs and for any error, a missing
 * function, null, or a value that is not a non-empty string of at most 40 characters: the caller then
 * behaves exactly as without it.
 */
export const useBuyerFirstName = (enabled: boolean): string | null => {
  const [ask] = useState(enabled);
  const [name, setName] = useState<string | null>(null);
  useEffect(() => {
    if (!ask) return;
    let live = true;
    rpcLoose('get_my_buyer_name_v1').then(
      (r) => {
        const v = !r.error && typeof r.data === 'string' ? r.data.trim() : '';
        if (live && v !== '' && v.length <= MAX) setName(v);
      },
      () => {},
    );
    return () => {
      live = false;
    };
  }, [ask]);
  return name;
};
