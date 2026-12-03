// Person page template model (ARC docs/person-page/ARC.md, DATA CONTRACT). ONE pure function builds everything
// the screen shows; a view only renders this. No I/O, no React, no date formatting in a view.
// The teacher, DJ and dancer role cards are all real (S3-1); views for DJ and dancer come in S3-2 / S3-3.
import { instagramUrl, normalizeUrl } from '@/components/dj/djFormat';
import { nationalityCountryName } from '@/components/people/nationality';
import { checkInstagramField, instagramProfileLinkHandle, instagramProfileUrl } from '@/lib/instagramHandle';
import { resolvePublicName } from '@/lib/publicName';
import { PUBLIC_LINK_REL } from '@/lib/organiserLinkLabels';
import { rolePagePath } from '../personRoles';
import { hrefFor, orderedRoles, type PersonRole } from '@/lib/searchEntities';
import { roleTagsFor } from '../badges';
import { cityLabel, countLabel, dateLabel, dayNumber, flagCode, initials, languageLine, plural, stageName, timeLabel, wallDayOf, yearsDancingLine } from '../facts';

export const MAX_NEXT_CLASSES = 3;

export type TemplateClass = {
  event_id: string;
  event_name: string | null;
  event_start_time: string | null;
  event_location: string | null;
  cancelled?: boolean | null;
  status?: string | null;
};

export type PersonTemplateInput = {
  /** The tab being shown. */
  role: PersonRole;
  /** The person id (hrefs for the role tabs). */
  id: string;
  /** The slug the page was opened with (ARC rule 3: slug URLs). Absent/blank = tabs fall back to the id. */
  slug?: string | null;
  /** get_public_person_roles_v1 roles, any order / spelling. */
  roles: readonly string[] | null | undefined;
  teacherPagesOpen: boolean;
  /** First organiser by get_public_person_organisers_v1's own order, or null = no Team tab. */
  team: { id: string; name?: string | null } | null | undefined;
  row: {
    entity_id?: string | null;
    first_name?: string | null;
    surname?: string | null;
    display_name?: string | null;
    city?: string | null;
    nationality_code?: string | null;
    /** dancer_profiles.bio. NEVER get_public_dj_v1.bio (that is the admin Description). */
    bio?: string | null;
    languages?: readonly unknown[] | null;
    instagram?: string | null;
    website?: string | null;
    years_teaching?: number | null;
    teaching_styles?: readonly (string | null)[] | null;
    /** get_public_dj_v1.dj_name (DJ tab). The DJ `bio` field is deliberately NOT an input: About reads `row.bio` only. */
    dj_name?: string | null;
    /** get_public_dj_v1.genres (DJ tab). */
    genres?: readonly (string | null)[] | null;
  };
  /**
   * The one "next events" list: the teacher tab passes classes, the DJ tab passes
   * `useProfileProgramAppearances('dj')` gigs. Same shape either way.
   */
  classes: readonly TemplateClass[];
  /**
   * Dancer tab extras (S3-3 maps them from `DancerPublicViewModel`, `src/modules/profile/dancerPublicProfile.ts`):
   * yearsDancing = yearsDancing; danceRole = partnerRole; styles = favoriteStyles; songs = favoriteSongs;
   * achievements = achievements; partner.looking = lookingForPartner; partner.role = partnerSearchRole;
   * partner.levels = partnerSearchLevel; partner.yearsMin/yearsMax = partnerYearsMin/Max;
   * partner.goals = partnerPracticeGoals; partner.note = partnerDetailsText.
   */
  dancer?: {
    yearsDancing?: string | null;
    danceRole?: string | null;
    styles?: readonly (string | null)[] | null;
    songs?: readonly (string | null)[] | null;
    achievements?: readonly (string | null)[] | null;
    partner?: {
      looking: boolean;
      role?: string | null;
      levels?: readonly (string | null)[] | null;
      yearsMin?: number | null;
      yearsMax?: number | null;
      goals?: readonly (string | null)[] | null;
      note?: string | null;
    } | null;
  } | null;
  /** londonTodayKey(); passed in so the model stays pure. */
  today: string;
};

export type TemplateTab = { key: PersonRole | 'team'; label: string; href: string; current: boolean };
export type TemplateLink = { label: string; href: string; rel: string };
export type TemplateClassRow = { eventId: string; day: string | null; month: string | null; date: string | null; time: string | null; name: string; venue: string | null };

