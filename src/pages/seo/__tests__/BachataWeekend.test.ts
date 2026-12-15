// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { CalendarEventRow } from '@/integrations/supabase/eventRpcs';
import { flags } from '@/lib/featureFlags';
import { WEEKEND_FAQS, buildWeekendFaqJsonLd } from '../weekendFaq';
import { dayHeading, fmtTime, groupWeekend, weekendDayKeys, weekendSeoInput } from '../BachataWeekend';

const ev = (id: string, day: string, hm = '19:30', extra: Record<string, unknown> = {}) =>
  ({
    event_id: id, name: `E ${id}`, instance_date: day,
    occurrence_starts_at: `${day} ${hm}:00+00`, location: 'Venue', ...extra,
  }) as unknown as CalendarEventRow;

describe('weekendDayKeys (2026-12-07 is a Monday)', () => {
  it.each([
    ['2026-12-07', ['2026-12-11', '2026-12-12', '2026-12-13']],
    ['2026-12-08', ['2026-12-11', '2026-12-12', '2026-12-13']],
    ['2026-12-09', ['2026-12-11', '2026-12-12', '2026-12-13']],
    ['2026-12-10', ['2026-12-11', '2026-12-12', '2026-12-13']],
    ['2026-12-11', ['2026-12-11', '2026-12-12', '2026-12-13']],
    ['2026-12-12', ['2026-12-12', '2026-12-13']],
    ['2026-12-13', ['2026-12-13']],
  ])('%s', (today, want) => expect(weekendDayKeys(today)).toEqual(want));
});

describe('groupWeekend', () => {
  const today = '2026-12-10';
  it('heading format', () => expect(dayHeading('2026-12-11')).toBe('Friday 11 Dec'));
  it('weekly class shows once per day', () => {
    const d = groupWeekend([ev('a', '2026-12-11'), ev('a', '2026-12-11'), ev('a', '2026-12-18')], today);
    expect(d[0].events).toHaveLength(1);
  });
  it('same event_id on Fri and Sat shows twice', () => {
    const d = groupWeekend([ev('f', '2026-12-11'), ev('f', '2026-12-12')], today);
    expect([d[0].events.length, d[1].events.length]).toEqual([1, 1]);
  });
  it('no-venue row kept; empty day and empty weekend', () => {
    const d = groupWeekend([ev('n', '2026-12-12', '20:00', { location: null })], today);
    expect(d[1].events).toHaveLength(1);
    expect(d[0].events).toHaveLength(0);
    expect(groupWeekend([], today).every((x) => x.events.length === 0)).toBe(true);
  });
  it('days outside the window are ignored; sorted by start', () => {
    const d = groupWeekend([ev('b', '2026-12-11', '21:00'), ev('a', '2026-12-11', '19:00'), ev('x', '2026-12-14')], today);
    expect(d[0].events.map((e) => e.event_id)).toEqual(['a', 'b']);
    expect(d.flatMap((x) => x.events)).toHaveLength(2);
  });
  it('caps at 30 rows', () => {
    const many = Array.from({ length: 40 }, (_, i) => ev(`e${i}`, '2026-12-11'));
    expect(groupWeekend(many, today).flatMap((x) => x.events)).toHaveLength(30);
  });
  it('BST: stored 19:30 stays 19:30 (wall clock, no Date(iso))', () => {
    const d = groupWeekend([ev('s', '2026-07-10', '19:30')], '2026-07-08');
    expect(fmtTime(d[0].events[0].occurrence_starts_at)).toBe('19:30');
  });
  it('Monday: window still reaches Sunday; Sunday row shown', () => {
    const d = groupWeekend([ev('m', '2026-12-13'), ev('f', '2026-12-11')], '2026-12-07');
    expect(d.map((x) => x.key)).toEqual(['2026-12-11', '2026-12-12', '2026-12-13']);
    expect(d.flatMap((x) => x.events)).toHaveLength(2);
  });
  it('cancelled rows are not shown', () => {
    const d = groupWeekend([ev('c', '2026-12-11', '19:30', { is_cancelled: true }), ev('k', '2026-12-11')], '2026-12-10');
    expect(d.flatMap((x) => x.events).map((e) => e.event_id)).toEqual(['k']);
  });
});

describe('weekendSeoInput', () => {
  it('indexable with exact title', () => {
    const s = weekendSeoInput();
    expect(s.title).toBe('Bachata this weekend in London | Classes & Socials');
    expect(s.noindex).toBeUndefined();
  });
});

describe('weekend FAQ (one array, JSON-LD mirrors it)', () => {
  it('has 4 non-empty, unique entries', () => {
    expect(WEEKEND_FAQS).toHaveLength(4);
    for (const f of WEEKEND_FAQS) { expect(f.q.trim()).not.toBe(''); expect(f.a.trim()).not.toBe(''); }
    expect(new Set(WEEKEND_FAQS.map((f) => f.q)).size).toBe(4);
  });
  it('JSON-LD equals the visible text', () => {
    const ld = buildWeekendFaqJsonLd();
    expect(ld['@type']).toBe('FAQPage');
    expect(ld.mainEntity).toHaveLength(WEEKEND_FAQS.length);
    WEEKEND_FAQS.forEach((f, i) => {
      expect(ld.mainEntity[i].name).toBe(f.q);
      expect(ld.mainEntity[i].acceptedAnswer.text).toBe(f.a);
    });
  });
  it('answers carry no claim that can go stale', () => {
    for (const f of WEEKEND_FAQS) expect(f.a.replace('24-hour', '')).not.toMatch(/\d|\bfirst\b|\busually\b/i);
  });
  it('weekendPoster flag is off when the env var is unset', () => {
    expect(flags.weekendPoster).toBe(false);
  });
});
