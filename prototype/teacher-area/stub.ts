// Drawing only: nothing leaves the page. The city search answers from a made-up list; all else is empty.
const CITIES = ['London', 'Leeds', 'Liverpool', 'Manchester', 'Bristol', 'Birmingham', 'Glasgow', 'Cardiff'];

window.fetch = async (input, init) => {
  const url = String(input instanceof Request ? input.url : input);
  let rows: unknown[] = [];
  if (url.includes('search_cities_any_v1')) {
    const q = String(JSON.parse(String(init?.body ?? '{}')).p_query ?? '').toLowerCase();
    rows = CITIES.filter((c) => c.toLowerCase().includes(q)).slice(0, 5).map((c) => ({ city_id: c, city_name: c, id: c, name: c, slug: c.toLowerCase(), country_name: 'United Kingdom', display_name: `${c}, United Kingdom` }));
  }
  return new Response(JSON.stringify(rows), { status: 200, headers: { 'content-type': 'application/json' } });
};
