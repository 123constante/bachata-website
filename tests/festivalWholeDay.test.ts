// @vitest-environment node
/**
 * Festivals are WHOLE DAYS, first to last, on every surface that hands a date to a calendar or to
 * Google: the page's Add to Calendar links, its JSON-LD, the public .ics feed and Explore's day
 * groups. Never a clock time, and a festival with no start or end time still has its dates.
 * Shapes are the prod ones (read-only survey 2026-12-30): every live festival is one occurrence
 * whose end is usually the closing party's, the morning AFTER the last day.
 */
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { Route, Routes, StaticRouter } from 'react-router';
import { beforeAll, afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

type Reply = { data: unknown; error: { message: string } | null };
const db = vi.hoisted(() => ({
  rows: [] as Record<string, unknown>[],
  detail: (() => ({ data: null, error: null })) as (id: string) => Reply,
  detailCalls: [] as string[],
}));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    rpc: async (fn: string, args?: { p_event_id?: string }) => {
      if (fn === 'get_public_events_list_v2') return { data: db.rows, error: null };
      if (fn === 'get_public_festival_detail_v2') {
        db.detailCalls.push(args?.p_event_id ?? '');
        return db.detail(args?.p_event_id ?? '');
      }
      return { data: [], error: null };
    },
  },
}));

import { groupByDay } from '@/components/search/explore/exploreFilters';
import { buildEventJsonLd } from '@/lib/buildEventJsonLd';
import { festivalWholeDayRange } from '@/lib/time/wallClock';
import { EVENT_UUID, IDS_A, TZ, installFixtureFetchGate, removeFixtureFetchGate, seedClient } from './fixtures/festivalFixture';

const NO_CLOCK = /Invalid Date|NaN|00:00|T\d{6}/;

// [shape, first, last, compact start, compact EXCLUSIVE end]
const SPANS: Array<[string, string, string, string, string]> = [
  ['one day', '2027-01-22', '2027-01-22', '20270122', '20270123'],
  ['three days', '2027-02-05', '2027-02-07', '20270205', '20270208'],
  ['month boundary', '2026-10-30', '2026-11-01', '20261030', '20261102'],
  ['last day ends a month (Feb)', '2027-02-26', '2027-02-28', '20270226', '20270301'],
  ['year boundary', '2026-12-31', '2027-01-02', '20261231', '20270103'],
  ['clocks go forward (28 Mar 2027)', '2027-03-26', '2027-03-28', '20270326', '20270329'],
  ['clocks go back (25 Oct 2026)', '2026-10-23', '2026-10-25', '20261023', '20261026'],
];
const dashed = (c: string) => `${c.slice(0, 4)}-${c.slice(4, 6)}-${c.slice(6)}`;

describe('festivalWholeDayRange', () => {
  it.each(SPANS)('%s', (_s, firstDay, lastDay, start, end) => {
    expect(festivalWholeDayRange(firstDay, lastDay)).toEqual({ start, end, endKey: dashed(end), firstDay, lastDay });
  });
  it.each([null, undefined, '', '2027-02-30', '2027-02-04'])('unusable last day %s: the first day alone', (last) => {
    expect(festivalWholeDayRange('2027-02-05', last)).toMatchObject({ start: '20270205', end: '20270206', lastDay: '2027-02-05' });
  });
  it.each([null, undefined, '', 'soon', '2027-02-30', '2027-02-05T22:00:00+00:00'])('no readable first day (%s): null', (first) => {
    expect(festivalWholeDayRange(first, '2027-02-07')).toBeNull();
  });
});

// --- the public .ics feed ----------------------------------------------------

