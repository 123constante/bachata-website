// Drawing only: made-up events, nothing leaves the page.
const day = (n: number) => new Date(Date.now() + n * 864e5).toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
const NIGHTS: [string, string, number, string, boolean?][] = [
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
const events = NIGHTS.map(([name, venue, n, type, cancelled], i) => ({
  occurrence_id: `occ-${i}`, event_id: `00000000-0000-0000-0000-0000000000${10 + i}`, name, cover_image_url: null,
  venue_name: venue, area: null, city_slug: 'london-gb', lat: 51.5 + (i % 4) * 0.01, lng: -0.12 + (i % 5) * 0.015,
  instance_date: day(n), start_time: `${day(n)}T20:00:00+00:00`, end_time: `${day(n)}T23:30:00+00:00`,
  type, has_party: type === 'party', has_class: type === 'class', class_start: null, class_end: null, party_start: null, party_end: null,
  created_at: null, updated_at: null, is_cancelled: !!cancelled, cancellation_reason_label: cancelled ? 'Venue closed' : null,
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
