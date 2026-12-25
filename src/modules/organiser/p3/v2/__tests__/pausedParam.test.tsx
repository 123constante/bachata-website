// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { EventWorkspace } from '../../../events/eventModel';
vi.mock('../../../shared/runCommands', () => ({ eventWorkspaceQueryKey: (id: string) => ['org-event-workspace', id], useSendOnce: () => vi.fn() }));
vi.mock('../../../shared/selfServeApi', () => ({
  dateDetailQueryKey: (id: string) => ['d', id], occurrenceProgrammeQueryKey: (id: string) => ['p', id],
  runOccurrenceCommand: vi.fn(), saveOccurrenceProgramme: vi.fn(), fetchDateDetail: () => new Promise(() => undefined),
}));
vi.mock('../../../shared/publicVenues', () => ({ useVenueOptions: () => ({ data: [] }) }));
vi.mock('@/modules/organiser/shared/publicCache', () => ({ invalidatePublicEventCaches: () => undefined }));
vi.mock('@/lib/londonDate', async (orig) => ({ ...((await orig()) as object), londonTodayKey: () => '2026-12-15' }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchEventPage' ? true : k === 'pauseUntil' ? (globalThis as { __pu?: boolean }).__pu !== false : t[k as string]) }) };
});
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ data: undefined }) }));
vi.mock('../../screens/CancelEventSheet', () => ({ useCancelReasons: () => ({ data: undefined, isError: false, refetch: () => undefined }) }));
vi.mock('../../../events/eventsApi', () => ({ useOrganiserHome: () => ({ data: undefined }) }));
import { EditorV2 } from '../EditorV2';

afterEach(cleanup);
const mk = (status: string, cancelAll = false) => ({
  series: { id: 's1', format: 'recurring', name: 'Coco Loco', lifecycle_status: status, version: 2, removed_dates: [] },
  dates: ['2026-12-16', '2026-12-23', '2026-12-30'].map((d, i) => ({ id: `o${i}`, occurrence_date: d, lifecycle_status: cancelAll ? 'cancelled' : 'scheduled', has_override: false, override_keys: [], session_overrides_count: 0, added_sessions_count: 0 })),
  backOn: '2026-12-23',
}) as unknown as EventWorkspace;
function Where() { const l = useLocation(); return <output data-testid="where">{l.search}</output>; }
const at = (w: EventWorkspace, url: string) => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={[url]}><EditorV2 ws={w} /><Where /></MemoryRouter></QueryClientProvider>);

describe('?pause= on a paused weekly series', () => {
  it('keep: lands on the paused card highlighted and clears the param', async () => {
    at(mk('paused'), '/e?pause=keep');
    expect(screen.getByTestId('paused-card')).toBeTruthy();
    expect(screen.getByTestId('paused-target').getAttribute('data-kept')).toBe('true');
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('?tab=every'));
    expect(screen.getByTestId('paused-card')).toBeTruthy();
    expect(screen.getByTestId('paused-target').getAttribute('data-kept')).toBe('true');
  });
  it('pushback: opens the picker and clears the param', async () => {
    at(mk('paused'), '/e?pause=pushback&night=o1');
    expect(screen.getAllByTestId('evs-quick').length).toBeGreaterThan(0);
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('?night=o1&tab=every'));
  });
  it('unknown value is ignored (no picker, no highlight) and dropped', async () => {
    at(mk('paused'), '/e?tab=every&pause=bogus');
    expect(screen.queryByTestId('evs-quick')).toBeNull();
    expect(screen.getByTestId('paused-target').getAttribute('data-kept')).toBe('false');
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('?tab=every'));
  });
  it('paused with every coming night cancelled: no card, ?pause= dropped, Night tab reachable', async () => {
    at(mk('paused', true), '/e?pause=keep');
    expect(screen.queryByTestId('paused-card')).toBeNull();
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe(''));
    expect(screen.getByTestId('evs-l1')).toBeTruthy();
    expect(screen.getByTestId('night-body')).toBeTruthy();
  });
  it('a live series ignores the param: no card, no picker, stays on its tab', async () => {
    at(mk('live'), '/e?pause=pushback');
    expect(screen.queryByTestId('paused-card')).toBeNull();
    expect(screen.queryByTestId('evs-quick')).toBeNull();
    expect(screen.getByTestId('evs-l1').textContent).toBe('Wed 16 Dec');
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe(''));
  });
  it('flag OFF: no paused card, param untouched', () => {
    (globalThis as { __pu?: boolean }).__pu = false;
    try {
      at(mk('paused'), '/e?tab=every&pause=keep');
      expect(screen.queryByTestId('paused-card')).toBeNull();
      expect(screen.getByTestId('where').textContent).toBe('?tab=every&pause=keep');
    } finally { delete (globalThis as { __pu?: boolean }).__pu; }
  });
});
