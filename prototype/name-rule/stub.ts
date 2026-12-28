// Drawing only: nothing leaves the page. Every read answers from made-up data.
const face = (letter: string, hue: number) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect width="200" height="200" fill="hsl(${hue} 45% 38%)"/><circle cx="100" cy="82" r="38" fill="#fff" opacity=".85"/><path d="M30 200c6-52 38-70 70-70s64 18 70 70z" fill="#fff" opacity=".85"/><text x="14" y="34" font-size="28" fill="#fff">${letter}</text></svg>`)}`;

// [name, city, role, finished]
const PEOPLE: [string, string | null, string, boolean][] = [
  ['Ana Silva', 'London', 'dancer', true], ['D', null, 'dancer', false], ['Bruno Costa', 'Leeds', 'dancer', true],
  ['Carla Nunez', 'Bristol', 'dancer', true], ['Jo', 'London', 'dancer', false], ['Dele Adams', 'Manchester', 'dancer', true],
  ['Elena Petrova', 'London', 'dancer', true], ['Kemi', null, 'dancer', false], ['Farid Khan', 'Birmingham', 'dancer', true],
  ['Grace Lee', 'London', 'dancer', true], ['Hugo Martin', 'Cardiff', 'dancer', true], ['Ines Duarte', 'London', 'dancer', true],
  ['Carlos Mendes', 'London', 'teacher', true], ['Mia Rossi', 'Leeds', 'teacher', true],
  ['DJ Rafa', 'London', 'dj', true], ['DJ Sol', 'Bristol', 'dj', true],
];
const rows = PEOPLE.map(([name, city, role], i) => ({
  profile_id: `p${i}`, role, display_name: name, photo_url: face(name[0], (i * 47) % 360), city_name: city, is_active: true,
}));

/** "After": the hide list also holds every unfinished dancer. */
export const hide = { unfinished: false };

window.fetch = async (input) => {
  const url = String(input instanceof Request ? input.url : input);
  let data: unknown = [];
  if (url.includes('get_all_profiles_v1')) data = rows;
  if (url.includes('dancer_directory_hidden_ids_v1')) data = hide.unfinished ? PEOPLE.flatMap((p, i) => (p[3] ? [] : [`p${i}`])) : [];
  if (url.includes('get_public_people_badges_v1')) data = rows.filter((r) => r.role === 'dancer').map((r) => ({ id: r.profile_id, roles: ['dancing'] }));
  return new Response(JSON.stringify(data), { status: 200, headers: { 'content-type': 'application/json' } });
};
