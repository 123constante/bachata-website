import { supabase } from "@/integrations/supabase/client";
import { renderPublicName } from "@/lib/publicName";
import { hrefFor } from "@/lib/searchEntities";
import { fetchDirectory } from "@/modules/dancers-directory/directoryData";
import { sortDjsUpcomingFirst, type DjListRow } from "@/components/dj/djListModel";

export type PeopleRow = { name: string; href: string };

const MAX_ROWS = 200;

// Everyone /dancers lists, in every city: the same read and the same rule as the page. Never throws.
export async function loadDancerRows(): Promise<PeopleRow[]> {
  try {
    const { dancers } = await fetchDirectory(null);
    return dancers.map((d) => ({ name: d.firstName, href: `/dancers/${d.id}` }));
  } catch {
    return [];
  }
}

// Same RPC call as src/pages/DJs.tsx, same sort and name resolver.
export async function loadDjRows(): Promise<PeopleRow[]> {
  try {
    const { data, error } = await supabase.rpc("list_public_djs_v1", {
      p_city_id: null,
      p_limit: MAX_ROWS,
    });
    if (error) throw error;
    const djs = ((data ?? []) as unknown) as Array<DjListRow & { id: string }>;
    return sortDjsUpcomingFirst(djs)
      .slice(0, MAX_ROWS)
      .map((dj) => ({ name: renderPublicName(dj, "DJ"), href: hrefFor("dj", dj.id) }));
  } catch {
    return [];
  }
}
