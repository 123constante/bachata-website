// Drawing only: nothing leaves the page. Every read answers from made-up data.
import { CITIES, PEOPLE, VIEWERS, type Viewer } from './data';

const face = (letter: string, hue: number) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect width="200" height="200" fill="hsl(${hue} 45% 38%)"/><circle cx="100" cy="82" r="38" fill="#fff" opacity=".85"/><path d="M30 200c6-52 38-70 70-70s64 18 70 70z" fill="#fff" opacity=".85"/><text x="14" y="34" font-size="28" fill="#fff">${letter}</text></svg>`)}`;

/** What the case on screen pretends is true. */
export const scene: { hideUnfinished: boolean; viewer: Viewer; failSave: boolean; danaListed: boolean } = {
  hideUnfinished: true, viewer: VIEWERS.visitor, failSave: false, danaListed: false,
};

const finished = (i: number) => PEOPLE[i][3] || (i === 1 && scene.danaListed);
const rows = () => PEOPLE.map(([name, city, role], i) => ({
  profile_id: `p${i}`, role, display_name: i === 1 && scene.danaListed ? 'Dana' : name,
  photo_url: face(name[0], (i * 47) % 360), city_name: city, is_active: true,
}));

window.fetch = async (input) => {
  const url = String(input instanceof Request ? input.url : input);
  // No signal: the save never arrives.
  if (url.includes('save_my_dancer_profile') && scene.failSave) throw new TypeError('Failed to fetch');
  let data: unknown = [];
  if (url.includes('get_all_profiles_v1')) data = rows();
  if (url.includes('dancer_directory_hidden_ids_v1')) data = scene.hideUnfinished ? PEOPLE.flatMap((_, i) => (finished(i) ? [] : [`p${i}`])) : [];
  if (url.includes('get_public_people_badges_v1')) data = rows().filter((r) => r.role === 'dancer').map((r) => ({ id: r.profile_id, roles: ['dancing'] }));
  if (url.includes('/rest/v1/cities')) data = CITIES;
  if (url.includes('search_cities_any_v1')) data = CITIES.slice(0, 5).map((c) => ({ city_id: c.id, city_name: c.name }));
  return new Response(JSON.stringify(data), { status: 200, headers: { 'content-type': 'application/json' } });
};
