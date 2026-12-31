// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: null }) }));

import { buildDash, compareOf, dayAfterOf, type DashInput, type DashNight, type PastNight } from '../dashModel';
import { homeClockOf, yesterdayOf } from '../homeClock';
import { pastOf, raffleWordsOf } from '../pastNights';
import { isPushed } from '../../shell/pushed';
import { P3_PATHS } from '../../shell/paths';

const TODAY = '2026-11-17';

const night = (i: number, more: Partial<DashNight> = {}): DashNight => ({
  key: `s1:2026-11-${String(17 + i).padStart(2, '0')}`, date: `2026-11-${String(17 + i).padStart(2, '0')}`, when: `Night ${i}`, name: 'Salsa Fridays',
  cancelled: false, going: null, opens: null, taps: {}, ticketsSold: 0, link: 'https://x/event/1', seriesId: 's1', draft: false, ...more,
});
const past = (more: Partial<PastNight> = {}): PastNight => ({
  key: 's1:2026-11-16', seriesId: 's1', date: '2026-11-16', name: 'Salsa Fridays', when: 'Yesterday', cancelled: false, cameIn: null, ticketsSold: null, raffle: null, ...more,
});
const input = (more: Partial<DashInput> = {}): DashInput => ({
  load: 'ready', seat: 'owner', nights: [night(0)], upcomingDates: 1, pageLink: 'https://x/o/1', profileSteps: [], cityOrganisers: null, cityAverage: null,
  sellingViaUs: false, teamCount: 1, ...more,
});
describe('slice 2: day after when the count is missing', () => {
  it('no check-in count: no big number, tickets-sold line only', () => {
    const d = dayAfterOf(past({ cameIn: null, ticketsSold: 12 }));
    expect(d.big).toBeNull();
    expect(d.lines).toEqual(['12 tickets sold']);
  });
  it('a cancelled last night gives no day-after block', () => {
    expect(buildDash(input({ clock: 'after', lastNight: past({ cancelled: true, cameIn: 9 }) })).dayAfter).toBeNull();
  });
  it('one person: singular words', () => {
    const d = dayAfterOf(past({ cameIn: 1, ticketsSold: 1 }));
    expect([d.bigWord, ...d.lines]).toEqual(['person came', '1 ticket sold']);
  });
});

describe('slice 2: Home clock reuses tickets/a/clockState', () => {
  const at = (iso: string) => Date.parse(iso);
  it.each([
    ['5h before start', '2026-11-17T20:00:00Z', '2026-11-17', null, at('2026-11-17T15:00:00Z'), 'before'],
    ['2h before start (door)', '2026-11-17T20:00:00Z', '2026-11-17', null, at('2026-11-17T18:00:00Z'), 'night'],
    ['during', '2026-11-17T20:00:00Z', '2026-11-17', null, at('2026-11-17T23:00:00Z'), 'night'],
    ['tonight over, door shut', '2026-11-17T08:00:00Z', '2026-11-17', null, at('2026-11-17T20:00:00Z'), 'after'],
    ['tonight not started, lastDate is today', '2026-11-17T20:00:00Z', '2026-11-17', '2026-11-17', at('2026-11-17T15:00:00Z'), 'before'],
    ['last night was yesterday', '2026-11-20T20:00:00Z', '2026-11-20', '2026-11-16', at('2026-11-17T10:00:00Z'), 'after'],
    ['last night was a week ago', '2026-11-20T20:00:00Z', '2026-11-20', '2026-11-10', at('2026-11-17T10:00:00Z'), 'before'],
    ['no nights at all', null, null, null, at('2026-11-17T10:00:00Z'), 'before'],
  ] as const)('%s', (_l, iso, nextDate, lastDate, now, want) => {
    expect(homeClockOf(iso, nextDate, lastDate, TODAY, now)).toBe(want);
  });
  it('no day yet (today empty): before, never throws', () => expect(homeClockOf(null, null, '2026-11-16', '', at('2026-11-17T10:00:00Z'))).toBe('before'));
  it('yesterday crosses a month', () => expect(yesterdayOf('2026-12-01')).toBe('2026-11-30'));
});

describe('slice 2: Compare nights', () => {
  it('ranks by Who came, falls back to Going, drops cancelled / unknown / zero', () => {
    const m = compareOf([
      past({ key: 'a', cameIn: 4 }), past({ key: 'b', cameIn: 40 }), past({ key: 'c', cameIn: null, going: 9 }),
      past({ key: 'd', cameIn: 99, cancelled: true }), past({ key: 'e', cameIn: 0 }), past({ key: 'f', cameIn: null }),
    ]);
    expect(m.rows.map((r) => `${r.key}:${r.value} ${r.word}`)).toEqual(['b:40 came', 'c:9 going', 'a:4 came']);
    expect(m.empty).toBeNull();
  });
  it('is a pushed screen (no bottom tabs)', () => expect(isPushed(P3_PATHS.compare)).toBe(true));
});

describe('slice 2: reads', () => {
  const rn = (date: string, more: Record<string, unknown> = {}) => ({ occurrenceId: `o-${date}`, date, startLocal: null, chip: 'past', raffleOn: false, entries: 0, locked: false, winner: null, canSet: false, refuseReason: null, ...more }) as never;
  it('past nights: before today, most recent first, capped, across series; refused reads skipped', () => {
    const got = pastOf([
      { seriesId: 's1', name: 'A', read: { kind: 'ok', read: { seriesId: 's1', canEdit: true, viewOnlyReason: null, role: 'owner', seriesEnabled: true, adminLocked: false, audience: 'new_only', audienceAdminSet: false, nights: [rn('2026-11-01'), rn('2026-11-10'), rn('2026-11-17'), rn('2026-11-24')] } } },
      { seriesId: 's2', name: 'B', read: { kind: 'ok', read: { seriesId: 's2', canEdit: false, viewOnlyReason: 'ask an owner', role: 'contributor', seriesEnabled: true, adminLocked: false, audience: 'new_only', audienceAdminSet: false, nights: [rn('2026-11-15')] } } },
      { seriesId: 's3', name: 'C', read: { kind: 'refused' } },
    ], TODAY, 2);
    expect(got.map((g) => `${g.seriesId}:${g.night.date}`)).toEqual(['s1:2026-11-10', 's2:2026-11-15'].reverse());
  });
  it('a festival still running is not past; it is once its last day is over', () => {
    const at = (end: string) => pastOf([
      { seriesId: 's1', name: 'A', read: { kind: 'ok', read: { seriesId: 's1', canEdit: true, viewOnlyReason: null, role: 'owner', seriesEnabled: true, adminLocked: false, audience: 'new_only', audienceAdminSet: false, nights: [rn('2026-11-15')] } } },
    ], TODAY, 5, false, new Map([[(rn('2026-11-15') as { occurrenceId: string }).occurrenceId, end]])).length;
    expect([at('2026-11-18'), at(TODAY), at('2026-11-16')]).toEqual([0, 0, 1]);
  });
  it('raffle words', () => {
    expect(raffleWordsOf(rn('d', { winner: { firstName: 'Ana', drawnAt: null, entriesAtDraw: 3 } }))).toBe('Raffle winner: Ana');
    expect(raffleWordsOf(rn('d', { raffleOn: true, entries: 1 }))).toBe('Raffle closed');
    expect(raffleWordsOf(rn('d', { raffleOn: true, entries: 9, chip: 'locked' }))).toBeNull(); // tonight, still running
    expect(raffleWordsOf(rn('d', { raffleOn: true, entries: 0 }))).toBeNull();
  });
});
