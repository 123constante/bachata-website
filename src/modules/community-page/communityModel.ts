// Meet the Community (flag communityPage): the data rules, kept out of the page so they test alone.
// Rows: get_all_profiles_v1 (dancer / dj / teacher; one row per person per role) plus the
// /organisers directory read, because the RPC returns no organiser rows on prod (it reads
// `entities`, organisers live in `organiser_profiles`). No RPC change, no new table.
import { supabase } from '@/integrations/supabase/client';
import { hrefForRole } from '@/modules/person-page/badges';
import { peopleChipRows } from '@/modules/people-directory/PeopleChips';
import type { OrgRow } from '@/lib/organiserDirectoryList';
import { fetchDancerDirectoryHiddenIds } from '@/lib/dancerDirectoryHiddenIds';

export type CommunityRole = 'dancer' | 'dj' | 'teacher' | 'organiser';
const COMMUNITY_ROLE_ORDER: readonly CommunityRole[] = ['dancer', 'dj', 'teacher', 'organiser'];
const COMMUNITY_ROLE_LABEL: Record<CommunityRole, string> = {
  dancer: 'Dancer', dj: 'DJ', teacher: 'Teacher', organiser: 'Organiser',
};

export type CommunityPerson = {
  key: string;
  id: string;
  /** The primary role: the highest-priority one (dancer, dj, teacher, organiser). Drives href and the view event. */
  role: CommunityRole;
  /** Every role this person has, in COMMUNITY_ROLE_ORDER. One cell per person. */
  roles: CommunityRole[];
  name: string;
  photo: string | null;
  city: string | null;
  href: string;
  /** The profile type the link opens (emitProfileView). */
  viewType: CommunityRole;
};

type RawProfile = {
  profile_id?: unknown; role?: unknown; display_name?: unknown;
  photo_url?: unknown; city_name?: unknown; is_active?: unknown;
};

const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null);
const isRole = (v: unknown): v is CommunityRole => typeof v === 'string' && (COMMUNITY_ROLE_ORDER as readonly string[]).includes(v);

/** Keep dancer / dj / teacher rows with a name; dancers also need a photo (today's /dancers rule). */
export function profileRows(
  raw: unknown,
  opts: { teacherPagesOpen: boolean; isDancer?: (id: string) => boolean },
): CommunityPerson[] {
  if (!Array.isArray(raw)) return [];
  const out: CommunityPerson[] = [];
  const seen = new Set<string>();
  for (const r of raw as RawProfile[]) {
    if (!r || typeof r !== 'object') continue;
    const id = str(r.profile_id);
    const name = str(r.display_name);
    const role = r.role;
    if (!id || !name || !isRole(role) || role === 'organiser') continue;
    if (r.is_active === false) continue;
    const photo = str(r.photo_url);
    if (!photo) continue;
    if (role === 'dancer' && opts.isDancer && !opts.isDancer(id)) continue;
    if (seen.has(`${role}:${id}`)) continue;
    seen.add(`${role}:${id}`);
    // A teacher is a dancer_profiles row too: while teacher pages are closed, the dancer page opens.
    const teacherHref = role === 'teacher' ? hrefForRole('teacher', id, opts) : null;
    const viewType: CommunityRole = role === 'teacher' && !teacherHref ? 'dancer' : role;
    const href = teacherHref ?? hrefForRole(viewType === 'dj' ? 'dj' : 'dancer', id, opts);
    out.push({ key: `${role}:${id}`, id, role, roles: [role], name, photo, city: str(r.city_name), href, viewType });
  }
  return out;
}

export function organiserRows(rows: readonly OrgRow[] | undefined): CommunityPerson[] {
  const seen = new Set<string>();
  return (rows ?? []).flatMap((o) => {
    const name = str(o.name);
    if (!o.id || !name || !str(o.avatar_url) || seen.has(o.id)) return [];
    seen.add(o.id);
    return [{
      key: `organiser:${o.id}`, id: o.id, role: 'organiser' as const, roles: ['organiser' as const], name,
      photo: str(o.avatar_url), city: str(o.cities?.name ?? null),
      href: o.slug ? `/organisers/${o.slug}` : `/organisers/${o.id}`, viewType: 'organiser' as const,
    }];
  });
}

/** The role line under a name: DJ, Teacher, Organiser only (never "Dancer"), joined with a middle dot. */
export function roleText(roles: readonly CommunityRole[]): string {
  return COMMUNITY_ROLE_ORDER.filter((r) => r !== 'dancer' && roles.includes(r)).map((r) => COMMUNITY_ROLE_LABEL[r]).join(' \u00B7 ');
}

/** Role line for a cell: non-dancer roles, or the word Dancer (softer grey) when the person is only a dancer. */
export function roleLine(roles: readonly CommunityRole[]): { text: string; dancerOnly: boolean } {
  const text = roleText(roles);
  return text ? { text, dancerOnly: false } : { text: 'Dancer', dancerOnly: true };
}

