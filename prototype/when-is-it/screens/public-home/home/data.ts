// MOCKUP ONLY: every name and date here is made up. The organiser home payload follows the organiser_home_v1 shape
// that src/modules/organiser/shared/selfServeApi.ts and p3/data/home.ts read (snake_case, as the server sends it).
import { addDays, TODAY } from '../../../shared/dates';
import { onRpc } from '../../../shared/rpc';
import type { Scene } from '../../editor/data';

export type HomeCase = 'home-empty' | 'home-one' | 'home-many' | 'home-past' | 'home-cancelled' | 'events-none' | 'events-many';

const ORG = { id: 'mockup-org', name: 'Example Organiser', slug: 'example-organiser', avatar_url: null, city_id: null, lifecycle_status: 'active', role: 'owner', latest_decision: null };

const series = (id: string, name: string, nextDates: string[], cancelledCount = 0) => ({
  id,
  name,
  slug: id,
  format: 'recurring',
  category: 'social',
  lifecycle_status: 'live',
  default_local_start_time: '21:00',
  default_cover_image_url: null,
  created_at: `${TODAY}T10:00:00Z`,
  upcoming_count: nextDates.length,
  cancelled_upcoming_count: cancelledCount,
  next_dates: nextDates.map((d) => ({
    occurrence_id: `occ-${id}-${d}`,
    occurrence_date: d,
    lifecycle_status: 'scheduled',
    materialised_start_utc: `${d}T21:00:00Z`,
    has_own_changes: false,
  })),
  latest_decision: null,
});

const SOON = addDays(TODAY, 7);

// Rows per case. A series with no next_dates has no coming night: the home prompt asks "When is your next one?".
const SERIES: Record<HomeCase, ReturnType<typeof series>[]> = {
  'home-empty': [series('mock-friday-class', 'Example Friday Class', [])],
  'home-one': [series('mock-social', 'Example Saturday Social', [])],
  'home-many': [series('mock-social', 'Example Saturday Social', []), series('mock-practice', 'Example Sunday Practice', [SOON])],
  'home-past': [series('mock-social', 'Example Saturday Social', [])],
  // The only night is cancelled: the server does not list it as a scheduled date.
  'home-cancelled': [series('mock-social', 'Example Saturday Social', [], 1)],
  'events-none': [series('mock-social', 'Example Saturday Social', [])],
  'events-many': [series('mock-social', 'Example Saturday Social', []), series('mock-practice', 'Example Sunday Practice', [SOON])],
};

let current: HomeCase = 'home-empty';
export const setHomeCase = (c: HomeCase) => { current = c; };

onRpc('organiser_home_v1', () => ({ today: TODAY, organisers: [{ ...ORG, series: SERIES[current] }] }));

/** The "When is it?" scene for the home prompt: no coming night, so the sheet opens as "When is your next one?". */
export const homeSceneOf = (): Scene => ({
  id: `home-${current}`,
  label: 'Home prompt',
  answer: null,
  coming: [],
  last: [],
  skipped: [],
  booked: [],
  cancelled: [],
  sheet: 'when',
  viewer: 'organiser',
  wd: 6,
  nths: [],
});
