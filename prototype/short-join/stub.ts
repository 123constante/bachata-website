// Drawing only: nothing leaves the page. The city search answers from a made-up list; saves always work.
import type { DanceRole } from '../../src/modules/dancer-app/api/types';

const CITIES = ['London', 'Leeds', 'Liverpool', 'Manchester', 'Bristol', 'Birmingham', 'Glasgow', 'Cardiff'];

export const answers: { first_name: string | null; city_name: string | null; based_city_id: string | null; dance_role: DanceRole | null; avatar_url: string | null } = {
  first_name: null, city_name: null, based_city_id: null, dance_role: null, avatar_url: null,
};

window.fetch = async (input, init) => {
  const url = String(input instanceof Request ? input.url : input);
  let body: unknown = [];
  if (url.includes('search_cities_any_v1')) {
    const q = String(JSON.parse(String(init?.body ?? '{}')).p_query ?? '').toLowerCase();
    body = CITIES.filter((c) => c.toLowerCase().includes(q)).slice(0, 5).map((c) => ({ city_id: c, city_name: c }));
  } else if (url.includes('my_profile_finish_save_v2')) body = { profile_id: 'made-up', missing: [], values: {} };
  return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
};