const ID = 'e0000000-0000-0000-0000-000000000001';
const row = (over: Record<string, unknown>) => ({
  event_id: ID, occurrence_id: 'o0000000-0000-0000-0000-000000000001', name: 'Test Festival',
  type: 'festival', format: 'festival', category: null, occurrence_date: '2027-02-05',
  starts_at: '2027-02-05T22:00:00+00:00', ends_at: '2027-02-08T03:00:00+00:00',
  city_slug: 'london-gb', city_name: 'London', city_timezone: 'Europe/London', venue_id: null,
  venue_name: null, venue_address: null, organiser_id: null, organiser_name: null,
  cover_image_url: null, is_recurring: false, has_timed_session: true, is_cancelled: false, ...over,
});
const span = (local_start: string | null, local_end: string | null) => () => ({
  data: { event_id: ID, identity: { name: 'Test Festival' }, dates: { local_start, local_end, timezone: 'Europe/London' }, schedule: [], passes: [] },
  error: null,
});
const feedDates = async (...rows: Record<string, unknown>[]) => {
  db.rows = rows;
  const { loader } = await import('../app/routes/api.ics.calendar');
  const body = await (await loader({ request: new Request('https://x/api/ics/calendar') } as never)).text();
  return body.split('\r\n').filter((l) => /^DT(START|END)/.test(l));
};
const lines = (start: string, end: string) => [`DTSTART;VALUE=DATE:${start}`, `DTEND;VALUE=DATE:${end}`];

describe('public .ics feed', () => {
  beforeEach(() => { db.detail = () => ({ data: null, error: null }); db.detailCalls = []; });

  it.each(SPANS)('null start and end, %s: the programme days', async (_s, first, last, start, end) => {
    db.detail = span(first, last);
    expect(await feedDates(row({ occurrence_date: first, starts_at: null, ends_at: null, has_timed_session: false }))).toEqual(lines(start, end));
  });
  it('null occurrence_date too: the programme still dates it', async () => {
    db.detail = span('2027-02-05', '2027-02-07');
    expect(await feedDates(row({ occurrence_date: null, starts_at: null, ends_at: null }))).toEqual(lines('20270205', '20270208'));
  });
  it('timed, closing party past midnight: not one day too many', async () => {
    db.detail = span('2027-02-05', '2027-02-07');
    expect(await feedDates(row({}))).toEqual(lines('20270205', '20270208'));
  });
  it('programme read fails: the row alone gives the same days, and the feed still serves', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    db.detail = () => ({ data: null, error: { message: 'boom' } });
    expect(await feedDates(row({}))).toEqual(lines('20270205', '20270208'));
    expect(await feedDates(row({ ends_at: '2027-02-07T23:00:00+00:00' }))).toEqual(lines('20270205', '20270208'));
    expect(await feedDates(row({ starts_at: null, ends_at: null }))).toEqual(lines('20270205', '20270206'));
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });
  it('a second night of the same festival is not given the whole span', async () => {
    db.detail = span('2027-02-05', '2027-02-07');
    expect(await feedDates(row({ occurrence_date: '2027-02-06', starts_at: null, ends_at: null }))).toEqual(lines('20270206', '20270207'));
  });
  it('no date anywhere: no date lines, never Invalid Date', async () => {
    expect(await feedDates(row({ occurrence_date: null, starts_at: null, ends_at: null }))).toEqual([]);
  });
  it.each(['party', 'class', 'course'])('a %s is unchanged: real instants, no festival read', async (type) => {
    const night = row({ type, format: type === 'course' ? 'course' : 'recurring', category: type,
      occurrence_date: '2027-07-15', starts_at: '2027-07-15T20:00:00+00:00', ends_at: '2027-07-16T01:00:00+00:00' });
    expect(await feedDates(night)).toEqual(['DTSTART:20270715T190000Z', 'DTEND:20270716T000000Z']);
    expect(await feedDates({ ...night, starts_at: null, ends_at: null })).toEqual([]);
    expect(db.detailCalls).toEqual([]);
  });
});

// --- the festival page, server-rendered (signed out; the fixture carries NO start or end time) ---

