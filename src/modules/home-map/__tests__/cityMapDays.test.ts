import { describe, expect, it } from 'vitest';
import { cityMapDays } from '../cityMapDays';
import type { MapEvent } from '../mapTypes';

const TODAY = '2026-12-25';
let n = 0;
const row = (o: Partial<MapEvent> = {}): MapEvent => {
  n += 1;
  const date = o.instance_date ?? TODAY;
  return {
    occurrence_id: `o${n}`,
    event_id: `e${n}`,
    name: `Event ${n}`,
    cover_image_url: null,
    venue_name: 'Studio',
    area: null,
    city_slug: 'london-gb',
    lat: 51.5,
    lng: -0.1,
    instance_date: date,
    start_time: `${date} 20:00:00+00`,
    end_time: `${date} 23:00:00+00`,
    type: 'standard',
    has_party: true,
    has_class: false,
    class_start: null,
    class_end: null,
    party_start: null,
    party_end: null,
    created_at: null,
    updated_at: null,
    freshness_kind: null,
    is_cancelled: false,
    cancellation_reason_label: null,
    ...o,
  };
};
const run = (rows: MapEvent[], nowMin = 12 * 60) =>
  cityMapDays(rows, { today: TODAY, nowMin, citySlug: 'london-gb' });
const todayNames = (rows: MapEvent[], nowMin: number) =>
  run(rows, nowMin).days[0].pins.flatMap((p) => p.events.map((e) => e.name));

describe('cityMapDays', () => {
  it('gives ten days starting today, with nothing for an empty city', () => {
    const m = run([]);
    expect(m.days.map((d) => d.key)).toHaveLength(10);
    expect(m.days[0].key).toBe(TODAY);
    expect(m.days[9].key).toBe('2027-01-03');
    expect(m).toMatchObject({ openingKey: TODAY, later: null, centre: null });
  });

  it('keeps an after-midnight party until it ends', () => {
    const tonight = row({ name: 'late', end_time: '2026-12-26 02:00:00+00' });
    const lastNight = row({
      name: 'yesterday',
      instance_date: '2026-12-24',
      end_time: '2026-12-25 02:00:00+00',
    });
    expect(todayNames([tonight, lastNight], 60)).toEqual(['yesterday', 'late']);
    expect(todayNames([tonight, lastNight], 23 * 60)).toEqual(['late']);
  });

  it('lists a festival once while last night is still running', () => {
    const day = (instance_date: string, end: string) =>
      row({ name: 'fest', occurrence_id: 'f', instance_date, end_time: end });
    const rows = [
      day('2026-12-24', '2026-12-25 02:00:00+00'),
      day(TODAY, '2026-12-26 02:00:00+00'),
    ];
    expect(todayNames(rows, 60)).toEqual(['fest']);
  });

  it('hides a finished event today but keeps one with no end time', () => {
    const done = row({ name: 'done', start_time: `${TODAY} 10:00:00+00`, end_time: `${TODAY} 11:00:00+00` });
    const open = row({ name: 'open', start_time: `${TODAY} 10:00:00+00`, end_time: null });
    expect(todayNames([done, open], 12 * 60)).toEqual(['open']);
    expect(run([open]).days[0].pins[0].events[0].time).toBe('10:00');
  });

  it('keeps an event whose end date is later than today', () => {
    const fest = row({ name: 'fest', end_time: '2026-12-27 01:00:00+00' });
    expect(todayNames([fest], 12 * 60)).toEqual(['fest']);
  });

  it('sets two venues at one spot apart so both can be tapped', () => {
    const [a, b] = run([row({ venue_name: 'A' }), row({ venue_name: 'B' })]).days[0].pins;
    expect([a.lat, a.lng]).not.toEqual([b.lat, b.lng]);
  });

  it('shows both times for a split class and party night', () => {
    const e = row({
      has_class: true,
      class_start: '19:00',
      class_end: '20:00',
      party_start: '20:00',
      party_end: '01:00',
    });
    expect(run([e]).days[0].pins[0].events[0].time).toBe(
      'Class 19:00\u201320:00 \u00b7 Party 20:00\u201301:00',
    );
  });

  it('greys a cancelled pin and does not open on a cancelled-only day', () => {
    const m = run([row({ is_cancelled: true }), row({ instance_date: '2026-12-27' })]);
    expect(m.days[0].pins[0]).toMatchObject({ off: true });
    expect(m.days[0].pins[0].events[0].cancelled).toBe(true);
    expect(m.openingKey).toBe('2026-12-27');
  });

  it('drops rows without coordinates and another city\u2019s festival', () => {
    const m = run([
      row(),
      row({ lat: null, lng: null, venue_name: 'Nowhere' }),
      row({ city_slug: 'tunis-tn', lat: 36.8, lng: 10.2, venue_name: 'Abroad', type: 'festival' }),
    ]);
    expect(m.days[0].pins.map((p) => p.venue)).toEqual(['Studio']);
    expect(m.centre).toEqual([51.5, -0.1]);
  });

  it('puts several events at one venue on one pin, earliest first, with a stable key', () => {
    const rows = [
      row({ name: 'second' }),
      row({ name: 'first', start_time: `${TODAY} 18:00:00+00` }),
      row({ instance_date: '2026-12-26' }),
    ];
    rows[1].slug = 'has-its-own-subdomain';
    const m = run(rows);
    expect(m.days[0].pins).toHaveLength(1);
    expect(m.days[0].pins[0].events.map((e) => e.name)).toEqual(['first', 'second']);
    expect(m.days[1].pins[0].key).toBe(m.days[0].pins[0].key);
    expect(m.days[0].pins[0].events[0].href).toBe(`/event/${rows[1].event_id}?occurrenceId=${rows[1].occurrence_id}`);
  });

  it('names the next date only when all ten days are empty', () => {
    const far = row({ instance_date: '2027-02-26' });
    expect(run([far]).later).toMatchObject({ key: '2027-02-26' });
    expect(run([far]).centre).toEqual([51.5, -0.1]);
    expect(run([far, row()]).later).toBeNull();
  });
});