const nameKey = (n: string) => n.trim().toLowerCase();

/**
 * One cell per person. Merge key, in order: (a) same profile_id (profile rows only);
 * (b) same photo AND same lower-cased name (never photo alone, never name alone).
 * Organisers merge into a person only by rule (b).
 */
export function mergePeople(rows: readonly CommunityPerson[]): CommunityPerson[] {
  const parent = rows.map((_, i) => i);
  const find = (i: number): number => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  const join = (a: number, b: number) => { const ra = find(a); const rb = find(b); if (ra !== rb) parent[Math.max(ra, rb)] = Math.min(ra, rb); };
  const byId = new Map<string, number>();
  const byPhotoName = new Map<string, number>();
  rows.forEach((r, i) => {
    if (r.role !== 'organiser') {
      const at = byId.get(r.id);
      if (at === undefined) byId.set(r.id, i); else join(at, i);
    }
    if (r.photo) {
      const k = `${r.photo}\u0000${nameKey(r.name)}`;
      const at = byPhotoName.get(k);
      if (at === undefined) byPhotoName.set(k, i); else join(at, i);
    }
  });
  const groups = new Map<number, CommunityPerson[]>();
  rows.forEach((r, i) => { const g = groups.get(find(i)); if (g) g.push(r); else groups.set(find(i), [r]); });
  return [...groups.values()].map((members) => {
    const ranked = [...members].sort((a, b) => COMMUNITY_ROLE_ORDER.indexOf(a.role) - COMMUNITY_ROLE_ORDER.indexOf(b.role));
    const lead = ranked[0];
    const roles = COMMUNITY_ROLE_ORDER.filter((r) => members.some((m) => m.roles.includes(r)));
    const name = members.reduce((best, m) => (m.name.length > best.length ? m.name : best), members[0].name);
    return { ...lead, key: members[0].key, name, photo: members.find((m) => m.photo)?.photo ?? null, roles };
  });
}

/** Mockup order: Dancers, DJs, Teachers, Organisers; inside a role photos first, then name A-Z, then id. */
export function sortCommunity(rows: readonly CommunityPerson[]): CommunityPerson[] {
  return [...rows].sort((a, b) =>
    COMMUNITY_ROLE_ORDER.indexOf(a.role) - COMMUNITY_ROLE_ORDER.indexOf(b.role)
    || Number(!a.photo) - Number(!b.photo)
    || a.name.localeCompare(b.name)
    || a.id.localeCompare(b.id));
}

export type StripCard = {
  id: 'teachers' | 'djs' | 'organisers';
  title: string;
  blurb: string;
  href: string;
  count: number;
  faces: CommunityPerson[];
};

const CARD_DEFS: Array<{ id: StripCard['id']; role: CommunityRole; blurb: string }> = [
  { id: 'teachers', role: 'teacher', blurb: 'Find a class or a private lesson' },
  { id: 'djs', role: 'dj', blurb: 'Who plays where, and their sets' },
  { id: 'organisers', role: 'organiser', blurb: 'Every night and festival host' },
];

/** Teachers, DJs, Organisers; a closed directory has no card (peopleChipRows owns the open rules). */
export function stripCards(
  pathname: string,
  open: { organisers: boolean },
  people: readonly CommunityPerson[],
): StripCard[] {
  const chips = peopleChipRows(pathname, open);
  return CARD_DEFS.flatMap((d) => {
    const chip = chips.find((c) => c.id === d.id);
    if (!chip) return [];
    const mine = people.filter((p) => p.roles.includes(d.role));
    if (mine.length === 0) return [];
    return [{
      id: d.id, title: chip.label, blurb: d.blurb, href: chip.href,
      count: mine.length, faces: mine.filter((p) => p.photo).slice(-4),
    }];
  });
}

const peopleCount = (n: number) => (n === 1 ? '1 person' : `${n} people`);

const PAGE = 1000;
const KEEP_ROLES = ['dancer', 'dj', 'teacher'];

/** All dancer / dj / teacher rows, paged so a server row cap can never cut a role off. */
export async function fetchCommunityProfiles(): Promise<unknown[]> {
  const rpc = supabase.rpc.bind(supabase) as unknown as (fn: string) => {
    in: (col: string, v: string[]) => { order: (c: string) => { order: (c: string) => { range: (a: number, b: number) => Promise<{ data: unknown; error: { message: string } | null }> } } };
  };
  // B100: throws on a failed read, so the page shows its error box, never the unfiltered list.
  const hidden = new Set(await fetchDancerDirectoryHiddenIds(supabase));
  const all: unknown[] = [];
  for (let from = 0; from < 20 * PAGE; from += PAGE) {
    const { data, error } = await rpc('get_all_profiles_v1').in('role', KEEP_ROLES).order('role').order('profile_id').range(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    const page = Array.isArray(data) ? data : [];
    all.push(...page);
    if (page.length < PAGE) break;
  }
  return all.filter((row) => !hidden.has((row as { profile_id: string }).profile_id));
}
