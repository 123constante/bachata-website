import type { City } from './cityList';

const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/** Name, country or alias. "UK" means the country code gb, not every name holding those letters. */
export function matchCities(cities: City[], query: string): City[] {
  const asked = fold(query);
  if (!asked) return [];
  if (asked === 'uk') return cities.filter((c) => c.code.toLowerCase() === 'gb');
  return cities.filter((c) => [`${c.name} ${c.country}`, ...c.aliases].some((s) => fold(s).includes(asked)));
}
