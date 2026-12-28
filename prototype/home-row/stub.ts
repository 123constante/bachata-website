// Drawing only: made-up events, nothing leaves the page.
const day = (n: number) => new Date(Date.now() + n * 864e5).toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
const NIGHTS: [string, string, number, string, boolean?][] = [
  ['Sensual Sundays Winter Social and Beginner Class', 'The Old Hall Ballroom and Studios', 0, 'both'],
  ['Sunday Social', 'The Old Hall', 0, 'party'],
  ['Tuesday Bachata Class', 'Studio Nine', 0, 'class'],
  ['Sensual Night', 'Club Aurora', 1, 'party'],
  ['Beginners Course', 'Dance Loft', 1, 'class', true],
  ['Midweek Mix', 'The Vault', 2, 'party'],
  ['Thursday Social', 'Riverside Rooms', 3, 'party'],
  ['Dominican Workshop', 'Studio Nine', 3, 'class'],
  ['Friday Fiesta', 'Club Aurora', 4, 'party'],
  ['Saturday Special', 'The Old Hall', 5, 'party'],
  ['Weekender Warm Up', 'Dance Loft', 12, 'party'],
  ['Spring Ball', 'Riverside Rooms', 80, 'party'],
];
// The common real card: class and party in one night, with a photo and a fresh update stamp.
const COVER = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="320" height="320"><rect width="320" height="320" fill="#7a2f4f"/><circle cx="200" cy="130" r="90" fill="#f5b731"/></svg>');
const events = NIGHTS.map(([name, venue, n, type, cancelled], i) => ({
  occurrence_id: `occ-${i}`, event_id: `00000000-0000-0000-0000-0000000000${10 + i}`, name, cover_image_url: type === 'both' ? COVER : null,
  venue_name: venue, area: null, city_slug: 'london-gb', lat: 51.5 + (i % 4) * 0.01, lng: -0.12 + (i % 5) * 0.015,
  instance_date: day(n), start_time: `${day(n)}T20:00:00+00:00`, end_time: `${day(n)}T23:30:00+00:00`,
  type, has_party: type !== 'class', has_class: type !== 'party',
  class_start: type === 'both' ? '19:00' : null, class_end: type === 'both' ? '20:00' : null, party_start: type === 'both' ? '20:00' : null, party_end: type === 'both' ? '23:30' : null,
  created_at: type === 'both' ? new Date(Date.now() - 36e5).toISOString() : null, updated_at: type === 'both' ? new Date(Date.now() - 36e5).toISOString() : null, freshness_kind: 'updated', is_cancelled: !!cancelled, cancellation_reason_label: cancelled ? 'Venue closed' : null,
}));
const festivals = [['Coastal Bachata Festival', 'Brighton', 2], ['Northern Bachata Festival', 'Leeds', 40]].map(([name, city, n], i) => ({
  id: `00000000-0000-0000-0000-00000000009${i}`, name, city, date: day(n as number), end_date: day((n as number) + 1),
  start_time: `${day(n as number)}T12:00:00+00:00`, poster_url: null,
}));

window.fetch = async (input) => {
  const url = String(input instanceof Request ? input.url : input);
  const body = url.includes('get_map_events_v1') ? events
    : url.includes('get_public_festivals_list_v1') ? festivals
    : url.includes('is_valid_city_slug') ? true : [];
  return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
};

// Fake a slow location fix so Near me shows the real radar sweep while it "searches".
const fix = (ok: PositionCallback) => { setTimeout(() => ok({ coords: { latitude: 51.5074, longitude: -0.1278, accuracy: 20, altitude: null, altitudeAccuracy: null, heading: null, speed: null }, timestamp: Date.now() } as GeolocationPosition), 2500); };
Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { getCurrentPosition: fix, watchPosition: (ok: PositionCallback) => { fix(ok); return 1; }, clearWatch: () => {} } });
