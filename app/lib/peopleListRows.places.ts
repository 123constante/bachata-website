import { fetchDirectoryOrganisers } from "@/lib/organiserDirectoryList";
import { fetchPublicVenuesList, type PublicVenueListItem } from "@/services/venuePublicService";
import type { PeopleRow } from "./peopleListRows";
import { withSsrLoaderTimeout } from "./ssrLoaderTimeout";

const MAX_ROWS = 200;

// Same read as src/pages/Organisers.tsx (fetchDirectoryOrganisers, which already
// subtracts hidden pages); same href as the page card. Never throws.
export async function loadOrganiserRows(): Promise<PeopleRow[]> {
  try {
    const orgs = await fetchDirectoryOrganisers();
    return orgs.slice(0, MAX_ROWS).map((org) => ({
      name: org.name,
      href: org.slug ? `/organisers/${org.slug}` : `/organisers/${org.id}`,
    }));
  } catch {
    return [];
  }
}

// Its own short deadline: a hung read must not take the whole page with it.
const readVenues = withSsrLoaderTimeout("venues-list-read", async () => fetchPublicVenuesList(), 5_000);

// Same read as src/pages/Venues.tsx, every city: the page cuts it. Never throws: null when the read failed.
export async function loadVenueRows(): Promise<PublicVenueListItem[] | null> {
  try {
    return await readVenues();
  } catch (error) {
    console.error("[venues] server list read failed", error);
    return null;
  }
}
