// One festival row in the All-Events feed (owner 2026-12-04). Pins the first-visible-day rule.
import { describe, it, expect } from 'vitest';
import type { MapEvent } from '../mapTypes';
import { localFeedGroups, foldFestivalsToFirstVisibleDay } from '../mapListDerivations';

const row = (o: Partial<MapEvent>): MapEvent => ({
  occurrence_id: 'o', event_id: 'e', name: 'T', cover_image_url: null, venue_name: 'V', area: null,
  city_slug: 'london-gb', lat: 51.5, lng: -0.1, instance_date: '2027-02-11',
  start_time: '2027-02-11 19:00:00+00', end_time: '2027-02-11 23:00:00+00', type: 'standard',
  has_party: true, has_class: false, class_start: null, class_end: null, party_start: null,
  party_end: null, created_at: null, updated_at: null, freshness_kind: null, is_cancelled: false,
  cancellation_reason_label: null, ...o,
});
const DAYS = ['2027-02-11', '2027-02-12', '2027-02-13', '2027-02-14'];
const fest = (cancelled: string[] = []) =>
  DAYS.map((d) =>
    row({ occurrence_id: 'occ-f', event_id: 'f', name: 'F', format: 'festival', type: 'festival', instance_date: d, is_cancelled: cancelled.includes(d) }));
const party = (d: string) => row({ occurrence_id: `p-${d}`, event_id: `p-${d}`, format: 'recurring', instance_date: d });
const feed = (extra: MapEvent[] = [], cancelled: string[] = []) => localFeedGroups([...fest(cancelled), ...extra]);
const where = (gs: ReturnType<typeof feed>) =>
  gs.filter((g) => g.items.some((e) => e.event_id === 'f')).map((g) => g.key);

describe('foldFestivalsToFirstVisibleDay', () => {
  it('festival starts today: once, under today, range kept', () => {
    const out = foldFestivalsToFirstVisibleDay(feed(), '2027-02-11');
    expect(where(out)).toEqual(['2027-02-11']);
    expect(out[0].items[0].festivalDateRange).toBeTruthy();
  });
  it('festival already running: sits under today, not its start date', () => {
    const out = foldFestivalsToFirstVisibleDay(feed().filter((g) => g.key >= '2027-02-13'), '2027-02-13');
    expect(where(out)).toEqual(['2027-02-13']);
  });
  it('weekend tab viewed earlier in the week: first weekend day it runs', () => {
    const weekend = feed().filter((g) => ['2027-02-12', '2027-02-13', '2027-02-14'].includes(g.key));
    expect(where(foldFestivalsToFirstVisibleDay(weekend, '2027-02-08'))).toEqual(['2027-02-12']);
  });
  it('first day cancelled: row moves to the first non-cancelled day', () => {
    expect(where(foldFestivalsToFirstVisibleDay(feed([], ['2027-02-11']), '2027-02-11'))).toEqual(['2027-02-12']);
  });
  it('every day cancelled: still one row, on the first day', () => {
    expect(where(foldFestivalsToFirstVisibleDay(feed([], DAYS), '2027-02-11'))).toEqual(['2027-02-11']);
  });
  it('ordinary events untouched; a day left empty is dropped', () => {
    const out = foldFestivalsToFirstVisibleDay(feed([party('2027-02-12')]), '2027-02-11');
    expect(out.map((g) => g.key)).toEqual(['2027-02-11', '2027-02-12']);
    expect(out[1].items.map((e) => e.event_id)).toEqual(['p-2027-02-12']);
  });
  it('a festival row with no date never wins over a dated day', () => {
    const undated = row({ occurrence_id: 'occ-f', event_id: 'f', format: 'festival', type: 'festival', instance_date: null });
    const out = foldFestivalsToFirstVisibleDay(localFeedGroups([...fest(), undated]), '2027-02-20');
    expect(where(out)).toEqual(['2027-02-11']);
  });
  it('only past days visible: falls back to the first visible day', () => {
    expect(where(foldFestivalsToFirstVisibleDay(feed(), '2027-02-20'))).toEqual(['2027-02-11']);
  });
});
