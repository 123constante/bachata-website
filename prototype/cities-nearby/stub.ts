// Drawing only: made-up cities and festivals, nothing leaves the page.
import '../cities-pages/stub';

const which = new URLSearchParams(location.search).get('case') ?? 'madrid';

export const CITIES = ([
  ['london-gb', 'London', 'United Kingdom', 'gb', 51.51, -0.12, 19], ['birmingham-gb', 'Birmingham', 'United Kingdom', 'gb', 52.48, -1.9, 1],
  ['madrid-es', 'Madrid', 'Spain', 'es', 40.42, -3.7, 0], ['mumbai-in', 'Mumbai', 'India', 'in', 19.07, 72.87, 0],
] as const).map(([slug, name, country, code, lat, lng, week]) => ({ slug, name, country, code, lat, lng, week: which === 'quiet' || which === 'nothing' ? 0 : week }));

export const FESTIVALS = ([
  ['f1', 'LatinMotion NYE FEST 2026/27', 'Birmingham', 'United Kingdom', '31 Dec \u2013 2 Jan 2027', 52.48, -1.9],
  ['f2', 'Mumbai Ritmo', 'Mumbai', 'India', '22\u201324 Jan 2027', 19.07, 72.87],
  ['f3', 'Ritmo de Bachata', 'Birmingham', 'United Kingdom', '5\u20137 Feb 2027', 52.48, -1.9],
  ['f4', 'Any Body Can Dance', 'London', 'United Kingdom', '11\u201314 Feb 2027', 51.51, -0.12],
  ['f5', 'Budapest Bachata Festival', 'Budapest', 'Hungary', '26\u201328 Feb 2027', 47.5, 19.04],
  ['f6', 'Istanbul World Dance Congress', 'Istanbul', 'Turkey', '17\u201322 Mar 2027', 41.01, 28.98],
  ['f7', 'AB International Congress', 'Barcelona', 'Spain', '26\u201329 Mar 2027', 41.39, 2.17],
] as const).map(([id, name, city, country, dates, lat, lng]) => ({ id, name, city, country, dates, lat, lng, poster: null as string | null }));

export const kmBetween = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => {
  const rad = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
};

const realFetch = window.fetch.bind(window);
window.fetch = async (input, init) => {
  const url = String(input instanceof Request ? input.url : input);
  if (!url.includes('list_city_picker_v1')) return realFetch(input, init);
  const rows = CITIES.map((c) => ({ slug: c.slug, name: c.name, country_name: c.country, country_code: c.code, lat: c.lat, lng: c.lng, events_next_7d: c.week, aliases: [] }));
  const offset = Number(new URL(url).searchParams.get('offset') ?? 0);
  return new Response(JSON.stringify(rows.slice(offset, offset + 100)), { headers: { 'content-type': 'application/json' } });
};
