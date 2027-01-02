/**
 * Site information architecture - single source of truth for breadcrumbs.
 *
 * Adding a new page means adding ONE entry to SITE_IA below. The
 * buildBreadcrumbs() function walks the parent chain at runtime; no other
 * file needs to know about the new page.
 *
 * Conventions
 * -----------
 * - Listings + nested listings have `path` (clickable) and optionally `parent`.
 * - Entity-bearing detail routes set `entity: true` - the final crumb's label
 *   is supplied at the call site via ctx.entityName.
 * - Flow routes (edit / create) have `parent` but no `path` (current page).
 * - `__event_parent__` is a sentinel parent for `event.detail` that the
 *   builder dispatches dynamically based on event type (party -> parties,
 *   class/workshop -> classes, festival/congress -> festivals).
 */

interface IaNode {
  /** Visible label for this crumb. For entity routes this is the placeholder
   *  shown during loading / error; the real entity name is supplied at runtime. */
  readonly label: string;
  /** Parent route id. Use the sentinel '__event_parent__' for routes whose
   *  parent depends on event type. Top-level routes have no parent. */
  readonly parent?: string;
  /** Clickable href for this route. Listings have path, detail/flow routes
   *  resolve their path from entityId via detailPath() (if provided). */
  readonly path?: string;
  /** True if this route's final crumb is an entity name (e.g. event title,
   *  dancer name) supplied via ctx.entityName at the call site. */
  readonly entity?: true;
  /** When this entity route appears as an INTERMEDIATE crumb in another chain
   *  (e.g. event.detail inside event.edit), the builder uses this to make it
   *  clickable. Returns the URL given the entityId. */
  readonly detailPath?: (entityId: string) => string;
}

