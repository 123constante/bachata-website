/**
 * The teacher page's one read and row mapping, shared by src/pages/TeacherProfile.tsx
 * (in the browser) and app/routes/teachers.tsx (server render), under ['teacher-profile', id].
 */
import { supabase } from '@/integrations/supabase/client';
import { flags } from '@/lib/featureFlags';
import { isFunctionMissing } from '@/lib/missingFunction';

/** The message of a genuine miss: the page shows it, the loader turns it into a 404. */
export const TEACHER_NOT_FOUND = 'Teacher not found';

export type TeacherRow = {
  id: string;
  display_name?: string | null;
  first_name: string | null;
  surname: string | null;
  hide_surname: boolean | null;
  photo_url: string | null;
  teaching_styles: string[] | null;
  years_teaching: number | null;
  offers_group: boolean | null;
  offers_private: boolean | null;
  private_lesson_types: string[] | null;
  private_lesson_locations: string[] | null;
  private_travel_distance: number | null;
  travel_willingness: string | null;
  instagram: string | null;
  facebook: string | null;
  website: string | null;
  public_email: string | null;
  phone: string | null;
  nationality: string | null;
  /** People arc S4: the world draws the flag from this (the old page printed `nationality` as text). */
  nationality_code: string | null;
  languages: string[] | null;
  achievements: string[] | null;
  availability: string | null;
  faq: string | null;
  journey: string | null;
  gallery_urls: string[] | null;
  person_entity_id: string | null;
  city: { name: string } | null;
  /** dancer_profiles.bio (person template About me). Optional: only the template branch reads it. */
  bio?: string | null;
  /** The v2 reader only (flags.teacherDancer). Absent = the answer came from v1. */
  lessons?: TeacherLessons | null;
  /** A teacher's WhatsApp is public (v2 reader only). */
  whatsapp?: string | null;
  ask_choice?: string | null;
};

/** get_public_teacher_detail_v2 `lessons`: the stored words, unchanged. */
type TeacherLessons = {
  kinds: string[];
  places: string[];
  lessons_area: string | null;
  travel_miles: number | null;
  from_price_gbp: number | null;
  beginners_welcome: boolean | null;
  no_partner_needed: boolean | null;
  first_lesson_offer: string | null;
  first_lesson_text: string | null;
  teaches: string | null;
};

type Json = Record<string, unknown>;
const isObj = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);
const words = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v : null);
const num = (v: unknown): number | null => (typeof v === 'number' ? v : null);
const bool = (v: unknown): boolean | null => (typeof v === 'boolean' ? v : null);
const lessonsFrom = (v: unknown): TeacherLessons | null => (isObj(v) ? {
  kinds: words(v.kinds),
  places: words(v.places),
  lessons_area: str(v.lessons_area),
  travel_miles: num(v.travel_miles),
  from_price_gbp: num(v.from_price_gbp),
  beginners_welcome: bool(v.beginners_welcome),
  no_partner_needed: bool(v.no_partner_needed),
  first_lesson_offer: str(v.first_lesson_offer),
  first_lesson_text: str(v.first_lesson_text),
  teaches: str(v.teaches),
} : null);

type UntypedRpc = { rpc(fn: string, args: Json): PromiseLike<{ data: unknown; error: { message: string } | null }> };
/** The v2 page as one object; null = no public page. 'absent' = the database does not have it yet: read v1 as today. */
async function readV2(id: string): Promise<Json | null | 'absent'> {
  const { data, error } = await (supabase as unknown as UntypedRpc).rpc('get_public_teacher_detail_v2', { p_profile_id: id });
  if (error && isFunctionMissing(error.message, 'get_public_teacher_detail_v2')) return 'absent';
  if (error) throw error;
  return isObj(data) ? data : null;
}

export async function fetchTeacherProfile(id: string): Promise<TeacherRow> {
  const v2 = flags.teacherDancer ? await readV2(id) : 'absent';
  if (v2 !== 'absent') {
    // The v1 keys are in the v2 answer; an email is never read from it.
    return { ...teacherRowFrom(v2 ? [{ ...v2, email: null }] : []), lessons: lessonsFrom(v2?.lessons), whatsapp: str(v2?.whatsapp), ask_choice: str(v2?.ask_choice) };
  }
  const { data, error } = await supabase.rpc('get_public_teacher_detail_v1', { p_entity_id: id });

  if (error) throw error;
  return teacherRowFrom(data ?? []);
}

function teacherRowFrom(rows: readonly unknown[]): TeacherRow {
  const row = rows[0] as
    | {
        entity_id: string;
        display_name?: string | null;
        first_name: string | null;
        surname: string | null;
        photo_url: string | null;
        gallery_urls: string[] | null;
        city: string | null;
        nationality: string | null;
        years_teaching: number | null;
        teaching_styles: string[] | null;
        languages: string[] | null;
        achievements: string[] | null;
        faq: string | null;
        journey: string | null;
        offers_private: boolean | null;
        availability: string | null;
        private_lesson_types: string[] | null;
        private_lesson_locations: string[] | null;
        private_travel_distance: number | null;
        website: string | null;
        instagram: string | null;
        facebook: string | null;
        email: string | null;
        phone: string | null;
        /** Not in the generated types yet (the RPC returns it): optional so the cast still checks. */
        nationality_code?: string | null;
        bio?: string | null;
      }
    | undefined;
  if (!row) throw new Error(TEACHER_NOT_FOUND);

  const mapped: TeacherRow = {
    id: row.entity_id,
    display_name: row.display_name,
    first_name: row.first_name,
    surname: row.surname,
    hide_surname: false,
    photo_url: row.photo_url,
    teaching_styles: row.teaching_styles,
    years_teaching: row.years_teaching,
    offers_group: false,
    offers_private: row.offers_private,
    private_lesson_types: row.private_lesson_types,
    private_lesson_locations: row.private_lesson_locations,
    private_travel_distance: row.private_travel_distance,
    travel_willingness: null,
    instagram: row.instagram,
    facebook: row.facebook,
    website: row.website,
    public_email: row.email,
    phone: null, // no consent check in the RPC
    nationality: row.nationality,
    nationality_code: row.nationality_code ?? null,
    languages: row.languages,
    achievements: row.achievements,
    availability: row.availability,
    faq: row.faq,
    journey: row.journey,
    gallery_urls: row.gallery_urls,
    person_entity_id: null,
    city: row.city ? { name: row.city } : null,
    bio: row.bio ?? null,
  };
  return mapped;
}
