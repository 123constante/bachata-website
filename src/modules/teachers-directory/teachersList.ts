/**
 * The data behind the public Teachers list: one loader reads the list and the teaching
 * styles together, orders them once, and the screen never reorders them.
 */
import { supabase } from '@/integrations/supabase/client';
import { personPublicName } from '@/lib/personPublicName';
import { optimizedImageUrl } from '@/lib/imageCdn';
import { londonTodayKey } from '@/lib/londonDate';
import { STYLE_NAMES, tidyStyles } from '@/modules/areas/shared/teachingStyles';
import { OTHER_CITIES_ARGS, OTHER_CITIES_RPC } from './otherCities';
import type { OtherTeacher, TeacherFace } from './TeachersScreen';

/** How long the list waits for the styles once it has arrived. */
export const STYLES_WAIT_MS = 2000;
const ID_CHUNK = 100;

type ListRow = {
  entity_id: string;
  display_name?: string | null;
  first_name: string | null;
  surname: string | null;
  hide_surname: boolean | null;
  photo_url: string | null;
  instagram?: string | null;
  website?: string | null;
  languages?: string[] | null;
};
type OtherRow = ListRow & { city: string | null; city_slug?: string | null };

const face = (r: ListRow) => ({
  key: r.entity_id,
  name: personPublicName({ ...r, surname: r.hide_surname ? null : r.surname }) ?? '',
  photo: optimizedImageUrl(r.photo_url ?? '', 160) || null,
  href: `/teachers/${r.entity_id}`,
});

/** person_id -> tidied styles, or null when the read fails. */
async function readStyles(ids: string[]): Promise<Map<string, string[]> | null> {
  try {
    const chunks = Array.from({ length: Math.ceil(ids.length / ID_CHUNK) }, (_, i) => ids.slice(i * ID_CHUNK, (i + 1) * ID_CHUNK));
    const reads = await Promise.all(chunks.map((c) => supabase.from('teacher_role_details').select('person_id, teaching_styles').in('person_id', c)));
    const byId = new Map<string, string[]>();
    for (const { data, error } of reads) {
      if (error) return null;
      for (const row of data ?? []) {
        byId.set(row.person_id, tidyStyles((row.teaching_styles ?? []).filter((s) => s.trim())));
      }
    }
    return byId;
  } catch {
    return null;
  }
}

/** A stable number for one teacher on one day (FNV-1a). */
function dayRank(day: string, id: string): number {
  let h = 2166136261;
  for (const ch of `${day}|${id}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

/** Styles first, then Instagram/website/languages, then the rest; a new order each UK day inside each. */
export function orderTeachers<T extends { key: string; styles: string[]; extra: boolean }>(list: T[], day: string): T[] {
  const group = (t: T) => (t.styles.length ? 0 : t.extra ? 1 : 2);
  return [...list].sort((a, b) => group(a) - group(b) || dayRank(day, a.key) - dayRank(day, b.key));
}

/** `stylesMissing`: the styles read failed or timed out, so the list is not worth keeping. */
export async function loadTeachers(citySlug: string): Promise<{ teachers: TeacherFace[]; stylesMissing: boolean }> {
  const { data, error } = await supabase.rpc('get_public_teachers_list_v1', { p_city_slug: citySlug, p_limit: 200, p_offset: 0 });
  if (error) throw error;
  const rows = (data ?? []) as ListRow[];
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), STYLES_WAIT_MS); });
  const styles = rows.length ? await Promise.race([readStyles(rows.map((r) => r.entity_id)), late]) : null;
  clearTimeout(timer);
  const list = rows.map((r) => ({
    ...face(r),
    styles: styles?.get(r.entity_id) ?? [],
    extra: !!(r.instagram || r.website || r.languages?.length),
  }));
  const teachers = orderTeachers(list, londonTodayKey()).map(({ extra: _extra, ...t }) => t);
  return { teachers, stylesMissing: rows.length > 0 && !styles };
}

export type OtherCityTeacher = OtherTeacher & { citySlug: string | null };

export async function loadOtherTeachers(): Promise<OtherCityTeacher[]> {
  const { data, error } = await supabase.rpc(OTHER_CITIES_RPC, OTHER_CITIES_ARGS);
  if (error) throw error;
  return ((data ?? []) as OtherRow[]).map((r) => ({ ...face(r), city: r.city ?? '', citySlug: r.city_slug ?? null }));
}

/** The listed names first, then any stored name that is not on the list. None is dropped. */
export function styleOrderFor(teachers: TeacherFace[]): string[] {
  const off = [...new Set(teachers.flatMap((t) => t.styles))].filter((s) => !STYLE_NAMES.includes(s)).sort();
  return [...STYLE_NAMES, ...off];
}
