/** tonightRows against the shapes the live feed sends (read 2026-12-26). */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { nightKey, nightWindow, stillOn, tonightList, type NightRow } from '@/lib/tonightRows';
import { asWallClockOrNull } from '@/lib/time/wallClock';

const wc = (s: string | null) => asWallClockOrNull(s);
const row = (o: Partial<NightRow> = {}): NightRow => ({
  id: 'e', occurrenceId: 'o', instanceDate: '2027-01-15', cityTimezone: 'Europe/London', citySlug: 'london-gb',
  format: 'recurring', type: 'standard', isCancelled: false,
  occurrenceStartsAt: wc('2027-01-15 21:00:00+00'), occurrenceEndsAt: wc('2027-01-16 03:00:00+00'),
  classStart: null, classEnd: null, partyStart: null, partyEnd: null, ...o,
});
const onAt = (r: NightRow, iso: string) => {
  const { start, end } = nightWindow(r);
  const t = Date.parse(iso);
  return !!start && !!end && t >= start.getTime() && t < end.getTime();
};

// Birmingham: the run stamps are the same on every day; the day's times differ.
const fest = (instanceDate: string, o: Partial<NightRow>) =>
  row({
    instanceDate, format: 'festival', type: 'festival', citySlug: 'birmingham-gb',
    occurrenceStartsAt: wc('2026-12-31 20:00:00+00'), occurrenceEndsAt: wc('2027-01-02 18:00:00+00'), ...o,
  });
const dayOne = fest('2026-12-31', { partyStart: '20:00', partyEnd: '06:00' });
const dayTwo = fest('2027-01-01', { classStart: '12:00', classEnd: '18:00', partyStart: '21:00', partyEnd: '06:00' });

describe('B7: a festival day is timed from that day', () => {
  it.each([
    { t: '2027-01-01T03:00:00Z', one: true, two: false },
    { t: '2027-01-01T09:00:00Z', one: false, two: false },
    { t: '2027-01-01T12:00:00Z', one: false, two: true },
    { t: '2027-01-01T22:00:00Z', one: false, two: true },
  ])('$t: day one $one, day two $two', ({ t, one, two }) => {
    expect(onAt(dayOne, t)).toBe(one);
    expect(onAt(dayTwo, t)).toBe(two);
  });
  it('Budapest 13:00 local is on at 12:00 London', () => {
    const r = fest('2027-02-26', { cityTimezone: 'Europe/Budapest', classStart: '13:00', classEnd: '18:00' });
    expect(onAt(r, '2027-02-26T12:00:00Z')).toBe(true);
    expect(onAt(r, '2027-02-26T11:59:00Z')).toBe(false);
  });
  it.each([
    { label: 'class only', o: { classStart: '11:00', classEnd: '18:00' }, end: '2027-01-02T18:00:00.000Z' },
    { label: 'ends 01:00', o: { partyStart: '20:00', partyEnd: '01:00' }, end: '2027-01-03T01:00:00.000Z' },
  ])('$label', ({ o, end }) => {
    expect(nightWindow(fest('2027-01-02', o)).end?.toISOString()).toBe(end);
  });
  it.each([
    { label: 'no session times', r: fest('2027-01-02', {}) },
    { label: 'no instance date', r: fest('2027-01-02', { instanceDate: null, partyStart: '20:00' }) },
  ])('$label: no window, but still listed', ({ r }) => {
    expect(nightWindow(r)).toEqual({ start: null, end: null });
    expect(tonightList([r], { todayKey: '2027-01-02', citySlug: 'birmingham-gb', now: new Date() })).toHaveLength(1);
  });
  it('a missing or bad timezone reads as London', () => {
    for (const cityTimezone of [null, 'Not/AZone']) {
      expect(nightWindow(row({ cityTimezone })).start?.toISOString()).toBe('2027-01-15T21:00:00.000Z');
    }
  });
});

const after = (r: NightRow, iso: string) =>
  tonightList([r], { todayKey: '2027-01-16', citySlug: 'london-gb', now: new Date(iso) }).length === 1;

describe('B8: after midnight, what is still running stays', () => {
  it.each([
    { t: '2027-01-16T00:01:00Z', kept: true },
    { t: '2027-01-16T02:59:00Z', kept: true },
    { t: '2027-01-16T03:01:00Z', kept: false },
  ])('21:00-03:00 at $t -> $kept', ({ t, kept }) => {
    expect(after(row(), t)).toBe(kept);
  });
  it('at 23:59 it is today’s own row', () => {
    const now = new Date('2027-01-15T23:59:00Z');
    expect(tonightList([row()], { todayKey: '2027-01-15', citySlug: 'london-gb', now })).toHaveLength(1);
  });
  it('one ending exactly 00:00 is gone at 00:00', () => {
    const r = row({ occurrenceEndsAt: wc('2027-01-16 00:00:00+00') });
    expect(after(r, '2027-01-16T00:00:00Z')).toBe(false);
  });
  it('a 00:30 end beats a party_end of 23:59', () => {
    const r = row({ occurrenceEndsAt: wc('2027-01-16 00:30:00+00'), partyStart: '21:00', partyEnd: '23:59' });
    expect(after(r, '2027-01-16T00:15:00Z')).toBe(true);
  });
  it('a cancelled night from yesterday is dropped', () => {
    expect(after(row({ isCancelled: true }), '2027-01-16T00:30:00Z')).toBe(false);
  });
  it('clock-change night: 21:00-03:00 BST ends at 02:00 UTC', () => {
    const r = row({
      instanceDate: '2027-03-27',
      occurrenceStartsAt: wc('2027-03-27 21:00:00+00'), occurrenceEndsAt: wc('2027-03-28 03:00:00+00'),
    });
    const at = (iso: string) =>
      tonightList([r], { todayKey: '2027-03-28', citySlug: 'london-gb', now: new Date(iso) }).length;
    expect(at('2027-03-28T01:59:00Z')).toBe(1);
    expect(at('2027-03-28T02:00:00Z')).toBe(0);
  });
  it('the same event on both days has two keys', () => {
    expect(nightKey(row())).not.toBe(nightKey(row({ instanceDate: '2027-01-16' })));
  });
});

describe('B11: stillOn', () => {
  it('drops cancelled and finished, keeps running, upcoming and untimed', () => {
    const rows = [
      row({ id: 'run' }),
      row({ id: 'off', isCancelled: true }),
      row({ id: 'done', occurrenceEndsAt: wc('2027-01-15 21:30:00+00') }),
      row({ id: 'open', occurrenceEndsAt: null }),
    ];
    expect(stillOn(rows, new Date('2027-01-15T22:00:00Z')).map((r) => r.id)).toEqual(['run', 'open']);
  });
});

describe('guard: an event address is never pushed through navigate', () => {
  it('no source file calls navigate on eventHref', () => {
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const p = join(dir, name);
        if (statSync(p).isDirectory()) {
          if (name !== '__tests__') walk(p);
        } else if (/\.tsx?$/.test(name)) files.push(p);
      }
    };
    ['src', 'app'].forEach(walk);
    expect(files.length).toBeGreaterThan(100);
    expect(files.filter((f) => /navigate\(\s*eventHref\(/.test(readFileSync(f, 'utf8')))).toEqual([]);
  });
});
