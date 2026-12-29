/**
 * Schema.org ItemList of the venues page: name + absolute venue URL, in the
 * order the screen shows them. null for an empty list, so the caller omits the
 * script. Mirrors buildEventListJsonLd.
 */
import { serialiseJsonLd } from '@/lib/serialiseJsonLd';

export function renderVenueListJsonLd(venues: ReadonlyArray<{ name: string; href: string }>, origin: string): string | null {
  if (venues.length === 0) return null;
  return serialiseJsonLd({
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    itemListElement: venues.map((v, i) => ({ '@type': 'ListItem', position: i + 1, name: v.name, url: `${origin}${v.href}` })),
  });
}
