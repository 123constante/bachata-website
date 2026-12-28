import { describe, expect, it } from 'vitest';
import { bigMapHref, eventsOnDay, feedGroups, pickableDays, validDay } from '../pickedDay';
import type { MapEvent } from '../mapTypes';

const today = '2026-12-28';
const ev = (o: Partial<MapEvent>): MapEvent => ({
  occurrence_id: 'o', event_id: 'e', name: 'Row', cover_image_url: null, venue_name: 'V', area: null, city_slug: 'london-gb',
  lat: 51.5, lng: -0.1, instance_date: today, start_time: null, end_time: null, type: 'standard', has_party: true, has_class: false,
  class_start: null, class_end: null, party_start: null, party_end: null, created_at: null, updated_at: null,
  freshness_kind: null, is_cancelled: false, cancellation_reason_label: null, ...o,
} as MapEvent);
// One sitewide-list row, running 2 to 4 January; one already running since 26 December.
const leeds = ev({ occurrence_id: 'remote-l', event_id: 'l', name: 'Leeds Fest', type: 'festival', city_slug: null, lat: null, lng: null, instance_date: '2027-01-02' });
const york = ev({ occurrence_id: 'remote-y', event_id: 'y', name: 'York Fest', type: 'festival', city_slug: null, lat: null, lng: null, instance_date: '2026-12-26' });
const ends = new Map([['l', '2027-01-04'], ['y', '2026-12-29']]);
// A London festival from the city query: one row per day.
const pulse = ['2027-01-02', '2027-01-03'].map((d) => ev({ occurrence_id: `p${d}`, event_id: 'p', name: 'Pulse', type: 'festival', instance_date: d }));
const social = ev({ occurrence_id: 's', event_id: 's', name: 'Social', instance_date: '2027-01-03' });

describe('validDay', () => {
  it.each([
    [today, today], ['2027-03-28', '2027-03-28'],
    ['2027-03-29', null], ['2026-12-27', null], ['2027-02-30', null], ['2027-1-3', null], ['tomorrow', null], ['', null], [null, null],
  ])('%s -> %s', (raw, want) => expect(validDay(raw, today)).toBe(want));
  it('a picked today is past after midnight', () => expect(validDay(today, '2026-12-29')).toBeNull());
});

describe('eventsOnDay', () => {
  const all = [social, leeds, york, ...pulse];
  const names = (d: string) => eventsOnDay(all, d, ends).map((e) => e.name).sort();
  it.each([
    ['2027-01-01', []], ['2027-01-02', ['Leeds Fest', 'Pulse']], ['2027-01-03', ['Leeds Fest', 'Pulse', 'Social']],
    ['2027-01-04', ['Leeds Fest']], ['2027-01-05', []], [today, ['York Fest']], ['2026-12-30', []],
  ])('%s', (d, want) => expect(names(d)).toEqual(want));
  it('every row sits under the picked day, and a festival keeps its whole range', () => {
    const rows = eventsOnDay(all, '2027-01-03', ends);
    expect(new Set(rows.map((e) => e.instance_date))).toEqual(new Set(['2027-01-03']));
    expect(rows.find((e) => e.name === 'Pulse')?.festivalDateRange).toBe('2\u20133 January');
  });
  it('no end date: the start day only', () => expect(eventsOnDay([leeds], '2027-01-03', new Map())).toEqual([]));
});

it('the sheet marks every day a festival runs, from today on', () => {
  expect([...pickableDays([leeds, york, social], ends, today).keys()].sort())
    .toEqual([today, '2026-12-29', '2027-01-02', '2027-01-03', '2027-01-04']);
});

describe('feedGroups', () => {
  const opts = { citySlug: 'london-gb', today };
  const offCity = ev({ occurrence_id: 'b', event_id: 'b', name: 'Bristol Fest', type: 'festival', city_slug: 'bristol-gb', instance_date: '2027-01-09' });
  const shown = (everywhere: boolean) => feedGroups([social, york, offCity, ...pulse], { ...opts, everywhere }).flatMap((g) => g.items.map((e) => `${g.key} ${e.name}`));
  it('All leaves out festivals in other cities', () => expect(shown(false)).toEqual(['2027-01-02 Pulse', '2027-01-03 Social']));
  it('a search finds them, a running one under today, each festival once', () =>
    expect(shown(true)).toEqual([`${today} York Fest`, '2027-01-02 Pulse', '2027-01-03 Social', '2027-01-09 Bristol Fest']));
});

it('Open map carries the day inside its ten days, else opens on today and says so', () => {
  expect(bigMapHref('london-gb', '2027-01-06', today)).toBe('/city/london-gb/map?day=2027-01-06');
  expect(bigMapHref('london-gb', '2027-01-07', today)).toBe(`/city/london-gb/map?day=${today}&from=later`);
});
