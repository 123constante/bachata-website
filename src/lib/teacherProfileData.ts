/**
 * The teacher page's one read and row mapping, shared by src/pages/TeacherProfile.tsx
 * (in the browser) and app/routes/teachers.tsx (server render), under ['teacher-profile', id].
 */
import { supabase } from '@/integrations/supabase/client';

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
};

export async function fetchTeacherProfile(id: string): Promise<TeacherRow> {
  const { data, error } = await supabase.rpc('get_public_teacher_detail_v1', { p_entity_id: id });

  if (error) throw error;
  const row = (data ?? [])[0] as unknown as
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
