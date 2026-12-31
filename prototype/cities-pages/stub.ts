// Drawing only: made-up cities and events, nothing leaves the page.
export const CITIES = ([
  ['london-gb', 'London', 'United Kingdom', 'gb', 51.51, -0.12, 14], ['birmingham-gb', 'Birmingham', 'United Kingdom', 'gb', 52.48, -1.9, 4], ['dublin-ie', 'Dublin', 'Ireland', 'ie', 53.35, -6.26, 3],
  ['madrid-es', 'Madrid', 'Spain', 'es', 40.42, -3.7, 9], ['manchester-gb', 'Manchester', 'United Kingdom', 'gb', 53.48, -2.24, 5], ['mumbai-in', 'Mumbai', 'India', 'in', 19.07, 72.87, 3], ['new-york-us', 'New York', 'United States', 'us', 40.71, -74.0, 7],
] as const).map(([slug, name, country, code, lat, lng, week]) => ({ slug, name, country, code, lat, lng, week }));

const day = (n: number) => new Date(Date.now() + n * 864e5).toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
const mumbai = new URLSearchParams(location.search).get('case') === 'mumbai';
const nightsFor = (mumbai: boolean): [string, string, number, string][] => mumbai
  ? [['Harbour Social', 'Harbour Studio', 1, 'party'], ['Beginners Class', 'Bandra Dance Hall', 3, 'class'], ['Midweek Mix', 'Harbour Studio', 6, 'party']]
  : [['Old Hall Social', 'The Old Hall', 0, 'party'], ['Bachata Class', 'Studio Nine', 0, 'class'], ['Sensual Night', 'Club Aurora', 1, 'party'],
    ['Midweek Mix', 'The Vault', 2, 'party'], ['Thursday Social', 'Riverside Rooms', 3, 'party'], ['Friday Fiesta', 'Club Aurora', 4, 'party']];
const eventsFor = (mumbai: boolean, city: (typeof CITIES)[number]) => nightsFor(mumbai).map(([name, venue, n, type], i) => ({
  occurrence_id: `occ-${i}`, event_id: `00000000-0000-0000-0000-0000000000${10 + i}`, name, cover_image_url: null,
  venue_name: venue, area: null, city_slug: city.slug,
  lat: city.lat - 0.01 + (i % 4) * 0.01, lng: city.lng + (i % 5) * 0.012,
  instance_date: day(n), start_time: `${day(n)}T20:00:00+00:00`, end_time: `${day(n)}T23:30:00+00:00`,
  type, has_party: type !== 'class', has_class: type !== 'party',
  class_start: null, class_end: null, party_start: null, party_end: null,
  created_at: null, updated_at: null, freshness_kind: 'updated', is_cancelled: false, cancellation_reason_label: null,
}));

const realFetch = window.fetch.bind(window);
window.fetch = async (input, init) => {
  const url = String(input instanceof Request ? input.url : input);
  if (!url.includes('mockup.invalid')) return realFetch(input, init);
  // The city list, for ?real=1: the built screens read it themselves.
  if (url.includes('list_city_picker_v1')) {
    const which = new URLSearchParams(location.search).get('case');
    if (which === 'loading') return new Promise<Response>(() => {});
    const more = which === 'many' ? Array.from({ length: 120 }, (_, i) => ({ slug: `x${i}`, name: `Sample town ${i + 1}`, country: 'Example', code: 'eu', lat: 36 + (i % 12) * 2, lng: -9 + Math.floor(i / 12) * 4, week: 1 + (i % 5) })) : [];
    const rows = [...CITIES, ...more].map((c) => ({ slug: c.slug, name: c.name, country_name: c.country, country_code: c.code, lat: c.lat, lng: c.lng, events_next_7d: c.week, aliases: [] }));
    const offset = Number(new URL(url).searchParams.get('offset') ?? 0);
    return new Response(JSON.stringify(which === 'error' ? { message: 'missing' } : rows.slice(offset, offset + 100)), { status: which === 'error' ? 404 : 200, headers: { 'content-type': 'application/json' } });
  }
  const city = CITIES.find((c) => (url + String(init?.body ?? '')).includes(c.slug)) ?? CITIES[mumbai ? 5 : 0];
  const body = url.includes('get_map_events_v1') ? eventsFor(city.slug === 'mumbai-in', city) : url.includes('is_valid_city_slug') ? true : [];
  return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });
};
