import { describe, expect, it } from 'vitest';
import type { PublicVenueListItem } from '@/services/venuePublicService';
import { venueFaces } from '../venueFaces';

const TODAY = '2026-12-28';
const row = (over: Partial<PublicVenueListItem> = {}) => ({
  id: 'id-1', slug: 'hall', name: 'Hall', cover_image: 'https://x.test/a.jpg', city_name: 'London', postcode: 'SE11 5HL',
  nearest_station: 'Vauxhall', nearest_station_minutes: 5, nearest_station_mode: 'metro', day_pattern: ['Tuesday'],
  next_event_iso: null, next_event_name: null, ...over,
}) as PublicVenueListItem;
const face = (over: Partial<PublicVenueListItem> = {}) => venueFaces([row(over)], TODAY)[0];
const ev = (date: string, time: string | null, name: string | null = 'Party') => ({ date, time, name });

describe('venueFaces events', () => {
  it.each([
    ['two events one day: the earlier first', [ev('2026-12-29', '21:00', 'Late'), ev('2026-12-29', '18:30', 'Early')], [['2026-12-29', '18:30', 'Early'], ['2026-12-29', '21:00', 'Late']]],
    ['festival days: one a day', [ev('2026-12-30', '12:00', 'Fest'), ev('2026-12-29', '12:00', 'Fest')], [['2026-12-29', '12:00', 'Fest'], ['2026-12-30', '12:00', 'Fest']]],
    ['untimed goes after a timed one', [ev('2026-12-29', null, 'Tba'), ev('2026-12-29', '20:00:00', 'Timed')], [['2026-12-29', '20:00', 'Timed'], ['2026-12-29', null, 'Tba']]],
    ['started before midnight: dropped', [ev('2026-12-27', '22:00'), ev('2026-12-28', '20:00')], [['2026-12-28', '20:00', 'Party']]],
    ['no name', [ev('2026-12-28', '20:00', null)], [['2026-12-28', '20:00', '']]],
    ['a date that is not real: dropped', [ev('2026-02-30', '20:00'), ev('2027-02-30', '20:00')], []],
  ])('%s', (_n, week_events, want) => {
    expect(face({ week_events }).events.map((e) => [e.date, e.time, e.name])).toEqual(want);
  });

  const next = { next_event_iso: '2027-01-09 23:30:00', next_event_name: 'Second Saturday' };
  it.each([['missing', undefined], ['null', null], ['empty', []], ['all past', [ev('2026-12-27', '22:00')]]])(
    'week_events %s: the next event, its wall-clock date and time kept, also beyond 7 days', (_n, week_events) => {
      expect(face({ ...next, week_events }).events).toEqual([{ date: '2027-01-09', time: '23:30', name: 'Second Saturday' }]);
    });
  it('week_events wins over the next event', () => {
    expect(face({ ...next, week_events: [ev('2026-12-29', '20:00')] }).events).toHaveLength(1);
  });
  it('summer time: a 23:30 start stays on its own day', () => {
    const [v] = venueFaces([row({ next_event_iso: '2026-07-10T23:30:00', next_event_name: 'x' })], '2026-07-10');
    expect(v.events).toEqual([{ date: '2026-07-10', time: '23:30', name: 'x' }]);
  });
  it('a past next event, or none: quiet', () => {
    expect(face({ next_event_iso: '2026-12-27 22:00:00', next_event_name: 'x' }).events).toEqual([]);
    expect(face().events).toEqual([]);
  });
});

describe('venueFaces facts', () => {
  it.each([
    ['WC2H 7NA', 'Central'], ['EC2R 8AH', 'Central'], ['W1D 3AF', 'Central'], ['SW1A 1AA', 'Central'], ['w6 9yd', 'West'],
    ['SW6 1AA', 'West'], ['SW9 8LF', 'South'], ['SE11 5HL', 'South'], ['N1 9GU', 'North'], ['NW1 8AH', 'North'], ['E8 1EA', 'East'],
    ['UB7 0DU', 'Elsewhere'], ['CR0 1LF', 'Elsewhere'], ['1051', 'Elsewhere'], ['', 'Elsewhere'], [null, 'Elsewhere'],
  ])('postcode %s is %s', (postcode, area) => {
    expect(face({ postcode }).area).toBe(area);
  });
  it.each([
    ['local station', {}, 'Vauxhall', 5],
    ['no mode (older rows)', { nearest_station_mode: null }, 'Vauxhall', 5],
    ['no minutes', { nearest_station_minutes: null }, 'Vauxhall', null],
    ['no station', { nearest_station: null }, null, 5],
    // Real rows: "Budapest", airport, 45. Not a walk.
    ['airport', { nearest_station: 'Budapest', nearest_station_minutes: 45, nearest_station_mode: 'airport' }, null, 45],
  ])('%s', (_n, over, station, minutes) => {
    expect(face(over)).toMatchObject({ station, minutes });
  });
  it('link by slug, else id, never with ?from=; no photo; no usual days', () => {
    expect(face().href).toBe('/venue-entity/hall');
    expect(face({ slug: null }).href).toBe('/venue-entity/id-1');
    expect(face({ cover_image: null }).photo).toBeNull();
    expect(face({ day_pattern: null as never }).usualDays).toEqual([]);
  });
});