export type RoleCard =
  | {
      kind: 'dj';
      title: 'DJ';
      headline: string | null;
      djName: string | null;
      genres: string[];
      next: TemplateClassRow[];
      noEventsNote: 'No gigs coming up';
      emptyNote: string | null;
    }
  | {
      kind: 'dancer';
      title: 'Dancer';
      headline: string | null;
      rows: { label: string; value: string }[];
      styles: string[];
      songs: string[];
      achievements: string[];
      partner: { title: string; lines: { label: string; value: string }[]; note: string | null } | null;
      emptyNote: string | null;
    }
  | {
      kind: 'teacher';
      title: string;
      headline: string | null;
      styles: string[];
      next: TemplateClassRow[];
      /** Shown when `next` is empty. */
      noClassesNote: string;
      /** Zero facts and zero classes: the one note saying what is missing (never a blank box). */
      emptyNote: string | null;
    };

export type PersonTemplateModel = {
  top: { name: string | null; initials: string; city: string | null; flag: string | null };
  tabs: TemplateTab[];
  roleCard: RoleCard;
  about: { bio: string | null; from: string | null; languages: string | null; instagram: TemplateLink | null; website: TemplateLink | null };
};

const text = (v: string | null | undefined): string | null => (typeof v === 'string' && v.trim() ? v.trim().replace(/\s+/g, ' ') : null);
const list = (v: readonly (string | null)[] | null | undefined): string[] => [...new Set((v ?? []).map((s) => text(s)).filter((s): s is string => !!s))];

const IG_HOST = /^(https?:\/\/)?(www\.|m\.)?instagram\.com(\/|$)/i;

/**
 * The Instagram and Website rows from the two stored boxes (ARC "S2 decisions", W1). The handle always comes
 * from the field's own rule (checkInstagramField, www. and m. both), so a post or reel link is never a handle.
 */
function linkRows(instagram: string | null | undefined, website: string | null | undefined): { instagram: TemplateLink | null; website: TemplateLink | null } {
  const ig = instagram && instagram.trim() ? checkInstagramField(instagram) : null;
  let handle = ig && ig.ok ? ig.handle : null;
  const webHref = normalizeUrl(website);
  const rawWeb = (website ?? '').trim();
  const igRow = (h: string): TemplateLink => ({ label: `@${h}`, href: instagramUrl(h) ?? `https://instagram.com/${h}`, rel: PUBLIC_LINK_REL });
  let web: TemplateLink | null = null;
  if (webHref && IG_HOST.test(rawWeb)) {
    const wh = instagramProfileLinkHandle(rawWeb);
    if (wh) {
      if (!handle) handle = wh;
      else if (wh !== handle) web = { label: `@${wh}`, href: instagramProfileUrl(wh), rel: PUBLIC_LINK_REL };
    }
  } else if (webHref) {
    web = { label: webHref.replace(/^https?:\/\/(www\.)?/, '').replace(/\/+$/, ''), href: webHref, rel: PUBLIC_LINK_REL };
  }
  return { instagram: handle ? igRow(handle) : null, website: web };
}

/** "2026-12-03 19:30", one sortable key whatever the T / space mix. */
const classKey = (raw: string | null | undefined): string => `${wallDayOf(raw) ?? ''} ${timeLabel(raw) ?? ''}`;

const isCancelled = (c: TemplateClass): boolean => c.cancelled === true || /^cancel/i.test(c.status ?? '');

const upcoming = (p: PersonTemplateInput): TemplateClass[] =>
  p.classes.filter((c) => c.event_id && !isCancelled(c) && (wallDayOf(c.event_start_time) ?? '') >= p.today);

const MONTHS_SHORT = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const monthShort = (raw: string | null | undefined): string | null => {
  const key = wallDayOf(raw);
  return key ? MONTHS_SHORT[Number(key.slice(5, 7)) - 1] ?? null : null;
};
/** "Thursday 11 February 2027": this row only (dateLabel stays year-less for other pages). */
const dateLabelWithYear = (raw: string | null | undefined): string | null => {
  const key = wallDayOf(raw);
  const base = dateLabel(key);
  return key && base ? `${base} ${key.slice(0, 4)}` : base;
};

/** Upcoming, not cancelled, soonest first, max 3, London date rule. Shared by the teacher (classes) and DJ (gigs) cards. */
function nextEvents(p: PersonTemplateInput, fallbackName: string): TemplateClassRow[] {
  return upcoming(p)
    .sort((x, y) => classKey(x.event_start_time).localeCompare(classKey(y.event_start_time)) || (x.event_id < y.event_id ? -1 : x.event_id > y.event_id ? 1 : 0))
    .slice(0, MAX_NEXT_CLASSES)
    .map((c) => ({
      eventId: c.event_id,
      day: dayNumber(c.event_start_time),
      month: monthShort(c.event_start_time),
      date: dateLabelWithYear(c.event_start_time),
      time: timeLabel(c.event_start_time),
      name: text(c.event_name) ?? fallbackName,
      venue: text(c.event_location),
    }));
}

