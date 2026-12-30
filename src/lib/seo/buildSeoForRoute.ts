/**
 * buildSeoForRoute - per-route title/description/canonical builder.
 *
 * Mirrors the buildBreadcrumbs() call shape. Same RouteId values from
 * siteIa.ts; entity routes require ctx.entityName.
 *
 * Copy style: keyword-led (bachata + city + intent), British English,
 * descriptions ~150-160 chars where possible.
 */

import { SITE_ORIGIN, type SeoInput } from './useSeo';
import { PERSON_CARD_OG_TYPE, personCardDescription, personCardPath, personCardTitle, type PersonCardRole } from './personCard';

const CITY_DEFAULT = 'London';

export interface SeoContext {
  entityName?: string | null;
  /** Caller-decided noindex (e.g. thin dancer profile). */
  noindex?: boolean;
  entitySlug?: string | null;
  cityDisplay?: string | null;
  ogImage?: string | null;
  isLoading?: boolean;
  canonicalPath?: string;
  /** Venues page: some venue in the city names its nearest station. London always has one. */
  hasStations?: boolean;
  /** HOME_ON_ROOT switch state: when true, London's home is served at '/'. */
  homeOnRoot?: boolean;
}

const city = (ctx: SeoContext) => ctx.cityDisplay || CITY_DEFAULT;
const abs = (path: string) => `${SITE_ORIGIN}${path.startsWith('/') ? path : `/${path}`}`;

interface Spec {
  title: (ctx: SeoContext) => string;
  description: (ctx: SeoContext) => string;
  path: (ctx: SeoContext) => string;
  ogType?: 'website' | 'article' | 'profile';
  noindex?: boolean;
}

const personCtx = (c: SeoContext) => ({ name: c.entityName, slug: c.entitySlug, city: c.cityDisplay });
const personSpec = (role: PersonCardRole): Spec => ({
  title: (c) => personCardTitle(role, personCtx(c)),
  description: (c) => personCardDescription(role, personCtx(c)),
  path: (c) => personCardPath(role, c.entitySlug),
  ogType: PERSON_CARD_OG_TYPE,
});

