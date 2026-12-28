// homePolish menu sheet: which LIST ROWS the full-screen menu shows, per role.
// Pure so the per-role matrix (signed out / signed in / organiser) is one table-driven test,
// and so the sheet and any later surface read ONE mapping (CLAUDE.md: never two copies).

import { buildCityPath } from '@/lib/cityPath';

export type MenuRole = 'signedOut' | 'signedIn' | 'organiser';

export interface MenuRow {
  id: string;
  label: string;
  /** Kept from the old nav (owner: keep bobbing emojis). */
  emoji: string;
  href: string;
  external?: boolean;
  /** Bob duration for .chrome-bob-sm. */
  bob: string;
}

export interface MenuInput {
  role: MenuRole;
  signInHref: string;
  venuesHref: string;
  communityHref: string;
  accountHref: string;
  organiserHomeHref: string;
  sellTicketsHref: string;
  /** navV3 only: a My tickets row (signed out and in alike). Omitted = no row. */
  myTicketsHref?: string;
  /** navV3 only: when set, the last browse row is Instagram (id instagram) instead of Community. */
  instagramHref?: string;
}

/** signinHint: the cookie note swaps the Sign in row for an Account link (both menu sheets). */
export function withHintAccount(rows: MenuRow[], accountHref: string): MenuRow[] {
  return rows.map((r) => (r.id === 'signin' ? { ...r, id: 'account', label: 'Account', emoji: '\u{1F464}', href: accountHref } : r));
}

export function menuRows(i: MenuInput): { account: MenuRow[]; browse: MenuRow[] } {
  const account: MenuRow[] = [];
  if (i.role === 'signedOut') {
    account.push({ id: 'signin', label: 'Sign in', emoji: '\u{1F511}', href: i.signInHref, bob: '1.5s' });
  } else {
    account.push({ id: 'profile', label: 'My profile', emoji: '\u{1F464}', href: i.accountHref, bob: '1.5s' });
  }
  if (i.myTicketsHref) {
    account.push({ id: 'mytickets', label: 'My tickets', emoji: '\u{1F39F}\u{FE0F}', href: i.myTicketsHref, bob: '1.6s' });
  }
  if (i.role === 'organiser') {
    account.push({ id: 'orgdash', label: 'Organiser dashboard', emoji: '\u{1F4CB}', href: i.organiserHomeHref, bob: '1.7s' });
    account.push({ id: 'sell', label: 'Sell tickets', emoji: '\u{1F39F}\u{FE0F}', href: i.sellTicketsHref, bob: '1.9s' });
  }
  const browse: MenuRow[] = [
    { id: 'parties', label: 'London parties', emoji: '\u{1F57A}', href: '/parties', bob: '1.5s' },
    { id: 'classes', label: 'London classes', emoji: '\u{1F4DA}', href: '/classes', bob: '1.7s' },
    { id: 'dancers', label: 'Dancers', emoji: '\u{1F483}', href: '/dancers', bob: '1.4s' },
    { id: 'teachers', label: 'Teachers', emoji: '\u{1F393}', href: '/teachers', bob: '1.6s' },
    { id: 'djs', label: 'DJs', emoji: '\u{1F3A7}', href: '/djs', bob: '1.8s' },
    { id: 'organisers', label: 'Organisers', emoji: '\u{1F3AA}', href: '/organisers', bob: '1.6s' },
    { id: 'venues', label: 'Venues', emoji: '\u{1F3DB}\u{FE0F}', href: i.venuesHref, bob: '1.8s' },
    { id: 'forOrganisers', label: 'For organisers', emoji: '\u{1F4E3}', href: '/for-organisers', bob: '1.7s' },
    { id: 'festivals', label: 'Festivals', emoji: '\u{1F389}', href: '/festivals', bob: '2.1s' },
    // Site structure S2d-2: London is the only active city, so the city switch is one row
    // straight to its page (/cities redirects to /, which resolves to London home). More cities = turn this into a picker.
    { id: 'cities', label: 'City: London', emoji: '\u{1F4CD}', href: buildCityPath('london-gb'), bob: '1.9s' },
    i.instagramHref
      ? { id: 'instagram', label: 'Instagram', emoji: '\u{1F4F7}', href: i.instagramHref, external: true, bob: '2.0s' }
      : { id: 'community', label: 'Community', emoji: '\u{1F4AC}', href: i.communityHref, external: true, bob: '2.0s' },
  ];
  return { account, browse };
}

/** End-of-feed link block: Organisers, Venues, For organisers -- taken from the menu's own rows. */
export function feedEndRows(venuesHref: string): MenuRow[] {
  const { browse } = menuRows({
    role: 'signedOut', signInHref: '', venuesHref, communityHref: '',
    accountHref: '', organiserHomeHref: '', sellTicketsHref: '',
  });
  return browse.filter((r) => r.id === 'organisers' || r.id === 'venues' || r.id === 'forOrganisers');
}

export const RATE_US_URL = 'https://g.page/r/Cc1SYPxlRrkmEBE/review';

export const SUPPORT_LINKS: { label: string; href: string }[] = [
  { label: '£3', href: 'https://buy.stripe.com/9B6fZgbh87ft8hicYc9R601' },
  { label: '£5', href: 'https://buy.stripe.com/28EeVc1Gy8jx1SU4rG9R600' },
  { label: '£10', href: 'https://buy.stripe.com/eVq7sKad4gQ3gNO4rG9R602' },
];