describe('festival page', () => {
  beforeAll(() => installFixtureFetchGate('festivalWholeDay'));
  afterAll(removeFixtureFetchGate);

  type Dates = Record<string, string | null>;
  const page = async (dates: Dates, snapshot: Record<string, unknown> = {}) => {
    const client = await seedClient([], undefined, IDS_A);
    const { festivalDetailQueryKey, parseFestivalDetail } = await import('@/modules/event-page/useFestivalDetailQuery');
    client.setQueryData(festivalDetailQueryKey(EVENT_UUID), parseFestivalDetail({
      event_id: EVENT_UUID, identity: { name: IDS_A.name }, dates: { timezone: TZ, ...dates }, schedule: [], passes: [],
    }));
    client.setQueryData(['festival-snapshot', EVENT_UUID], {
      occurrence_effective: { is_cancelled: false, cancellation_reason_label: null, ...snapshot },
    });
    const { AppProviders } = await import('@/App');
    const { default: FestivalDetail } = await import('@/pages/FestivalDetail');
    const html = renderToString(
      createElement(AppProviders, { client } as never,
        createElement(StaticRouter, { location: `/festival/${EVENT_UUID}` } as never,
          createElement(Routes, null, createElement(Route, {
            path: '/festival/:id', element: createElement(FestivalDetail, { serverTodayKey: '2026-07-01' }),
          })))),
    );
    const ld = [...html.matchAll(/<script type="application\/ld\+json"[^>]*>(.*?)<\/script>/gs)]
      .map((m) => JSON.parse(m[1])).find((n) => n['@type'] === 'Event');
    const href = (host: string) => {
      const m = html.match(new RegExp(`href="(https://${host}[^"]*)"`));
      return m ? new URL(m[1].replace(/&amp;/g, '&')).searchParams : null;
    };
    return { ld, google: href('calendar.google.com'), outlook: href('outlook.live.com') };
  };
  const expectDays = (p: Awaited<ReturnType<typeof page>>, first: string, last: string, start: string, end: string) => {
    expect([p.ld.startDate, p.ld.endDate]).toEqual([first, last]);
    expect(p.google?.get('dates')).toBe(`${start}/${end}`);
    expect([p.outlook?.get('allday'), p.outlook?.get('startdt'), p.outlook?.get('enddt')]).toEqual(['true', first, dashed(end)]);
    expect(`${p.google} ${p.outlook} ${p.ld.startDate} ${p.ld.endDate}`).not.toMatch(NO_CLOCK);
  };

  it.each(SPANS)('null start and end, %s: links and JSON-LD carry the days', async (_s, first, last, start, end) => {
    expectDays(await page({ local_start: first, local_end: last, starts_at: null, ends_at: null }), first, last, start, end);
  });
  it('timed, closing party past midnight: the same whole days', async () => {
    expectDays(await page({ local_start: '2027-02-05', local_end: '2027-02-07', starts_at: '2027-02-05T22:00:00+00:00', ends_at: '2027-02-08T03:00:00+00:00' }),
      '2027-02-05', '2027-02-07', '20270205', '20270208');
  });
  it('no programme and no time: the night\u2019s own date', async () => {
    expectDays(await page({ local_start: null, local_end: null }, { local_date: '2027-02-05' }), '2027-02-05', '2027-02-05', '20270205', '20270206');
  });
  it('no readable first day: no calendar link and no JSON-LD date', async () => {
    const p = await page({ local_start: null, local_end: null });
    expect(p.ld.name).toBe(IDS_A.name); // the node is there; only the dates are absent
    expect(p.ld).not.toHaveProperty('startDate');
    expect(p.ld).not.toHaveProperty('endDate');
    expect([p.google, p.outlook]).toEqual([null, null]);
  });
  it('a non-festival node keeps exactly the start it was given', () => {
    const node = (startDate: string) => buildEventJsonLd({ name: 'Party', url: 'u', startDate });
    expect(node('2027-07-15T19:00:00.000Z')?.startDate).toBe('2027-07-15T19:00:00.000Z');
    expect(node('')?.startDate).toBe('');
  });
});

describe('Explore day groups', () => {
  const ev = (over: Record<string, unknown>) =>
    ({ id: 'a', name: 'A', poster_url: null, city_slug: null, event_type: 'festival', start_time: null, ...over }) as never;
  const now = new Date('2027-01-01T12:00:00Z');
  const keys = (e: never) => groupByDay([e], now).map((g) => [g.key, g.label]);

  it('an untimed festival sits under its date', () => {
    expect(keys(ev({ occurrence_date: '2027-02-05' }))).toEqual([['2027-02-05', 'Fri 5 Feb']]);
    expect(keys(ev({ start_time: '2027-02-05' }))).toEqual([['2027-02-05', 'Fri 5 Feb']]);
  });
  it('timed festival, undated festival and a party are unchanged', () => {
    expect(keys(ev({ start_time: '2027-02-05T22:00:00+00:00' }))).toEqual([['2027-02-05', 'Fri 5 Feb']]);
    expect(keys(ev({}))).toEqual([['tbc', 'Date to be confirmed']]);
    expect(keys(ev({ event_type: 'party', occurrence_date: '2027-02-05' }))).toEqual([['tbc', 'Date to be confirmed']]);
  });
});
