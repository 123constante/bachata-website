/**
 * Teacher onboarding S1b: the "Other cities" section under London's teachers list.
 * Switch OFF (the default) = the page and the server list are exactly what they
 * were before: no extra request. The RPC is get_public_teachers_other_cities_v1
 * (admin repo): the same columns as get_public_teachers_list_v1 plus city_slug.
 */
import { flags } from '@/lib/featureFlags';

export function isTeacherOtherCitiesOn(): boolean {
  return flags.teacherOtherCities;
}

export const OTHER_CITIES_RPC = 'get_public_teachers_other_cities_v1';
export const OTHER_CITIES_ARGS = { p_limit: 200, p_offset: 0 } as const;

export const OTHER_CITIES_COPY = {
  heading: 'Other cities',
  londonHeading: 'London',
  error: 'Could not load teachers in other cities.',
  retry: 'Try again',
} as const;

export type OtherCitiesRpcRow = {
  entity_id: string;
  first_name: string | null;
  surname: string | null;
  photo_url: string | null;
  city: string | null;
  city_slug?: string | null;
  nationality: string | null;
  nationality_code?: string | null;
  years_teaching: number | null;
  teaching_styles: string[] | null;
  offers_group: boolean | null;
  offers_private: boolean | null;
  hide_surname: boolean | null;
  languages: string[] | null;
  instagram: string | null;
  website: string | null;
};

/** The same shape as a London card (src/pages/Teachers.tsx `Teacher`); city shown on the card. */
export function mapOtherCityRow(row: OtherCitiesRpcRow) {
  return {
    id: row.entity_id,
    first_name: row.first_name,
    surname: row.surname,
    photo_url: row.photo_url,
    teaching_styles: row.teaching_styles,
    years_teaching: row.years_teaching,
    offers_group: row.offers_group,
    offers_private: row.offers_private,
    instagram: row.instagram,
    website: row.website,
    languages: row.languages,
    nationality: row.nationality,
    nationality_code: row.nationality_code ?? null,
    hide_surname: row.hide_surname,
    city: row.city ? { name: row.city } : null,
    city_slug: row.city_slug ?? null,
  };
}

/**
 * Inactive-city URL, switch on: the one line that replaces "No teachers listed in X yet. Know one?".
 * An unknown slug keeps the old note: nothing is listed for a city that does not exist.
 */
export function offCityNote(requestedName: string): string {
  return `${requestedName} is not switched on yet. Teachers there are listed below London's.`;
}

/** London has no match but Other cities does. */
export function londonNoMatchNote(term: string): string {
  return `No teachers match "${term}" in London.`;
}
