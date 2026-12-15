// @vitest-environment jsdom
/**
 * S5 fix pass (REVIEW-S5 SHOULD-1..3, NOTE-2, NOTE-4, NOTE-5). The same frozen
 * Tuesday 20 October 2026 world as s5.events; the venue list and the city
 * lookup are stubbed so the venue row can write.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { Route } from 'react-router-dom';

const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc, from: () => ({ select: () => ({ is: () => ({ order: async () => ({ data: [], error: null }) }) }) }) },
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
const VENUE = { id: 'venue-2', name: 'The Loft', neighbourhood: 'Soho', city_name: 'London', address: null, postcode: null };
vi.mock('@/modules/organiser/shared/publicVenues', async (orig) => ({
  ...(await orig<typeof import('@/modules/organiser/shared/publicVenues')>()),
  useVenueOptions: () => ({ data: [VENUE], isError: false, isFetching: false, refetch: async () => undefined }),
}));
vi.mock('@/modules/organiser/shared/createCity', () => ({ resolveCreateCityId: async () => 'city-london' }));

import Done from '@/modules/organiser/flows/Done';
import { ORG_PATHS } from '@/modules/organiser/shell/paths';
import { endedOnLabel, eventLock } from '@/modules/organiser/shared/eventState';
import { eventStepPath, detailEditPath, FULL_READ_STOP_REASON } from '@/modules/organiser/flows/event/eventSteps';
import { detailCommand, detailValue, parseEventWorkspace, type TextDetail } from '../eventModel';
import {
  A, PAUSED, answer, commandsOf, comingRun, day, defaultWorld, flush, mount, series, today, type World,
} from '@/modules/organiser/flows/add/__tests__/fixtures';

const WEEKLY_FRIDAY = { mode: 'weekly', weekdays: [5], interval: 1, end: { kind: 'none' } };

let world: World;
let wsOver: Record<string, Record<string, unknown>>;
let hasMore: Record<string, boolean>;

const wsRaw = (id: string) => {
  const s = world.series.find((x) => x.id === id);
  return {
    series: {
      series: {
        id, name: s?.name ?? '', format: s?.format ?? 'recurring', lifecycle_status: s?.lifecycle_status ?? 'live', version: world.seriesVersion,
        default_local_start_time: '20:00:00', default_start_date: '2026-01-02', default_venue_id: null, default_ticket_url: null,
        default_description: 'Open social', default_level: null, instagram_url: null, default_music_styles: ['Bachata'],
        recurrence_rule: WEEKLY_FRIDAY, removed_dates: [], ...(wsOver[id] ?? {}),
      },
      program: [],
    },
    occurrences: (world.occs[id] ?? []).map((o) => ({ id: o.id, occurrence_date: o.date, lifecycle_status: o.status, version: o.version, materialised_start_utc: `${o.date}T20:00:00Z` })),
    meta: { has_more: hasMore[id] ?? false },
  };
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-10-20T12:00:00Z'));
  rpc.mockReset();
  world = defaultWorld();
  wsOver = {};
  hasMore = {};
  answer(rpc, () => world);
  const base = rpc.getMockImplementation() as (fn: string, args: Record<string, unknown>) => Promise<unknown>;
  rpc.mockImplementation(async (fn: string, args: Record<string, unknown>) =>
    fn === 'admin_event_workspace_p5' ? { data: wsRaw(String(args.p_series_id)), error: null } : base(fn, args));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const where = () => screen.getByTestId('where').textContent;

type StatusShape = { name: string; status: string; occs: () => World['occs'][string]; endedOn?: string; lock: boolean; endedLine: string | null; none: RegExp };
const SHAPES: StatusShape[] = [
  { name: 'ended', status: 'ended', occs: () => [{ id: 'p1', date: day(-30), status: 'scheduled', version: 1 }], endedOn: '2026-09-05', lock: true, endedLine: 'Ended on Saturday 5 September', none: /^No coming dates$/ },
  { name: 'ended, cancelled-only', status: 'ended', occs: () => [{ id: 'c1', date: day(-12), status: 'cancelled', version: 1 }], endedOn: '2026-10-01', lock: true, endedLine: 'Ended on Thursday 1 October', none: /^No coming dates$/ },
  { name: 'archived', status: 'archived', occs: () => [], lock: true, endedLine: null, none: /^No coming dates$/ },
  { name: 'paused, 0 coming dates', status: 'paused', occs: () => [], lock: false, endedLine: null, none: /Resume it to add dates/ },
  { name: 'live, 0 coming dates', status: 'live', occs: () => [], lock: false, endedLine: null, none: /Add a date/ },
];

describe('NOTE-2: detailCommand is null for an unchanged value, on its own', () => {
  const FIELDS: TextDetail[] = ['name', 'level', 'music', 'tickets', 'instagram', 'about'];
  it.each(FIELDS)('%s', (field) => {
    world = defaultWorld();
    wsOver = { [A]: { default_level: 'All levels', default_ticket_url: 'https://t.example.com/x', instagram_url: 'https://www.instagram.com/x', default_music_styles: ['Bachata', 'Kizomba'] } };
    hasMore = {};
    const ws = parseEventWorkspace(wsRaw(A));
    expect(detailCommand(ws, field, detailValue(ws, field))).toBeNull();
    expect(detailCommand(ws, field, ` ${detailValue(ws, field)} `)).toBeNull();
  });
});

it('detail edit paths stay as pinned', () => {
  expect(detailEditPath(A, 'about')).toBe(`${ORG_PATHS.eventDetails(A)}?edit=about`);
});