export const SITE_IA = {
  // -------- Top-level listings ------------------------------------------------
  parties:          { label: 'Parties',           path: '/parties' },
  classes:          { label: 'Classes',           path: '/classes' },
  // Deliberately parentless since honest-claims P3 retired the listing that
  // used to sit above it. Do NOT give it a parent again unless that parent is
  // a live route: these crumbs are published as Schema.org BreadcrumbList
  // (PageBreadcrumb.tsx), so a dead parent becomes a 404 URL handed to search
  // engines rather than a merely cosmetic breadcrumb.
  festivals:        { label: 'Festivals',         path: '/festivals' },
  venues:           { label: 'Venues',            path: '/venues' },
  dancers:          { label: 'Dancers',           path: '/dancers' },
  videographers:    { label: 'Videographers',     path: '/videographers' },
  vendors:          { label: 'Vendors',           path: '/vendors' },
  discounts:        { label: 'Active Organisers', path: '/discounts' },
  raffles:          { label: 'Raffles',           path: '/raffles' },
  profile:          { label: 'Profile',           path: '/profile' },
  // The signed-in person's dancer home (src/pages/Account.tsx; signed-in, noindex).
  // /profile above is unrouted since 2026-09-12; only dead pages still use it.
  dancerHome:       { label: 'Your account',      path: '/account' },
  // The same home for anyone, organisers included (/account would redirect them).
  dancerProfile:    { label: 'Your dancer profile', path: '/account/dancer' },
  'dancerProfile.attendance': { label: 'My attendance', parent: 'dancerProfile' },
  // Signed-in, noindex. Not behind the dancer-first gate (an unfinished profile can still leave).
  accountSettings:  { label: 'Account settings', path: '/account/settings', parent: 'dancerHome' },
  'accountSettings.ownership': { label: 'Account ownership', path: '/account/settings/ownership', parent: 'accountSettings' },
  'accountSettings.delete': { label: 'Delete account', parent: 'accountSettings' },
  accountDeleted:   { label: 'Account deleted' },
  accountRestore:   { label: 'Your account' },
  // Signed-in, noindex (Lever 2 W1); never reaches a crawler's BreadcrumbList.
  account:          { label: 'Your account',      path: '/account/o' },
  'account.new':    { label: 'New event',         parent: 'account' },
  accountTeam:      { label: 'Team',              path: '/account/o/team', parent: 'account' },
  search:           { label: 'Search',            path: '/search' },
  faq:              { label: 'FAQ',               path: '/faq' },
  'for-organisers': { label: 'For organisers',    path: '/for-organisers' },
  privacy:          { label: 'Privacy',           path: '/privacy' },
  terms:            { label: 'Terms of use',      path: '/terms' },
  stopPhotoEmails:  { label: 'Reminder emails' },
  stopProfileReminders: { label: 'Reminder emails' },
  notFound:         { label: 'Page not found' },
  // Buyer checkout return page (flags.publicTicketing), noindex.
  ticketsThanks:    { label: 'Your tickets' },
  // A signed-in buyer's tickets (flags.publicTicketing), noindex.
  myTickets:        { label: 'My tickets', parent: 'dancerHome' },
  // Admin-only, noindex; the page passes these crumbs only to a confirmed admin.
  'admin.organisers': { label: 'Organiser access', path: '/admin/organisers' },
  'admin.organisers.frontDoor': { label: 'Add and manage', parent: 'admin.organisers' },
  'admin.teachersUnclaimed': { label: 'Teachers waiting', path: '/admin/teachers-unclaimed' },
  // /admin/teachers-unclaimed with CLAIM_ANYONE_ENABLED on: every unclaimed person. No path of its
  // own -- the address belongs to admin.teachersUnclaimed and two routes may not share one.
  'admin.peopleWaiting': { label: 'People waiting' },
  'claim.teacherLink': { label: 'Claim your profile' },
  'claim.personLink': { label: 'Claim your pages' },
  // Signed-in, noindex, linked from nowhere yet (A4 links it).
  ambassador:       { label: 'Pending review', path: '/ambassador' },
  'ambassador.review': { label: 'Review', parent: 'ambassador' },
  'invite.redeem':    { label: 'Join organiser team' },
  // /start-organiser (self sign-up), noindex.
  'organiser.start':  { label: 'List your events' },
  // Ambassador shared link landing (/join/a/:code), noindex.
  'ambassador.link':  { label: 'Your invite' },
  londonBachataGuide:{ label: 'London Guide',     path: '/london-bachata-guide' },
  learnBachataLondon:{ label: 'Learn Bachata',    path: '/learn-bachata-london' },
  bachataCounter:   { label: 'Bachata counter',  path: '/bachata-counter' },
  bachataWeekday:   { label: 'Weekday',           path: '/bachata-london', entity: true,
                      detailPath: (slug: string) => `/bachata-london-${slug}` },

  // -------- Nested listings ---------------------------------------------------
  djs:        { label: 'DJs',        path: '/djs',        parent: 'parties' },
  organisers: { label: 'Organisers', path: '/organisers', parent: 'parties' },
  teachers:   { label: 'Teachers',   path: '/teachers',   parent: 'classes' },
  // /tonight is a parties-themed quick filter - sits under Parties.
  tonight:    { label: 'Tonight',    path: '/tonight',    parent: 'parties' },
  // /city/:slug/map. No `path`: the real one carries a city slug, and this is
  // always the LAST crumb, which by the builder's own invariant never has one.
  // It sits under Venues because it IS the venue finder - the list under the
  // map is one row per venue, not per event.
  'city.map': { label: 'Map',                             parent: 'venues' },

  // -------- Entity-bearing detail routes --------------------------------------
  // entityName is supplied at the call site. The placeholder label is what
  // shows when entityName is empty AND we're not in an isLoading state.
  'venue.detail':     { label: 'Venue',     parent: 'venues',     entity: true,
                        detailPath: (id: string) => `/venue-entity/${id}` },
  'dancer.detail':    { label: 'Dancer',    parent: 'dancers',    entity: true,
                        detailPath: (id: string) => `/dancers/${id}` },
  'dj.detail':        { label: 'DJ',        parent: 'djs',        entity: true,
                        detailPath: (id: string) => `/djs/${id}` },
  'organiser.detail': { label: 'Organiser', parent: 'organisers', entity: true,
                        detailPath: (id: string) => `/organisers/${id}` },
  'teacher.detail':   { label: 'Teacher',   parent: 'teachers',   entity: true,
                        detailPath: (id: string) => `/teachers/${id}` },
  // /people/:id: one page per person, a card per role. Hangs off Search (where people are found).
  'person.detail':    { label: 'Person',    parent: 'search',     entity: true,
                        detailPath: (id: string) => `/people/${id}` },
  'vendor.detail':    { label: 'Vendor',    parent: 'vendors',    entity: true,
                        detailPath: (id: string) => `/vendors/${id}` },
  'festival.detail':  { label: 'Festival',  parent: 'festivals',  entity: true,
                        detailPath: (id: string) => `/festival/${id}` },
  // event.detail's parent is computed from eventType. The sentinel
  // '__event_parent__' tells the builder to dispatch via resolveEventParent().
  'event.detail':     { label: 'Event',     parent: '__event_parent__', entity: true,
                        detailPath: (id: string) => `/event/${id}` },
  // Search results - entityName is the quoted query string.
  'search.results':   { label: 'Results',   parent: 'search', entity: true,
                        detailPath: (q: string) => `/search?q=${encodeURIComponent(q)}` },

  // -------- Flow routes (edit / create) ---------------------------------------
  'profile.edit':              { label: 'Edit',                        parent: 'profile' },
  'profile.attendance':        { label: 'My attendance',               parent: 'profile' },
  'profile.vendorDashboard':   { label: 'Vendor dashboard',            parent: 'profile' },
  'profile.createEvent':       { label: 'Create event',                parent: 'profile' },
  'profile.createDancer':      { label: 'Create dancer profile',       parent: 'profile' },
  'profile.createTeacher':     { label: 'Create teacher profile',      parent: 'profile' },
  'profile.createDj':          { label: 'Create DJ profile',           parent: 'profile' },
  'profile.createOrganiser':   { label: 'Create organiser profile',    parent: 'profile' },
  'profile.createVideographer':{ label: 'Create videographer profile', parent: 'profile' },
  'profile.createVendor':      { label: 'Create vendor profile',       parent: 'profile' },
  // event.edit's parent is event.detail, which itself dispatches via
  // resolveEventParent(eventType). The full chain becomes:
  //   parties|classes|festivals  >  [event name]  >  Edit
  'event.edit':                { label: 'Edit',                        parent: 'event.detail' },
} as const satisfies Record<string, IaNode>;

export type RouteId = keyof typeof SITE_IA;

/**
 * Routes that REQUIRE entityName at the call site (TS-enforced).
 * Auto-derived from the SITE_IA `entity: true` flag plus the special-case
 * event.edit which inherits from event.detail.
 */
export type EntityRouteId = {
  [K in RouteId]: typeof SITE_IA[K] extends { entity: true } ? K : never;
}[RouteId] | 'event.edit';

/** Routes whose parent dispatch depends on event type. */
export type EventRouteId = 'event.detail' | 'event.edit';

/** Sentinel parent string used by event.detail. */
export const EVENT_PARENT_SENTINEL = '__event_parent__' as const;