function djCard(p: PersonTemplateInput): RoleCard {
  const djName = stageName(p.row.dj_name);
  const genres = list(p.row.genres);
  const next = nextEvents(p, 'Gig');
  const count = upcoming(p).length; // headline counts every upcoming gig, not just the 3 shown
  return {
    kind: 'dj',
    title: 'DJ',
    headline: countLabel(count, 'gigs coming up'),
    djName,
    genres,
    next,
    noEventsNote: 'No gigs coming up',
    emptyNote: !djName && !genres.length && !next.length ? 'No DJ details or gigs added yet.' : null,
  };
}

const wholeYears = (n: number | null | undefined): number | null => (typeof n === 'number' && Number.isInteger(n) && n >= 0 ? n : null);

function partnerYears(minRaw: number | null | undefined, maxRaw: number | null | undefined): string | null {
  let min = wholeYears(minRaw);
  let max = wholeYears(maxRaw);
  if (min !== null && max !== null && min > max) [min, max] = [max, min];
  if (min !== null && max !== null) return min === 0 && max === 0 ? null : `${min} to ${max} years`;
  if (min !== null) return min > 0 ? `${min}+ years` : null;
  if (max !== null) return `Up to ${max} years`;
  return null;
}

function dancerCard(p: PersonTemplateInput): RoleCard {
  const d = p.dancer ?? null;
  const headline = yearsDancingLine(d?.yearsDancing);
  const role = text(d?.danceRole);
  const rows = role ? [{ label: 'Dances as', value: role }] : [];
  const styles = list(d?.styles);
  const songs = list(d?.songs);
  const achievements = list(d?.achievements);
  let partner: Extract<RoleCard, { kind: 'dancer' }>['partner'] = null;
  if (d?.partner?.looking === true) {
    const pr = d.partner;
    const lines = [
      { label: 'Role', value: text(pr.role) },
      { label: 'Level', value: list(pr.levels).join(', ') || null },
      { label: 'Partner experience', value: partnerYears(pr.yearsMin, pr.yearsMax) },
      { label: 'Goals', value: list(pr.goals).join(', ') || null },
    ].filter((l): l is { label: string; value: string } => !!l.value);
    partner = { title: 'Looking for a partner', lines, note: text(pr.note) };
  }
  const empty = !headline && !rows.length && !styles.length && !songs.length && !achievements.length && !partner;
  return {
    kind: 'dancer',
    title: 'Dancer',
    headline,
    rows,
    styles,
    songs,
    achievements,
    partner,
    emptyNote: empty ? 'No dancing details added yet.' : null,
  };
}

function teacherCard(p: PersonTemplateInput): RoleCard {
  const years = typeof p.row.years_teaching === 'number' && p.row.years_teaching >= 1 ? Math.floor(p.row.years_teaching) : null;
  const styles = list(p.row.teaching_styles);
  const next = nextEvents(p, 'Class');
  const empty = !years && !styles.length && !next.length;
  return {
    kind: 'teacher',
    title: 'Teacher',
    headline: years ? `${plural(years, 'year')} teaching` : null,
    styles,
    next,
    noClassesNote: 'No classes coming up',
    emptyNote: empty ? 'Styles, levels and years teaching not filled in yet.' : null,
  };
}

function tabsOf(p: PersonTemplateInput): TemplateTab[] {
  const have = orderedRoles(p.roles);
  const slug = p.slug?.trim() || null;
  const roleTabs: TemplateTab[] = roleTagsFor({ id: p.id, roles: have, djName: null, djHasUpcoming: false, nextGigDate: null }, { teacherPagesOpen: p.teacherPagesOpen })
    .filter((t): t is typeof t & { href: string } => t.href !== null)
    .map((t) => ({ key: t.role, label: t.label, href: slug ? rolePagePath(t.role, slug) : t.href, current: t.role === p.role }));
  const team: TemplateTab[] = p.team?.id ? [{ key: 'team', label: 'Team', href: hrefFor('organiser', p.team.id), current: false }] : [];
  const all = [...roleTabs, ...team];
  return all.length >= 2 ? all : [];
}

export function personTemplateModel(p: PersonTemplateInput): PersonTemplateModel {
  const name = resolvePublicName({
    id: p.row.entity_id ?? p.id,
    display_name: p.row.display_name,
    first_name: p.row.first_name,
    surname: p.row.surname,
  });
  const flag = flagCode(p.row.nationality_code);
  const links = linkRows(p.row.instagram, p.row.website);
  return {
    top: { name, initials: initials(name), city: cityLabel(p.row.city), flag },
    tabs: tabsOf(p),
    roleCard: p.role === 'teacher' ? teacherCard(p) : p.role === 'dj' ? djCard(p) : dancerCard(p),
    about: {
      bio: p.row.bio?.trim() || null,
      from: flag ? nationalityCountryName(flag) : null,
      languages: languageLine(p.row.languages),
      instagram: links.instagram,
      website: links.website,
    },
  };
}
