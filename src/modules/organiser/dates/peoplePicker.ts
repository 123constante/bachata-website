import { withPublicNames } from '@/lib/publicDancerNames';
import { supabase } from '@/integrations/supabase/client';
import { PEOPLE_ROLE_LABEL, type PeopleRole } from '@/modules/organiser/shared/programmeModel';
import { browsePeoplePage, PEOPLE_BROWSE_PAGE, searchPeople, type PersonResult } from '@/modules/organiser/shared/selfServeApi';

/**
 * The people picker shows each person by the name the LINE-UP will show once
 * saved. organiser_search_people_v1 names a teacher by first name + surname, but
 * the line-up reader (resolve_person_v1) shows a teacher's profile display_name
 * first, so "John Otaran" was picked and "Dj O" read back after save. A DJ's
 * search name already prefers the DJ name, as the line-up does.
 */

/** The dancer_profiles columns the line-up name is built from. */
export interface ProfileNames {
  id: string;
  display_name: string | null;
  first_name: string | null;
  surname: string | null;
  avatar_url?: string | null;
}

export interface PickerRow {
  id: string;
  /** What the line-up shows after save: the row's name and what is put on the session. */
  name: string;
  /** Role word first, then the full name when the line-up name differs, then the place when known. */
  sublabel: string;
  /** Profile photo, or null (the picker then shows coloured initials). */
  avatarUrl: string | null;
}

const clean = (v: string | null | undefined) => (v ?? '').trim();

export function pickerRow(result: PersonResult, role: PeopleRole, profile?: ProfileNames | null): PickerRow {
  const fullName = profile ? clean(`${clean(profile.first_name)} ${clean(profile.surname)}`) : '';
  const name = role === 'teaching' && profile ? clean(profile.display_name) || fullName || result.name : result.name;
  const known = fullName || (role === 'teaching' ? result.name : '');
  const differs = !!known && known.toLowerCase() !== name.toLowerCase();
  const sublabel = [PEOPLE_ROLE_LABEL[role], differs ? known : null, result.place].filter(Boolean).join(' \u00b7 ');
  return { id: result.id, name, sublabel, avatarUrl: clean(profile?.avatar_url) || null };
}

/** The search, then ONE read of the line-up names for its results. A failed read keeps the search names. */
export async function searchPickerRows(term: string, role: PeopleRole): Promise<PickerRow[]> {
  return pickerRowsFor(await searchPeople(term, role), role);
}

/** ONE read of the line-up names for a list of people, then the rows. A failed read keeps the search names. */
async function pickerRowsFor(results: PersonResult[], role: PeopleRole): Promise<PickerRow[]> {
  if (results.length === 0) return [];
  let byId = new Map<string, ProfileNames>();
  try {
    const { data, error } = await supabase
      .from('dancer_profiles')
      .select('id, first_name, avatar_url')
      .in('id', results.map((r) => r.id));
    if (!error && Array.isArray(data)) byId = new Map((await withPublicNames(data)).map((p) => [p.id, p as ProfileNames]));
  } catch {
    // keep the search names
  }
  return results.map((r) => pickerRow(r, role, byId.get(r.id)));
}

/** Photos for already-saved people, from the same dancer_profiles.avatar_url the picker reads. A failed read gives {} (initials stay). */
export async function loadAvatarUrls(ids: string[]): Promise<Record<string, string | null>> {
  if (ids.length === 0) return {};
  try {
    const { data, error } = await supabase.from('dancer_profiles').select('id, avatar_url').in('id', ids);
    if (error || !Array.isArray(data)) return {};
    const out: Record<string, string | null> = {};
    for (const r of data as Array<{ id: string; avatar_url?: string | null }>) out[r.id] = clean(r.avatar_url) || null;
    return out;
  } catch {
    return {};
  }
}

export const pickerQueryKey = (role: PeopleRole, term: string) => ['organiser-people-picker', role, term] as const;

export const browseQueryKey = (role: PeopleRole) => ['organiser-people-browse', role] as const;
const BROWSE_MAX_PAGES = 2;

/** Everyone holding the role, no typing: pages of 100 until a short page (at most 200 people), sorted by shown name. */
export async function browsePickerRows(role: PeopleRole): Promise<PickerRow[]> {
  const all: PersonResult[] = [];
  for (let page = 0; page < BROWSE_MAX_PAGES; page += 1) {
    const { rows, count } = await browsePeoplePage(role, page * PEOPLE_BROWSE_PAGE);
    all.push(...rows);
    if (count < PEOPLE_BROWSE_PAGE) break;
  }
  const rows = await pickerRowsFor(all, role);
  return rows.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
}
