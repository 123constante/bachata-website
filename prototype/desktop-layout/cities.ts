// Drawing only: a few made-up cities for the city box (the shared data stub has none).
const rows = [
  ['london-gb', 'London', 'United Kingdom', 'GB', 51.507, -0.128, 11],
  ['manchester-gb', 'Manchester', 'United Kingdom', 'GB', 53.481, -2.242, 6],
  ['birmingham-gb', 'Birmingham', 'United Kingdom', 'GB', 52.486, -1.89, 4],
  ['leeds-gb', 'Leeds', 'United Kingdom', 'GB', 53.801, -1.549, 3],
  ['brighton-gb', 'Brighton', 'United Kingdom', 'GB', 50.823, -0.137, 2],
  ['dublin-ie', 'Dublin', 'Ireland', 'IE', 53.35, -6.26, 3],
].map(([slug, name, country_name, country_code, lat, lng, events_next_7d]) => ({ slug, name, country_name, country_code, lat, lng, events_next_7d, aliases: [] }));

const rest = window.fetch;
window.fetch = async (input, init) => String(input instanceof Request ? input.url : input).includes('list_city_picker_v1')
  ? new Response(JSON.stringify(rows), { status: 200, headers: { 'content-type': 'application/json' } })
  : rest(input, init);
