// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';

vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: vi.fn(), from: () => ({ select: () => Promise.resolve({ data: [], error: null }) }) } }));
vi.mock('../../../shared/publicVenues', () => ({ useVenueOptions: () => ({ data: [], isLoading: false }), venueName: () => null }));
vi.mock('../../../shared/runCommands', () => ({ eventWorkspaceQueryKey: (id: string) => ['ws', id], useSendOnce: () => vi.fn() }));
vi.mock('../../../shared/selfServeApi', () => ({
  dateDetailQueryKey: (id: string) => ['d', id], occurrenceProgrammeQueryKey: (id: string) => ['p', id],
  runOccurrenceCommand: vi.fn(), saveOccurrenceProgramme: vi.fn(), fetchDateDetail: () => new Promise(() => undefined),
  fetchOccurrenceProgramme: () => new Promise(() => undefined),
}));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchEventPage' ? true : t[k as string]) }) };
});
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ data: undefined }) }));
vi.mock('../../../shared/goLiveCheck', async (orig) => ({ ...((await orig()) as object), useGoLiveCheck: () => ({ data: { ready: false, eventMissing: [{ code: 'upcoming_date', section: 'dates' }], recommended: [], profileRuleApplies: false, profileMissing: [] }, isError: false }) }));
import { EditorV2 } from '../EditorV2';
import { addDaysToKey, londonTodayKey } from '@/lib/londonDate';
import { flags } from '@/lib/featureFlags';
import type { EventWorkspace } from '../../../events/eventModel';

const F = flags as { organiserExtraDate: boolean };
const today = londonTodayKey();
const dates = Array.from({ length: 45 }, (_, i) => ({ id: `d${i}`, occurrence_date: addDaysToKey(today, 7 * i + 1), lifecycle_status: 'scheduled', version: 1, has_override: false, override_keys: [], session_overrides_count: 0, added_sessions_count: 0 }));
const ws = {
  series: { id: 's1', name: 'Fridays', format: 'weekly', lifecycle_status: 'live', version: 7, recurrence_rule: { freq: 'weekly' }, default_venue_id: null, default_description: 'Words', default_cover_image_url: null, payment_methods: null, default_ticket_url: null, removed_dates: [] },
  dates, program: null, organiserIds: ['o1'],
} as unknown as EventWorkspace;
// The new page opens All dates from a draft's missing-date box. A draft has no "+ Add a date" in the list.
const draftWs = { ...ws, series: { ...ws.series, lifecycle_status: 'draft' } } as EventWorkspace;
const night = () => new URLSearchParams(window.location.search).get('night');
const tick = () => act(async () => { await new Promise((r) => setTimeout(r, 30)); });
const mount = (w = draftWs) => render(<QueryClientProvider client={new QueryClient()}><BrowserRouter><EditorV2 ws={w} /></BrowserRouter></QueryClientProvider>);
const openList = async () => { fireEvent.click(screen.getByTestId('evs-left-date')); await tick(); };
// No button on the new page opens the list on a live event, where "+ Add a date" shows. Push the same
// history entry the editor pushes itself, so the list's own add flow is still covered.
const openListByHistory = async () => {
  await act(async () => {
    window.history.pushState({ usr: { datesPage: true }, key: 'list', idx: 1 }, '', window.location.href);
    window.dispatchEvent(new PopStateEvent('popstate', { state: window.history.state }));
  });
  await tick();
};
const back = async () => { act(() => { window.history.back(); }); await tick(); };

beforeEach(() => { F.organiserExtraDate = true; sessionStorage.clear(); window.history.replaceState(null, '', '/event/s1'); });
afterEach(() => { F.organiserExtraDate = false; cleanup(); });

describe('All dates list, real router', () => {
  it('picking the second row shows that night, URL carries night=, no entry left', async () => {
    mount(); await openList();
    const len = window.history.length;
    fireEvent.click(screen.getAllByTestId('dates-row')[1]); await tick();
    expect(night()).toBe('d1');
    expect(screen.queryByTestId('dates-row')).toBeNull();
    expect(window.history.length).toBe(len);
  });
  it('phone Back closes the list only; same page and night', async () => {
    mount(); const before = window.location.search; await openList();
    expect(screen.getAllByTestId('dates-row').length).toBeGreaterThan(0);
    await back();
    expect(screen.queryByTestId('dates-row')).toBeNull();
    expect(window.location.pathname).toBe('/event/s1');
    expect(window.location.search).toBe(before);
  });
  it('the Back link does the same', async () => {
    mount(); const before = window.location.search; await openList();
    fireEvent.click(screen.getByTestId('v2-sheet-close')); await tick();
    expect(screen.queryByTestId('dates-row')).toBeNull();
    expect(window.location.pathname).toBe('/event/s1');
    expect(window.location.search).toBe(before);
    await back(); // nothing of ours is left: Back now leaves, never reopens the list
    expect(screen.queryByTestId('dates-row')).toBeNull();
  });
  it('+ Add a date closes the list and the real form stays open, even after a late history event', async () => {
    mount(ws); await openListByHistory();
    fireEvent.click(screen.getByTestId('dates-add-open')); await tick(); await tick();
    expect(screen.queryByTestId('dates-row')).toBeNull();
    expect(screen.getByTestId('adf-form')).toBeTruthy();
  });
  it('Show more keeps the list open', async () => {
    mount(); await openList();
    fireEvent.click(screen.getByTestId('dates-more')); await tick();
    expect(screen.getAllByTestId('dates-row')).toHaveLength(40);
  });
  it('after a pick, Back does not reopen the list', async () => {
    mount(); await openList();
    fireEvent.click(screen.getAllByTestId('dates-row')[1]); await tick();
    await back();
    expect(screen.queryByTestId('dates-row')).toBeNull();
  });
});
