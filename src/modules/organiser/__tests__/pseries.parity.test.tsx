// @vitest-environment jsdom
/**
 * P-SERIES (PARITY-GAP rows C06, C09b, C14, C16, C28a, C28b, C30b, C38, C40, C69):
 * the event as a whole reaches what an organiser may do on prod. Every write is
 * ONE command of the pinned kind; a control that cannot work is shown off WITH
 * its reason. The clock is frozen on Tuesday 20 October 2026.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { Route } from 'react-router-dom';

const rpc = vi.hoisted(() => vi.fn());
const upload = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc, from: () => ({ select: () => ({ is: () => ({ order: async () => ({ data: [], error: null }) }) }) }) },
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/modules/organiser/events/media', () => ({ uploadEventPicture: upload }));

import Done from '@/modules/organiser/flows/Done';
import { ORG_PATHS } from '@/modules/organiser/shell/paths';
import { homeJobs } from '@/modules/organiser/jobs/homeJobs';
import { publicEventPath } from '@/modules/organiser/shared/editorGuards';
import { eventStepPath } from '@/modules/organiser/flows/event/eventSteps';
import { A, AFTER, BEFORE, DRAFT, FROZEN, answer, commandsOf, defaultWorld, flush, mount, tooSmall, type World } from '@/modules/organiser/flows/add/__tests__/fixtures';

const WEEKLY_FRIDAY = { mode: 'weekly', weekdays: [5], interval: 1, end: { kind: 'none' } };

let world: World;
let wsOver: Record<string, Record<string, unknown>>;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(FROZEN);
  rpc.mockReset();
  upload.mockReset();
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
            gallery: ['https://x/g1.jpg', 'https://x/g2.jpg'], video_urls: [],
            recurrence_rule: WEEKLY_FRIDAY, removed_dates: [], ...(wsOver[id] ?? {}),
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

const where = () => screen.getByTestId('where').textContent;
const lastCommand = () => commandsOf(rpc).slice(-1)[0]?.env.command;

describe('C69: Home never asks for a control that does not exist', () => {
  it('a page with no events gets no "Show your WhatsApp" step', () => {
    const fresh = { id: 'o', name: 'N', avatar_url: null, team: [], series: [] };
    const jobs = homeJobs(fresh as never, [], '2026-10-20');
    expect(jobs.map((j) => j.title)).not.toContain('Show your WhatsApp');
    expect(jobs.map((j) => j.kind as string)).not.toContain('show_whatsapp');
  });
});
