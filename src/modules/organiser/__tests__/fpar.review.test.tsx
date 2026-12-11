// @vitest-environment jsdom
/**
 * F-PAR review fixes (PAR-A S2/N1, PAR-B B1/S4/S5/S6/S7/S9/N5-N9): each item is
 * pinned table-driven where it is a mapping, and rendered where it is a screen.
 * The clock is frozen on Tuesday 20 October 2026 (flows/add fixtures).
 */
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc, from: () => ({ select: () => ({ is: () => ({ order: async () => ({ data: [], error: null }) }) }) }) },
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
// A1 is on in prod (main #869); the gate is the rollback switch. Section 12 holds the OFF row, so the
// switch is read live here: on for every other test, off only inside that row.
const a1 = vi.hoisted(() => ({ on: true }));
vi.mock('@/modules/organiser/shared/a1Gate', () => ({ get A1_APPLIED() { return a1.on; } }));

import Done from '@/modules/organiser/flows/Done';
import { ORG_PATHS } from '@/modules/organiser/shell/paths';
import { NO_COMING, PUT_IT_BACK } from '@/modules/organiser/shared/copy';
import { parseEventWorkspace } from '@/modules/organiser/events/eventModel';
import * as life from '@/modules/organiser/events/lifecycleModel';
import * as steps from '@/modules/organiser/flows/event/eventSteps';
import { eventStepPath } from '@/modules/organiser/flows/event/eventSteps';
import { rawWorkspace, TODAY } from '@/modules/organiser/events/__tests__/fixtures';
import { A, DRAFT, FROZEN, answer, comingRun, day, defaultWorld, flush, mount, type World } from '@/modules/organiser/flows/add/__tests__/fixtures';

const WEEKLY_FRIDAY = { mode: 'weekly', weekdays: [5], interval: 1, end: { kind: 'none' } };

let world: World;
let wsOver: Record<string, Record<string, unknown>>;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(FROZEN);
  rpc.mockReset();
  world = defaultWorld();
  wsOver = {};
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
            id, name: s?.name ?? '', slug: null, format: s?.format ?? 'recurring', lifecycle_status: s?.lifecycle_status ?? 'live', version: world.seriesVersion,
            default_local_start_time: '20:00:00', default_start_date: '2026-01-02', default_venue_id: null, default_city_id: null, default_ticket_url: null,
            default_cover_image_url: s?.lifecycle_status === 'draft' ? null : 'https://x/c.jpg', default_duration: null, passes: [],
            default_description: 'Open social', default_level: null, instagram_url: null, default_music_styles: ['Bachata'],
            gallery: [], video_urls: [], recurrence_rule: WEEKLY_FRIDAY, removed_dates: [], ...(wsOver[id] ?? {}),
          },
          program: [],
        },
        occurrences: (world.occs[id] ?? []).map((o) => ({ id: o.id, occurrence_date: o.date, lifecycle_status: o.status, version: o.version, materialised_start_utc: `${o.date}T20:00:00Z` })),
        meta: { has_more: false },
      },
      error: null,
    };
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

// ---- 1. PAR-B B1 + S7: every Go live reason names what to do -------------------------------

// A-WEB1a: the client copy of the go-live rule (goLiveMissing / goLiveReason) is gone; the server's
// series_go_live_check_v1 answers. What stays here: the A1 gate over that answer, pure.
const CHECK = { ready: true, eventMissing: [], recommended: [], profileRuleApplies: false, profileMissing: [] };
const OPEN = { locked: false, reason: null };
type GoCase = [string, typeof CHECK | undefined, boolean, ReturnType<typeof life.goLiveState>];
const GO_CASES: GoCase[] = [
  ['ready, a1 off', CHECK, false, { kind: 'a1', reason: 'Your event is ready. Go live switches on here after the next platform update.' }],
  ['venue missing, a1 off', { ...CHECK, ready: false, eventMissing: [{ code: 'venue', section: 'venue' }] } as typeof CHECK, false, { kind: 'a1', reason: 'Needs the next platform update.' }],
  ['not loaded, a1 off', undefined, false, { kind: 'a1', reason: 'Needs the next platform update.' }],
  ['ready, a1 on', CHECK, true, { kind: 'send' }],
  ['venue missing, a1 on', { ...CHECK, ready: false, eventMissing: [{ code: 'venue', section: 'venue' }] } as typeof CHECK, true,
    { kind: 'fix', left: 1 }],
  ['not loaded, a1 on: the server decides', undefined, true, { kind: 'send' }],
];

describe('1. Go live over the server list (PAR-B B1, A-WEB1a)', () => {
  it('GO_LIVE_READY is the one ready sentence', () => {
    expect((life as Record<string, unknown>).GO_LIVE_READY).toBe('Your event is ready. Go live switches on here after the next platform update.');
  });
  it.each(GO_CASES)('%s', (_n, check, a1, state) => {
    expect(life.goLiveState(check, DRAFT, OPEN, a1)).toEqual(state);
  });
  it('the profile lock wins over everything', () => {
    expect(life.goLiveState(CHECK, DRAFT, { locked: true, reason: 'Finish your profiles first, 2 left' }, true))
      .toEqual({ kind: 'locked', reason: 'Finish your profiles first, 2 left' });
  });
});

// ---- 2. PAR-A S2: the stop line counts only the dates the server deletes ---------------------

const wd = (id: string, date: string, own = false) => ({
  id, occurrence_date: date, lifecycle_status: 'scheduled', version: 1, has_override: own,
  session_overrides_count: 0, added_sessions_count: 0, materialised_start_utc: null,
});
const RUN = [wd('d1', '2026-10-23'), wd('d2', '2026-10-30'), wd('d3', '2026-11-06'), wd('d4', '2026-11-13')];

describe('2. Stop repeating line (PAR-A S2)', () => {
  type StopCase = [string, ReturnType<typeof wd>[], string, string];
  const CASES: StopCase[] = [
    ['no curated date after the cut', RUN, 'd2', '2 dates stay. 2 after them come off. No new dates after them.'],
    ['some curated after the cut', [RUN[0], RUN[1], wd('d3', '2026-11-06', true), RUN[3]], 'd2',
      '2 dates stay. 1 after them comes off. 1 with its own changes stays. No new dates after them.'],
    ['all curated after the cut', [RUN[0], wd('d2', '2026-10-30', true), wd('d3', '2026-11-06', true), wd('d4', '2026-11-13', true)], 'd1',
      '1 date stays. 3 with their own changes stay. No new dates after it.'],
    ['cut at the last date', RUN, 'd4', '4 dates stay. No new dates after them.'],
  ];
  it.each(CASES)('%s', (_n, coming, last, line) => {
    const stop = (steps as Record<string, unknown>).stopLine as (c: unknown[], l: string | null) => { line: string; keep: { id: string }[] };
    const out = stop(coming, last);
    expect(out.line).toBe(line);
    expect(out.keep.map((d) => d.id)).toEqual(coming.slice(0, coming.findIndex((d) => d.id === last) + 1).map((d) => d.id));
  });
});

// ---- 12. PAR-B N9: off rows are focusable and described; Discard is destructive ------------

function renderDone(seriesId: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[{ pathname: ORG_PATHS.done, state: { title: 'Saved', message: 'Saved', seriesId } }]}>
        <Routes><Route path={ORG_PATHS.done} element={<Done />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
const describedBy = (el: HTMLElement) => document.getElementById(el.getAttribute('aria-describedby') ?? '');
