// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';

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
const night = () => null;
const tick = () => act(async () => { await new Promise((r) => setTimeout(r, 40)); });
// Same timing as HydratedRouter: an async pass-through dataStrategy, so navigate() writes history a few microtasks late.
const dataStrategy = async ({ matches }: { matches: Array<{ route: { id: string }; resolve: () => Promise<unknown> }> }) => {
  const out: Record<string, unknown> = {};
  await Promise.all(matches.map(async (m) => { out[m.route.id] = await m.resolve(); }));
  return out;
};
const mount = (appLike = false, w = draftWs) => {
  const router = createBrowserRouter([{ path: '/event/:id', element: <EditorV2 ws={w} /> }], { dataStrategy: dataStrategy as never });
  // As in the app: navigate() gives back nothing to wait on, and its history write lands later than the call.
  if (appLike) { const orig = router.navigate.bind(router); (router as { navigate: unknown }).navigate = ((...a: unknown[]) => { if (!(a[1] as { replace?: boolean } | undefined)?.replace) return orig(...(a as Parameters<typeof orig>)); setTimeout(() => void (orig as (...x: unknown[]) => unknown)(...a), 200); return undefined; }) as never; }
  return render(<QueryClientProvider client={new QueryClient()}><RouterProvider router={router} /></QueryClientProvider>);
};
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

describe('All dates list, data router with async timing', () => {
  it('+ Add a date, then phone Back: closes the form only; the list does not reopen', async () => {
    mount(false, ws); await openListByHistory();
    fireEvent.click(screen.getByTestId('dates-add-open')); await tick(); await tick();
    expect(screen.getByTestId('adf-form')).toBeTruthy();
    await back();
    expect(screen.queryByTestId('adf-form')).toBeNull();
    expect(screen.queryByTestId('dates-row')).toBeNull();
    expect(window.location.pathname).toBe('/event/s1');
  });
  it('+ Add a date: the list entry is replaced before the form pushes its own', async () => {
    mount(true, ws); await openListByHistory();
    const log: string[] = [];
    const push = vi.spyOn(window.history, 'pushState').mockImplementation(function (this: History, ...a) { log.push(`push ${JSON.stringify(a[0]?.addDateForm ? 'form' : 'other')}`); return Reflect.apply(Object.getPrototypeOf(window.history).pushState, this, a); });
    const rep = vi.spyOn(window.history, 'replaceState').mockImplementation(function (this: History, ...a) { log.push('replace'); return Reflect.apply(Object.getPrototypeOf(window.history).replaceState, this, a); });
    fireEvent.click(screen.getByTestId('dates-add-open')); await tick(); await act(async () => { await new Promise((r) => setTimeout(r, 400)); });
    push.mockRestore(); rep.mockRestore();
    expect(screen.getByTestId('adf-form')).toBeTruthy();
    expect(log.indexOf('replace')).toBeGreaterThanOrEqual(0);
    expect(log.indexOf('replace')).toBeLessThan(log.indexOf('push "form"'));
    await back();
    expect(screen.queryByTestId('adf-form')).toBeNull();
    expect(screen.queryByTestId('dates-row')).toBeNull();
  });
  it('Add a date, X, then phone Back: the list does not reopen', async () => {
    mount(false, ws); await openListByHistory();
    fireEvent.click(screen.getByTestId('dates-add-open')); await tick(); await tick();
    fireEvent.click(screen.getByTestId('adf-close')); await tick(); await tick();
    expect(screen.queryByTestId('adf-form')).toBeNull();
    await back();
    expect(screen.queryByTestId('dates-row')).toBeNull();
    expect(screen.queryByTestId('adf-form')).toBeNull();
  });
  it('a double tap on All dates pushes one entry', async () => {
    mount(); const push = vi.spyOn(window.history, 'pushState');
    const btn = screen.getByTestId('evs-left-date');
    fireEvent.click(btn); fireEvent.click(btn); await tick();
    expect(push).toHaveBeenCalledTimes(1);
    push.mockRestore();
  });
  it('a double tap on Back closes the list and does not leave the editor', async () => {
    mount(); await openList();
    const btn = screen.getByTestId('v2-sheet-close');
    fireEvent.click(btn); fireEvent.click(btn); await tick(); await tick();
    expect(screen.queryByTestId('dates-row')).toBeNull();
    expect(window.location.pathname).toBe('/event/s1');
    expect(screen.getByTestId('evs-l1')).toBeTruthy();
  });
});
