import { HOME_ROOT_CITY_SLUG, homeOnRootOnClient, homeServedOnRoot } from '@/lib/homeOnRoot';

const CITY_PATH_PREFIX = '/city';

/**
 * Build a URL for a city-scoped page.
 *
 *   buildCityPath('london-gb')              → '/city/london-gb'
 *   buildCityPath('london-gb', 'parties')   → '/city/london-gb/parties'
 *   buildCityPath('london-gb', 'venues')    → '/venues'      (London's one venues address)
 *   buildCityPath(undefined, 'parties')     → '/parties'     (no city context)
 *   buildCityPath(null)                     → '/'            (home)
 *
 * HOME_ON_ROOT: with the switch ON, the London home (no segment) is '/'.
 * Read at CALL time (server env on the server, root-loader answer on the client),
 * same rule as app/routes/home.tsx meta. Any segment or other city is unchanged.
 */
export function buildCityPath(
  slug: string | null | undefined,
  segment?: string
): string {
  if (!slug) {
    return segment ? `/${segment}` : '/';
  }
  if (!segment && slug.toLowerCase() === HOME_ROOT_CITY_SLUG) {
    const on = typeof document === 'undefined' ? homeServedOnRoot() : homeOnRootOnClient();
    if (on) return '/';
  }
  if (segment === 'venues' && slug.toLowerCase() === HOME_ROOT_CITY_SLUG) return '/venues';
  return segment
    ? `${CITY_PATH_PREFIX}/${slug}/${segment}`
    : `${CITY_PATH_PREFIX}/${slug}`;
}
