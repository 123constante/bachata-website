/**
 * The London cut of a city-wide venue list: keeps a row whose city_name is
 * London (any case/spacing) or empty. Pure and client-free so listing
 * components can import it without pulling in the supabase chunk.
 */
export function londonVenueRows<T extends { city_name?: string | null }>(rows: readonly T[]): T[] {
  return rows.filter((r) => {
    const c = (r.city_name ?? '').trim().toLowerCase();
    return c === '' || c === 'london';
  });
}
