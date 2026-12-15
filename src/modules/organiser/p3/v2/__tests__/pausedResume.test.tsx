// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { EventWorkspace } from '../../../events/eventModel';

vi.mock('../../../shared/publicVenues', () => ({ useVenueOptions: () => ({ data: [], isPending: false }) }));
vi.mock('../../../events/programmeSeriesApi', () => ({ fetchOrganiserPages: async () => [], useSeriesRole: () => ({ role: 'owner', loading: false, myPages: [] }) }));
vi.mock('@/lib/londonDate', async (orig) => ({ ...((await orig()) as object), londonTodayKey: () => '2026-11-22' }));
vi.mock('../../tickets/data', () => ({
  useSeriesTypes: () => ({ data: [], isSuccess: true, isError: false, refetch: () => {} }),
  useSummary: () => ({ data: { ok: true, types: [] }, isSuccess: true, isError: false, refetch: () => {} }),
}));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'pauseUntil' ? true : t[k as string]) }) };
});
import { EveryBody } from '../EveryBody';

const RULE = { mode: 'weekly', interval: 1, weekdays: [4], end: { kind: 'none' } };
const date = (id: string, d: string) => ({ id, occurrence_date: d, lifecycle_status: 'scheduled', version: 1, has_override: false, override_keys: [], session_overrides_count: 0, added_sessions_count: 0, materialised_start_utc: null });
const ws = {
  series: { id: 's1', version: 7, format: 'recurring', name: 'Thursdays', lifecycle_status: 'paused', recurrence_rule: RULE, default_venue_id: null, default_description: null, default_cover_image_url: null, default_ticket_url: null, default_local_start_time: null, default_duration: null, passes: null, default_start_date: '2026-01-01', created_at: null },
  gallery: [], musicStyles: [], organiserIds: ['org1'], endedOn: null, backOn: '2026-12-10', dates: [date('a', '2026-11-26'), date('b', '2026-12-03')],
} as unknown as EventWorkspace;
afterEach(cleanup);

describe('paused card Resume now', () => {
  it('sends ONE set_lifecycle live with noUndo (Undo would re-pause with no back date)', async () => {
    const saveNow = vi.fn(async () => ({ ok: true, error: null }));
    render(<QueryClientProvider client={new QueryClient()}><EveryBody ws={ws} day="Thursday" saveNow={saveNow as never} /></QueryClientProvider>);
    fireEvent.click(screen.getByTestId('paused-resume'));
    await waitFor(() => expect(saveNow).toHaveBeenCalledTimes(1));
    const call = saveNow.mock.calls[0] as unknown as [{ command: { kind: string } }[], unknown[], string, unknown];
    expect(call[0][0].command.kind).toBe('series.set_lifecycle');
    expect(call[3]).toEqual({ noUndo: true });
  });
  it('the card sits first on the tab, above the event card', () => {
    render(<QueryClientProvider client={new QueryClient()}><EveryBody ws={ws} day="Thursday" saveNow={vi.fn() as never} /></QueryClientProvider>);
    const card = screen.getByTestId('paused-card');
    const next = card.nextElementSibling;
    expect(card.previousElementSibling).toBeNull();
    expect(next).toBeTruthy();
  });
});
