// Drawing only: made-up cities and events, nothing leaves the page.
export const CITIES = [
  ['london-gb', 'London', 'United Kingdom'], ['birmingham-gb', 'Birmingham', 'United Kingdom'], ['dublin-ie', 'Dublin', 'Ireland'],
  ['madrid-es', 'Madrid', 'Spain'], ['manchester-gb', 'Manchester', 'United Kingdom'], ['mumbai-in', 'Mumbai', 'India'], ['new-york-us', 'New York', 'United States'],
].map(([slug, name, country]) => ({ slug, name, country }));

const day = (n: number) => new Date(Date.now() + n * 864e5).toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
const mumbai = new URLSearchParams(location.search).get('case') === 'mumbai';
const NIGHTS: [string, string, number, string][] = mumbai
  ? [['Saturday Social', 'Harbour Studio', 1, 'party'], ['Beginners Class', 'Bandra Dance Hall', 3, 'class'], ['Midweek Mix', 'Harbour Studio', 6, 'party']]
  : [['Sunday Social', 'The Old Hall', 0, 'party'], ['Tuesday Bachata Class', 'Studio Nine', 0, 'class'], ['Sensual Night', 'Club Aurora', 1, 'party'],
    ['Midweek Mix', 'The Vault', 2, 'party'], ['Thursday Social', 'Riverside Rooms', 3, 'party'], ['Friday Fiesta', 'Club Aurora', 4, 'party']];
const events = NIGHTS.map(([name, venue, n, type], i) => ({
  occurrence_id: `occ-${i}`, event_id: `00000000-0000-0000-0000-0000000000${10 + i}`, name, cover_image_url: null,
  venue_name: venue, area: null, city_slug: mumbai ? 'mumbai-in' : 'london-gb',
  lat: (mumbai ? 19.06 : 51.5) + (i % 4) * 0.01, lng: (mumbai ? 72.83 : -0.12) + (i % 5) * 0.012,
  instance_date: day(n), start_time: `${day(n)}T20:00:00+00:00`, end_time: `${day(n)}T23:30:00+00:00`,
  type, has_party: type !== 'class', has_class: type !== 'party',
  class_start: null, class_end: null, party_start: null, party_end: null,
  created_at: null, updated_at: null, freshness_kind: 'updated', is_cancelled: false, cancellation_reason_label: null,
}));

const realFetch = window.fetch.bind(window);
window.fetch = async (input, init) => {
  const url = String(input instanceof Request ? input.url : input);
  if (!url.includes('mockup.invalid')) return realFetch(input, init);
  const body = url.includes('get_map_events_v1') ? events : url.includes('is_valid_city_slug') ? true : [];
  return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });
};
