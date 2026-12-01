// Person page template model (ARC docs/person-page/ARC.md, DATA CONTRACT). ONE pure function builds everything
// the screen shows; a view only renders this. No I/O, no React, no date formatting in a view.
// S1a: the teacher role card is real; DJ and dancer are { kind: 'pending' } until S3.
import { instagramUrl, normalizeUrl } from '@/components/dj/djFormat';
import { nationalityCountryName } from '@/components/people/nationality';
import { languageNames } from '@/lib/languageNames';
import { resolvePublicName } from '@/lib/publicName';
import { PUBLIC_LINK_REL } from '@/lib/organiserLinkLabels';
import { hrefFor, orderedRoles, type PersonRole } from '@/lib/searchEntities';
import { roleTagsFor } from '../badges';
import { cityLabel, dateLabel, dayNumber, flagCode, initials, plural, timeLabel, wallDayOf } from '../facts';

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
    levels?: readonly (string | null)[] | null;
  };
  classes: readonly TemplateClass[];
  /** londonTodayKey(); passed in so the model stays pure. */
  today: string;
};

export type TemplateTab = { key: PersonRole | 'team'; label: string; href: string; current: boolean };
export type TemplateLink = { label: string; href: string; rel: string };
export type TemplateClassRow = { eventId: string; day: string | null; date: string | null; time: string | null; name: string; venue: string | null };

export type RoleCard =
  | { kind: 'pending'; role: PersonRole }
  | {
      kind: 'teacher';
      title: string;
      headline: string | null;
      styles: string[];
      levels: string[];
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

/** Same page, however it was typed: no scheme, no www, no trailing slash, no query. */
const sameUrl = (a: string, b: string): boolean => {
  const k = (u: string) => u.toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/[?#].*$/, '').replace(/\/+$/, '');
  return k(a) === k(b);
};

/** "@anna" from "anna", "@anna" or "https://www.instagram.com/anna/?hl=en". */
const handleOf = (raw: string, href: string): string => {
  const bare = raw.trim();
  if (/^@?[A-Za-z0-9._]{1,30}$/.test(bare)) return `@${bare.replace(/^@/, '')}`;
  const m = /instagram\.com\/([A-Za-z0-9._]+)/i.exec(href);
  return m ? `@${m[1]}` : href.replace(/^https?:\/\/(www\.)?/, '').replace(/\/+$/, '');
};

const isCancelled = (c: TemplateClass): boolean => c.cancelled === true || /^cancel/i.test(c.status ?? '');

function teacherCard(p: PersonTemplateInput): RoleCard {
  const years = typeof p.row.years_teaching === 'number' && p.row.years_teaching >= 1 ? Math.floor(p.row.years_teaching) : null;
  const styles = list(p.row.teaching_styles);
  const levels = list(p.row.levels);
  const next = p.classes
    .filter((c) => c.event_id && !isCancelled(c) && (wallDayOf(c.event_start_time) ?? '') >= p.today)
    .sort((x, y) => (x.event_start_time ?? '').localeCompare(y.event_start_time ?? ''))
    .slice(0, MAX_NEXT_CLASSES)
    .map((c) => ({
      eventId: c.event_id,
      day: dayNumber(c.event_start_time),
      date: dateLabel(wallDayOf(c.event_start_time)),
      time: timeLabel(c.event_start_time),
      name: text(c.event_name) ?? 'Class',
      venue: text(c.event_location),
    }));
  const empty = !years && !styles.length && !levels.length && !next.length;
  return {
    kind: 'teacher',
    title: 'Teacher',
    headline: years ? `${plural(years, 'year')} teaching` : null,
    styles,
    levels,
    next,
    noClassesNote: 'No classes coming up',
    emptyNote: empty ? 'No teaching details or classes added yet.' : null,
  };
}

function tabsOf(p: PersonTemplateInput): TemplateTab[] {
  const have = orderedRoles(p.roles);
  const roleTabs: TemplateTab[] = roleTagsFor({ id: p.id, roles: have, djName: null, djHasUpcoming: false, nextGigDate: null }, { teacherPagesOpen: p.teacherPagesOpen })
    .filter((t): t is typeof t & { href: string } => t.href !== null)
    .map((t) => ({ key: t.role, label: t.label, href: t.href, current: t.role === p.role }));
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
  const igHref = instagramUrl(p.row.instagram);
  const webHref = normalizeUrl(p.row.website);
  const langs = languageNames(p.row.languages);
  return {
    top: { name, initials: initials(name), city: cityLabel(p.row.city), flag },
    tabs: tabsOf(p),
    roleCard: p.role === 'teacher' ? teacherCard(p) : { kind: 'pending', role: p.role },
    about: {
      bio: p.row.bio?.trim() || null,
      from: flag ? nationalityCountryName(flag) : null,
      languages: langs.length ? langs.join(', ') : null,
      instagram: igHref ? { label: handleOf(p.row.instagram ?? '', igHref), href: igHref, rel: PUBLIC_LINK_REL } : null,
      website: webHref && !(igHref && sameUrl(webHref, igHref)) ? { label: webHref.replace(/^https?:\/\/(www\.)?/, '').replace(/\/+$/, ''), href: webHref, rel: PUBLIC_LINK_REL } : null,
    },
  };
}
