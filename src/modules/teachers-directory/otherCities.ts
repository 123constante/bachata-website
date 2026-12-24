/**
 * Teachers in cities that are switched off, listed under London's. The RPC is
 * get_public_teachers_other_cities_v1 (admin repo): the same columns as
 * get_public_teachers_list_v1 plus city_slug.
 */
export const OTHER_CITIES_RPC = 'get_public_teachers_other_cities_v1';
export const OTHER_CITIES_ARGS = { p_limit: 200, p_offset: 0 } as const;

/** The note for an inactive city that has teachers under Other cities. */
export function offCityNote(requestedName: string): string {
  return `${requestedName} is not switched on yet. Teachers there are listed below London's.`;
}
