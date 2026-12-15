// @vitest-environment jsdom
/**
 * S5 (plan 4.4 S5 row, boards C33 / C36 / C37 / C42-C45): My events, one event
 * (dates first, D23), its details, pause / resume / end / repeats / put back.
 * Every action sends exactly ONE command of the pinned kind with the series id
 * and expected_version, then lands on Done (D29, no Undo: D49/D61). The clock
 * is frozen on Tuesday 20 October 2026 and the dates straddle 25 October.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { Route } from 'react-router-dom';

const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc, from: () => ({ select: () => ({ is: () => ({ order: async () => ({ data: [], error: null }) }) }) }) },
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));

import Done from '@/modules/organiser/flows/Done';
import { ORG_PATHS } from '@/modules/organiser/shell/paths';
import { seriesChip } from '@/modules/organiser/jobs/homeJobs';
import { VERSION_CONFLICT, WARN_END } from '@/modules/organiser/shared/copy';
import { FLYER_LABEL } from '@/modules/organiser/shared/flyerLabel';
import { eventStepPath, detailEditPath, COURSE_STOP_REASON } from '@/modules/organiser/flows/event/eventSteps';
import {
  A, AFTER, B, BEFORE, FROZEN, GONE, PAUSED, answer, commandsOf, comingRun, day, defaultWorld, flush, home, mount, series, today, tooSmall, type World,
} from '@/modules/organiser/flows/add/__tests__/fixtures';
import type { HomeSeriesFull } from '@/modules/organiser/shared/homeModel';

const WEEKLY_FRIDAY = { mode: 'weekly', weekdays: [5], interval: 1, end: { kind: 'none' } };

let world: World;
let wsOver: Record<string, Record<string, unknown>>;
let hasMore: Record<string, boolean>;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(FROZEN);
  rpc.mockReset();
  world = defaultWorld();
  wsOver = {};
  hasMore = {};
  answer(rpc, () => world);
  const base = rpc.getMockImplementation() as (fn: string, args: Record<string, unknown>) => Promise<unknown>;
  rpc.mockImplementation(async (fn: string, args: Record<string, unknown>) => {
    if (fn !== 'admin_event_workspace_p5') return base(fn, args);
    const id = String(args.p_series_id);
    const s = world.series.find((x) => x.id === id);
    return {
      data: {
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
      },
      error: null,
    };
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const where = () => screen.getByTestId('where').textContent;
const send = async (testId = 'event-step-send') => {
  const btn = await screen.findByTestId(testId);
  await waitFor(() => expect(btn.hasAttribute('disabled')).toBe(false));
  fireEvent.click(btn);
  await flush();
};

type Case = { name: string; id: string; step: Parameters<typeof eventStepPath>[1]; pick?: string; kind: string; payload: Record<string, unknown>; done: RegExp };
const CASES: Case[] = [
  { name: 'pause', id: A, step: 'pause', kind: 'series.set_lifecycle', payload: { to: 'paused' }, done: /^Paused/ },
  { name: 'resume', id: PAUSED, step: 'resume', kind: 'series.set_lifecycle', payload: { to: 'live' }, done: /^Live/ },
  { name: 'end', id: A, step: 'end', kind: 'series.end_run', payload: {}, done: /^Ended/ },
  { name: 'change the day', id: A, step: 'day', pick: 'event-day-6', kind: 'series.set_recurrence', payload: { ...WEEKLY_FRIDAY, weekdays: [6] }, done: /Saturday/ },
  { name: 'stop repeating', id: A, step: 'stop', kind: 'series.stop_repeating', payload: { keep_occurrence_ids: [BEFORE, AFTER] }, done: /^Stops repeating/ },
];

type Field = { field: Parameters<typeof detailEditPath>[1]; value: string; key: string; sent: unknown };
const FIELDS: Field[] = [
  { field: 'name', value: 'Friday Social Club', key: 'name', sent: 'Friday Social Club' },
  // 'music' is chips since SW1: events/__tests__/sw1.parity.test.tsx
  { field: 'tickets', value: 'https://tickets.example.com/x', key: 'default_ticket_url', sent: 'https://tickets.example.com/x' },
  { field: 'about', value: 'Open social, all levels.', key: 'default_description', sent: 'Open social, all levels.' },
];

describe('world sanity', () => {
  it('the fixture world straddles 25 October', () => {
    expect(home(world).today).toBe('2026-10-20');
    expect(world.occs[A].some((o) => o.date < '2026-10-25')).toBe(true);
    expect(world.occs[A].some((o) => o.date > '2026-10-25')).toBe(true);
  });
});
