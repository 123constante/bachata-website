// Made up. The saved venue as the public pages would read it, for the "show everything" cases (?case=public-*).
import type { VenueWithAccess } from '@/pages/VenueEntity';
import { VENUE_ID, pic } from './data';

const clip = (n: number) => new URL(`./clips/${n}.mp4`, import.meta.url).href;
const near = { station: 'Lantern Cross', walking_distance_minutes: 4, mode: 'metro', line_names: ['Central', 'Victoria'] };
const mill = { station: 'Mill Road', walking_distance_minutes: 9, mode: 'train', line_names: ['Southern'] };
const quay = { station: 'Orchard Quay', walking_distance_minutes: 12, mode: 'metro', line_names: ['DLR'] };
const evening = { open: '18:00', close: '23:00' };

const bare = { id: VENUE_ID, name: 'The Copper Room', address: '12 Lantern Street', city_name: 'London', postcode: 'ZZ1 4AB', country: 'United Kingdom', image_url: [], gallery_urls: [] } as unknown as VenueWithAccess;
const full: VenueWithAccess = {
  ...bare,
  image_url: [pic('#8a4a12')], gallery_urls: [pic('#2f6b5e'), pic('#4b3f72'), pic('#7a2160')],
  capacity: 180, floor_type: 'sprung_wood', facilities_new: ['air_conditioning', 'mirrors', 'drinking_water', 'all_gender_toilets', 'Shoe cleaning corner'],
  transport_json: { nearest_stations: [near, mill], notes: 'Use the blue side door on Lantern Street, not the pub entrance.' },
  parking_json: { parking_available: true, nearby_parking_notes: 'Street parking after 6.30pm.' }, parking_cost_notes: 'About 4 pounds an hour before then.',
  wheelchair: 'yes', accessibility: 'Accessible toilet on the ground floor.', id_required: true, bar_available: true, cloakroom_available: false, last_entry_time: '23:30:00',
  water_situation: 'Free refills at the bar.', food_situation: 'Pizza next door until 11pm.', late_night_notes: 'Night bus N0 stops outside.',
  rules: ['No street shoes on the floor', 'No outside drinks'], video_urls: [clip(1)],
  opening_hours: { monday: 'Closed', tuesday: evening, wednesday: evening, thursday: evening, friday: { open: '18:00', close: '02:00' }, saturday: { open: '18:00', close: '02:00' }, sunday: { open: '15:00', close: '22:00' } },
};
const longNotes = 'From Lantern Cross take exit 3, turn left at the bakery and walk down the cobbled lane; the entrance is the second door after the arch. From Mill Road, cross at the lights by the library. The last train from Mill Road is at 00:12 on Fridays and Saturdays, and Orchard Quay closes early on Sundays.';

export const PUBLIC: Record<string, { label: string; venue: VenueWithAccess }> = {
  full: { label: 'everything filled', venue: full },
  none: { label: 'nothing filled', venue: bare },
  // Saved out of order on purpose: the page puts the nearest first.
  stations: { label: '3 stations, long transport notes', venue: { ...full, transport_json: { nearest_stations: [quay, mill, near], notes: longNotes } } },
  videos: { label: '3 videos', venue: { ...full, video_urls: [clip(1), clip(2), clip(3)] } },
  tags: { label: 'long custom tags', venue: { ...full, facilities_new: ['mirrors', 'Separate quiet room upstairs with sofas and soft lighting for a rest', 'Sprungfloorresurfacedinthesummerwithextragrip', 'Free hair ties and plasters at the front desk'] } },
  'no-photos': { label: 'no photos', venue: { ...full, image_url: [], gallery_urls: [] } },
  'one-photo': { label: 'one photo', venue: { ...full, gallery_urls: [] } },
};

export const facilityOptions = [['air_conditioning', 'Air conditioning', '\u2744\uFE0F'], ['mirrors', 'Mirrors', '\u{1FA9E}'], ['drinking_water', 'Drinking water', '\u{1F4A7}'], ['all_gender_toilets', 'All-gender toilets', '\u{1F6BB}']]
  .map(([key, label, emoji], i) => ({ key, label, emoji, dancer_facing: true, display_order: i, aliases: [] }));

const day = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
export const EVENT_ID = '00000000-0000-4000-8000-0000000000e1';
const NIGHT = '00000000-0000-4000-8000-0000000000d1';
const people = { teachers: [], djs: [], dancers: [], vendors: [], videographers: [] };
/** One night at the venue, so the venue page is not in its "no events" state. No poster: it would stand in for a missing photo. */
export const whatsOn = [{ event_id: EVENT_ID, occurrence_id: NIGHT, instance_start: `${day}T20:00:00`, name: 'Friday Bachata', poster_url: null, type: 'party' }];

/** What event_view_p5 would send for one party night at this venue. */
export const eventSnapshot = (v: VenueWithAccess) => {
  const night = { occurrence_id: NIGHT, starts_at: `${day}T20:00:00`, ends_at: `${day}T23:30:00`, local_date: day, timezone: 'Europe/London', is_upcoming: true, lineup: people };
  return {
    event_id: EVENT_ID, occurrence_id: NIGHT, version: 1, has_coming_date: true,
    event: {
      name: 'Friday Bachata', description: 'Classes at eight, then dancing until late.', type: 'party', format: 'social', category: 'social', timezone: 'Europe/London', lifecycle_status: 'live', status: 'published', is_published: true,
      photo_urls: [], video_urls: [], music_styles: ['Bachata'], actions: {}, meta_data_public: {},
    },
    organisers: [], organiser_card: null, occurrences: [night], occurrence_effective: night,
    location_default: {
      city: { id: '00000000-0000-4000-8000-0000000000c1', name: 'London', slug: 'london-gb' }, timezone: 'Europe/London',
      venue: { id: v.id, name: v.name, address_line: v.address, postcode: v.postcode, image_url: v.image_url?.[0] ?? null, gallery_urls: v.gallery_urls, transport_json: v.transport_json ?? null, facilities_new: v.facilities_new ?? [], floor_type: v.floor_type, capacity: v.capacity },
    },
    attendance: { going_count: 0, interested_count: 0, preview: [] },
  };
};
