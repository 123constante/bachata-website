import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

/**
 * Someone an admin added by name only has no public page (dancer_profiles hides the row), but the line-up still carries
 * the id. Such a person never has a photo, so only people without one are asked about, all of a screen in one read.
 */
const known = new Map<string, boolean>();
let asking: { ids: Set<string>; done: Promise<void> } | null = null;

function ask(id: string): Promise<void> {
  if (!asking) {
    const ids = new Set<string>();
    asking = {
      ids,
      done: Promise.resolve().then(async () => {
        asking = null;
        try {
          const { data, error } = await supabase.from('dancer_profiles').select('id').in('id', [...ids]);
          if (error || !Array.isArray(data)) return; // not known: the link stays
          const seen = new Set(data.map((r) => r.id));
          ids.forEach((x) => known.set(x, seen.has(x)));
        } catch { /* not known: the link stays */ }
      }),
    };
  }
  asking.ids.add(id);
  return asking.done;
}

/** True only when the read says this person has no page. A person with a photo, or not a dancer/teacher/DJ link, is never asked about. */
export function useNoPage(person: { id: string; href: string | null; avatarUrl?: string | null }): boolean {
  const wanted = !!person.href && !person.avatarUrl && /^\/(teachers|djs|dancers)\//.test(person.href);
  const [, redraw] = useState(0);
  const { id } = person;
  useEffect(() => {
    if (!wanted || known.has(id)) return undefined;
    let live = true;
    void ask(id).then(() => { if (live) redraw((n) => n + 1); });
    return () => { live = false; };
  }, [wanted, id]);
  return wanted && known.get(id) === false;
}