const SPECS: Record<string, Spec> = {
  home: {
    title: (c) => city(c) === 'London' ? 'Bachata London - Events, Classes & Parties Calendar' : `Bachata in ${city(c)} - Classes, Socials & Festivals`,
    description: (c) => `Every bachata class, social and festival in ${city(c)}, updated daily. The complete calendar for ${city(c)}'s bachata scene.`,
    // The city homepage is its own canonical. Never '/' while the switch is OFF:
    // '/' 307s to /city/london-gb, so a canonical of '/' made a redirect loop
    // for Google. With HOME_ON_ROOT on, '/' serves London's home itself (no
    // redirect), so London's canonical is '/'; every other city is unchanged.
    path: (c) => {
      const slug = c.entitySlug ?? 'london-gb';
      return c.homeOnRoot && slug === 'london-gb' ? '/' : `/city/${slug}`;
    },
  },
  parties: {
    title: (c) => `Bachata Socials & Parties in ${city(c)}`,
    description: (c) => `Every regular bachata social and party in ${city(c)}. Browse by night, find your local, see who's playing.`,
    path: () => '/parties',
  },
  classes: {
    title: (c) => `Bachata Classes in ${city(c)}`,
    description: (c) => `Bachata classes for every level in ${city(c)}. Beginners' courses, drop-ins, workshops and intensives from the city's teachers.`,
    path: () => '/classes',
  },
  tonight: {
    title: (c) => `Bachata Tonight in ${city(c)}`,
    description: (c) => `What's on tonight for bachata dancers in ${city(c)}. Socials, classes and workshops happening right now.`,
    path: () => '/tonight',
  },
  festivals: {
    title: () => `Bachata Festivals & Congresses`,
    description: (c) => `Upcoming bachata festivals and congresses in ${city(c)} and beyond. Weekend intensives, internationals and travel-worthy events.`,
    path: () => '/festivals',
  },
  venues: {
    title: (c) => `Bachata Venues in ${city(c)}`,
    description: (c) => city(c) === CITY_DEFAULT
      ? "Find bachata venues in London by area and date. See each venue's next event, a photo and the walk from the nearest station."
      : `Bachata venues in ${city(c)}. See each venue's next event${c.hasStations ? ', a photo and the walk from the nearest station' : ' and a photo'}.`,
    // London lives at /venues; every other city is its own page.
    path: (c) => city(c) === CITY_DEFAULT || !c.entitySlug ? '/venues' : `/city/${c.entitySlug}/venues`,
  },
  'city.map': {
    title: (c) => `Bachata Map of ${city(c)}`,
    description: (c) =>
      `Where to dance bachata in ${city(c)}: pick a day and see the venues with something on.`,
    // The real path carries the city slug, so the page passes canonicalPath and
    // this is only the fallback for a build with no city in hand.
    path: (c) => `/city/${c.entitySlug ?? 'london-gb'}/map`,
  },
  teachers: {
    title: (c) => `Bachata Teachers in ${city(c)}`,
    description: (c) => `Bachata teachers in ${city(c)} - find an instructor, browse their classes, learn their style.`,
    path: (c) => `/city/${c.entitySlug ?? 'london-gb'}/teachers`,
  },
  djs: {
    title: (c) => `Bachata DJs in ${city(c)}`,
    description: (c) => `Bachata DJs playing socials and parties in ${city(c)}. Who's on the decks and where to hear them.`,
    path: () => '/djs',
  },
  organisers: {
    title: (c) => `Bachata Organisers in ${city(c)}`,
    description: (c) => `Promoters, schools and collectives running bachata events in ${city(c)}. See their next dates.`,
    path: () => '/organisers',
  },
  dancers: {
    title: (c) => `Bachata Dancers in ${city(c)}`,
    description: (c) => `Meet the people who dance bachata in ${city(c)}. See who leads and who follows, their styles and languages, and find a dance partner.`,
    path: () => '/dancers',
  },
  discounts: {
    title: (c) => `Bachata Organisers With Upcoming Events in ${city(c)}`,
    description: (c) => `Bachata organisers with events coming up in ${city(c)} - no membership or discount programme exists yet.`,
    path: () => '/discounts',
    noindex: true,
  },
  raffles: {
    title: () => `Win Your Next Night Free - Bachata Raffles`,
    description: () => `Enter our raffles for a chance to win free bachata tickets and event passes. See who's entered, what's at stake, and when draws happen.`,
    path: () => '/raffles',
  },
  videographers: {
    title: () => `Bachata Videographers`,
    description: () => `Bachata videographers and content creators - book a shoot, see their work.`,
    path: () => '/videographers',
  },
  vendors: {
    title: () => `Bachata Vendors`,
    description: () => `Vendors serving the bachata community - shoes, clothing, accessories, services.`,
    path: () => '/vendors',
  },
  search: {
    title: () => `Search`,
    description: (c) => `Search Bachata Calendar - events, venues, teachers, organisers and DJs across ${city(c)}.`,
    path: () => '/search',
    noindex: true,
  },

  'event.detail': {
    title: (c) => `${c.entityName ?? 'Event'} - Bachata in ${city(c)}`,
    description: (c) => `${c.entityName ?? 'Bachata event'} in ${city(c)}. Dates, venue, line-up and how to attend.`,
    path: (c) => `/event/${c.entitySlug ?? ''}`,
    ogType: 'article',
  },
  'venue.detail': {
    title: (c) => `${c.entityName ?? 'Venue'} - Bachata Nights, ${city(c)}`,
    description: (c) => `${c.entityName ?? 'Bachata venue'}, ${city(c)} - bachata venue: upcoming dates, address and details.`,
    path: (c) => `/venue-entity/${c.entitySlug ?? ''}`,
  },
  'organiser.detail': {
    title: (c) => `${c.entityName ?? 'Organiser'} - Bachata Organiser, ${city(c)}`,
    description: (c) => `${c.entityName ?? 'This organiser'} runs bachata events in ${city(c)}. Upcoming dates and how to book.`,
    path: (c) => `/organisers/${c.entitySlug ?? ''}`,
    // Restores what middleware.ts emitted for organiser OG cards before
    // /organisers left its matcher (2026-09-01). Without this the default
    // 'website' silently downgrades every organiser link preview -- unfurlers
    // that branch on og:type=profile lose the profile card layout. The matcher
    // retirement note in middleware.ts checked og:image, canonical, 404 and
    // description field by field, but never og:type; this is that gap.
    // dancer.detail and dj.detail had the same gap from their own matcher
    // retirement (2026-07-06); fixed alongside this one below.
    ogType: 'profile',
  },
  // People arc S5: the three person cards come from the ONE per-role rule middleware.ts also
  // reads (./personCard). Their city is the person's own (cityDisplay), never CITY_DEFAULT.
  'teacher.detail': personSpec('teacher'),
  'dj.detail': personSpec('dj'),
  'dancer.detail': personSpec('dancer'),
  'festival.detail': {
    title: (c) => `${c.entityName ?? 'Festival'} - Bachata Festival`,
    description: (c) => `${c.entityName ?? 'This festival'} - dates, line-up, location and tickets.`,
    path: (c) => `/festival/${c.entitySlug ?? ''}`,
    ogType: 'article',
  },
  'vendor.detail': {
    title: (c) => `${c.entityName ?? 'Vendor'} - Bachata Vendor`,
    description: (c) => `${c.entityName ?? 'This vendor'} - serving the bachata community.`,
    path: (c) => `/vendors/${c.entitySlug ?? ''}`,
  },
};

export function buildSeoForRoute(routeId: string, ctx: SeoContext = {}): SeoInput {
  const spec = SPECS[routeId];
  if (!spec) {
    return {
      title: 'Bachata Calendar',
      description: `Classes, socials and festivals for ${city(ctx)}'s bachata dance community.`,
      canonical: SITE_ORIGIN,
    };
  }
  // noindex a detail route whenever there is no resolved entity — covers BOTH the
  // still-loading state AND the settled "not found" state (isLoading === false,
  // entityName == null). Keeps not-found pages out of the index: a hollow /
  // not-found page never emits a readiness signal for crawlers to snapshot.
  const noindex = (!!ctx.isLoading || !ctx.entityName) && routeId.endsWith('.detail');
  return {
    title: spec.title(ctx),
    description: spec.description(ctx),
    canonical: ctx.canonicalPath ? abs(ctx.canonicalPath) : abs(spec.path(ctx)),
    ogImage: ctx.ogImage ?? undefined,
    ogType: spec.ogType ?? 'website',
    noindex: spec.noindex || noindex || !!ctx.noindex,
  };
}
