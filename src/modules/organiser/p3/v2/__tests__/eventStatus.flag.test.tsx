// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { EventWorkspace } from '../../../events/eventModel';

const h = vi.hoisted(() => ({
  on: true,
  navigate: vi.fn(),
  tickets: vi.fn(),
  home: { data: undefined as unknown },
  reasons: { data: undefined as unknown, isError: false, refetch: vi.fn() },
}));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchEventPage' ? h.on : t[k as string]) }) };
});
vi.mock('react-router-dom', async (orig) => ({ ...((await orig()) as object), useNavigate: () => h.navigate, useInRouterContext: () => false }));
vi.mock('../../../events/eventsApi', () => ({ useOrganiserHome: () => h.home }));
vi.mock('../../../shared/publicVenues', () => ({ useVenueOptions: () => ({ data: [], isPending: false }) }));
vi.mock('../../../events/programmeSeriesApi', () => ({ fetchOrganiserPages: async () => [] }));
vi.mock('@/lib/londonDate', async (orig) => ({ ...((await orig()) as object), londonTodayKey: () => '2026-11-22' }));
vi.mock('../../screens/CancelEventSheet', () => ({ useCancelReasons: () => h.reasons }));
vi.mock('../../tickets/data', async (orig) => ({
  ...((await orig()) as object),
  useSeriesTypes: () => ({ data: [], isSuccess: true, isError: false, refetch: () => {} }),
  useSummary: () => ({ data: { ok: true, types: [] }, isSuccess: true, isError: false, refetch: () => {} }),
}));
const gateWs = vi.hoisted(() => ({ data: null as unknown, bump: () => {} }));
vi.mock('../../../shared/runCommands', async (orig) => {
  const m = (await orig()) as object;
  const React = await import('react');
  return { ...m, useEventWorkspace: () => { const [, set] = React.useState(0); gateWs.bump = () => set((n) => n + 1); return { data: gateWs.data, isPending: false, isError: false, error: null, refetch: () => {} }; } };
});
vi.mock('../../data/repeat', () => ({ previewRepeat: async () => ({}) }));
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ data: undefined }) }));
// EditorV2 (one-off page) saves through useSaveNow: hand it the test's spy.
const editorSave = vi.hoisted(() => ({ fn: null as unknown as (...a: unknown[]) => unknown }));
vi.mock('../saveNow', async (orig) => ({ ...((await orig()) as object), useSaveNow: () => ({ saveNow: (...a: unknown[]) => editorSave.fn(...a), toast: null, onToastDone: () => undefined, busy: false, fail: null, clearFail: () => undefined }) }));
import { WorkspaceGate } from '../../screens/EventPage';
import { P3_PATHS } from '../../shell/paths';
import { EveryBody } from '../EveryBody';
import { OneOffRows } from '../OneOffBody';
import { EditorV2 } from '../EditorV2';
import { V2 } from '../copy';

const RULE = { mode: 'weekly', interval: 1, weekdays: [4], end: { kind: 'none' } };
const date = (id: string, d: string, life = 'scheduled') => ({ id, occurrence_date: d, lifecycle_status: life, version: 1, has_override: false, override_keys: [], session_overrides_count: 0, added_sessions_count: 0, materialised_start_utc: null });
const FUTURE = [date('a', '2026-11-26'), date('b', '2026-12-03'), date('c', '2026-12-10')];
const mk = (format: string, life: string, dates: unknown[] = FUTURE, over: Record<string, unknown> = {}) => ({
  series: { id: 's1', version: 7, format, name: 'Thursdays', lifecycle_status: life, recurrence_rule: format === 'recurring' ? RULE : null, default_venue_id: null, default_description: null, default_cover_image_url: null, default_ticket_url: null, default_local_start_time: null, default_duration: null, passes: null, default_start_date: '2026-01-01', created_at: '2026-01-01T00:00:00Z' },
  gallery: [], musicStyles: [], organiserIds: ['org1'], endedOn: null, dates, ...over,
}) as unknown as EventWorkspace;
const homeOf = (role: string | null, id = 's1') => ({ data: { today: '2026-11-22', organisers: role ? [{ id: 'o', role, series: [{ id }] }] : [{ id: 'o', role: 'owner', series: [{ id: 'other' }] }] } });

type Res = { ok: boolean; error: string | null };
let saveNow: ReturnType<typeof vi.fn>;
const client = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const mountEvery = (w: EventWorkspace) => render(<QueryClientProvider client={client()}><EveryBody ws={w} day="Thursday" saveNow={saveNow as never} onOpenTickets={h.tickets} /></QueryClientProvider>);
const mountOne = (w: EventWorkspace) => { editorSave.fn = (...a) => saveNow(...a); return render(<QueryClientProvider client={client()}><MemoryRouter><EditorV2 ws={w} /></MemoryRouter></QueryClientProvider>); };
const cmd = (n = 0) => (saveNow.mock.calls[n][0] as { command: { kind: string; payload: Record<string, unknown> } }[])[0].command;
const link = () => screen.getByTestId('evs-link');
const tap = (id: string) => fireEvent.click(screen.getByTestId(id));
const text = (t: string) => fireEvent.click(screen.getByText(t));

beforeEach(() => {
  h.on = true; h.navigate.mockReset(); h.home = homeOf('owner');
  h.reasons = { data: [{ key: 'x', label: 'Venue not available' }, { key: 'no_reason', label: 'No reason' }], isError: false, refetch: vi.fn() };
  saveNow = vi.fn(async (): Promise<Res> => ({ ok: true, error: null }));
});
afterEach(cleanup);

describe('the quiet link', () => {
  it('flag off: the End card stays, no link', () => {
    h.on = false;
    mountEvery(mk('recurring', 'live'));
    expect(screen.getByTestId('every-end')).toBeTruthy();
    expect(screen.queryByTestId('evs-link')).toBeNull();
  });
  it.each([['owner', true], ['manager', true], ['contributor', false], [null, false]])('role %s sees link: %s', (role, seen) => {
    h.home = homeOf(role as string | null);
    mountEvery(mk('recurring', 'live'));
    expect(!!screen.queryByTestId('evs-link')).toBe(seen);
    expect(screen.queryByTestId('every-end')).toBeNull();
  });
  it('loading shows nothing', () => {
    h.home = { data: undefined };
    mountEvery(mk('recurring', 'live'));
    expect(screen.queryByTestId('evs-link')).toBeNull();
  });
  it.each(['paused', 'ended', 'draft', 'cancelled', 'archived', 'rejected'])('status %s keeps the End card', (life) => {
    mountEvery(mk('recurring', life));
    expect(screen.queryByTestId('evs-link')).toBeNull();
  });
  it('every coming night cancelled keeps the End card', () => {
    mountEvery(mk('recurring', 'live', [date('a', '2026-11-26', 'cancelled'), date('b', '2026-12-03', 'cancelled')]));
    expect(screen.queryByTestId('evs-link')).toBeNull();
  });
  it('words: weekly vs the rest', () => {
    mountEvery(mk('recurring', 'live'));
    expect(link().textContent).toBe('Not running Thursdays any more? End it here.');
    cleanup();
    mountOne(mk('one_off', 'live'));
    expect(link().textContent).toBe('Pause or end it');
  });
  it('one-off: live has the link and no End card; paused has the End card and no link', async () => {
    mountOne(mk('one_off', 'live'));
    expect(screen.getByTestId('evs-link')).toBeTruthy();
    expect(screen.queryByTestId('oneoff-end')).toBeNull();
    cleanup();
    mountOne(mk('one_off', 'paused'));
    expect(screen.queryByTestId('evs-link')).toBeNull();
    expect(screen.getByTestId('oneoff-end')).toBeTruthy();
    cleanup();
    render(<QueryClientProvider client={client()}><OneOffRows ws={mk('one_off', 'paused')} date={FUTURE[0] as never} saveNow={saveNow as never} /></QueryClientProvider>);
    expect(screen.getByTestId('oneoff-end')).toBeTruthy();
  });
});

describe('commands', () => {
  it('pause: set_lifecycle paused, no undo, back to events', async () => {
    mountEvery(mk('recurring', 'live'));
    tap('evs-link'); tap('evs-pause-instead'); tap('evs-confirm');
    await waitFor(() => expect(h.navigate).toHaveBeenCalled());
    expect(cmd()).toEqual({ kind: 'series.set_lifecycle', payload: { to: 'paused' } });
    expect(saveNow.mock.calls[0][3]).toEqual({ noUndo: true });
    expect(h.navigate).toHaveBeenCalledWith(P3_PATHS.events, undefined);
  });
  it('end now (no tonight): series.end_run, goes to events as finished', async () => {
    mountEvery(mk('recurring', 'live'));
    tap('evs-link'); tap('evs-confirm');
    await waitFor(() => expect(h.navigate).toHaveBeenCalled());
    expect(cmd().kind).toBe('series.end_run');
    expect(h.navigate.mock.calls[0][1]).toEqual({ state: { p3Finished: 's1' } });
  });
  it('end now stays disabled until tonight is answered, then sends today_session', async () => {
    mountEvery(mk('recurring', 'live', [date('t', '2026-11-22'), ...FUTURE]));
    tap('evs-link');
    expect((screen.getByTestId('evs-confirm') as HTMLButtonElement).disabled).toBe(true);
    text('Yes, it ran');
    expect((screen.getByTestId('evs-confirm') as HTMLButtonElement).disabled).toBe(false);
    tap('evs-confirm');
    await waitFor(() => expect(h.navigate).toHaveBeenCalled());
    expect(cmd().payload).toMatchObject({ today_session: 'ran' });
  });
  it('a later last night only sets the end date: returns to My events', async () => {
    mountEvery(mk('recurring', 'live'));
    tap('evs-link');
    text('Thu 3 Dec');
    await waitFor(() => expect((screen.getByTestId('evs-confirm') as HTMLButtonElement).disabled).toBe(false));
    tap('evs-confirm');
    await waitFor(() => expect(h.navigate).toHaveBeenCalled());
    expect(cmd().kind).not.toBe('series.end_run');
    expect(h.navigate.mock.calls[0][1]).toBeUndefined();
  });
  it('rule Thursday, shown day Saturday (added Saturdays): only Thursdays offered, a tap saves with no weekday error', async () => {
    const ws = mk('recurring', 'live', [date('a', '2026-11-26'), date('s1', '2026-11-28'), date('b', '2026-12-03'), date('s2', '2026-12-05')]);
    render(<QueryClientProvider client={client()}><EveryBody ws={ws} day="Saturday" saveNow={saveNow as never} onOpenTickets={h.tickets} /></QueryClientProvider>);
    tap('evs-link');
    const labels = Array.from(screen.getByTestId('evs-last').querySelectorAll('button')).map((b) => b.textContent);
    expect(labels).toEqual(['No more', 'Thu 26 Nov', 'Thu 3 Dec']);
    text('Thu 3 Dec');
    await waitFor(() => expect((screen.getByTestId('evs-confirm') as HTMLButtonElement).disabled).toBe(false));
    tap('evs-confirm');
    await waitFor(() => expect(h.navigate).toHaveBeenCalled());
    expect(screen.queryByText(V2.lastDateWeekday('Thursday'))).toBeNull();
    expect(saveNow).toHaveBeenCalledTimes(1);
    expect(cmd().kind).not.toBe('series.end_run');
  });
  it('cancel all: one save, occurrence.cancel with the No reason label, no undo', async () => {
    mountEvery(mk('recurring', 'live'));
    tap('evs-link'); tap('evs-cancelall-instead'); tap('evs-confirm');
    await waitFor(() => expect(h.navigate).toHaveBeenCalled());
    expect(saveNow).toHaveBeenCalledTimes(1);
    const steps = saveNow.mock.calls[0][0] as { command: { kind: string; payload: Record<string, unknown> } }[];
    expect(steps).toHaveLength(3);
    expect(steps[0].command.kind).toBe('occurrence.cancel');
    expect(JSON.stringify(steps[0].command.payload)).toContain('No reason');
    expect(saveNow.mock.calls[0][3]).toEqual({ noUndo: true });
  });
  it('cancel all: reasons missing the label = failed, confirm off', () => {
    h.reasons = { data: [{ key: 'x', label: 'Venue not available' }], isError: false, refetch: vi.fn() };
    mountEvery(mk('recurring', 'live'));
    tap('evs-link'); tap('evs-cancelall-instead');
    expect(screen.getByTestId('evs-sold-failed')).toBeTruthy();
    expect((screen.getByTestId('evs-confirm') as HTMLButtonElement).disabled).toBe(true);
    tap('evs-sold-retry');
    expect(h.reasons.refetch).toHaveBeenCalled();
  });
  it('remove: series.remove (never archived), toast, no sales', async () => {
    mountEvery(mk('recurring', 'live'));
    tap('evs-link'); tap('evs-remove-instead'); tap('evs-confirm');
    await waitFor(() => expect(h.navigate).toHaveBeenCalled());
    expect(cmd().kind).toBe('series.remove');
    expect(h.navigate.mock.calls[0][1]).toEqual({ state: { p3Toast: 'Removed from your events.', p3RemovedDay: 'Thursday' } });
  });
  it('remove with past dates that stay: finished state', async () => {
    mountEvery(mk('recurring', 'live', [date('p', '2026-11-05'), ...FUTURE]));
    tap('evs-link'); tap('evs-remove-instead'); tap('evs-confirm');
    await waitFor(() => expect(h.navigate).toHaveBeenCalled());
    expect(h.navigate.mock.calls[0][1]).toEqual({ state: { p3Finished: 's1' } });
  });
  it('one-off: pause and end', async () => {
    mountOne(mk('one_off', 'live'));
    tap('evs-link'); tap('evs-pause-instead'); tap('evs-confirm');
    await waitFor(() => expect(h.navigate).toHaveBeenCalled());
    expect(cmd().payload).toEqual({ to: 'paused' });
    cleanup(); h.navigate.mockReset();
    mountOne(mk('one_off', 'live'));
    tap('evs-link'); tap('evs-confirm');
    await waitFor(() => expect(h.navigate).toHaveBeenCalled());
    expect(cmd(1).kind).toBe('series.end_run');
    expect(saveNow.mock.calls[1][3]).toEqual({ noUndo: true });
  });
});

describe('weekly with nothing coming to cancel', () => {
  it('Cancel every <day> instead shows the words, opens no cancel-all sheet, sends nothing', () => {
    mountEvery(mk('recurring', 'live', [date('p', '2026-11-05'), date('q', '2026-11-12')]));
    tap('evs-link'); tap('evs-cancelall-instead');
    expect(screen.getByTestId('evs-error').textContent).toBe('No coming Thursdays to cancel.');
    expect(screen.queryByTestId('evs-sold-retry')).toBeNull();
    expect(screen.getByTestId('evs-cancelall-instead')).toBeTruthy();
    expect(saveNow).not.toHaveBeenCalled();
  });
  it('with a coming night left it still opens the cancel-all sheet', () => {
    mountEvery(mk('recurring', 'live', [date('p', '2026-11-05'), date('a', '2026-11-26', 'cancelled'), date('b', '2026-12-03')]));
    tap('evs-link'); tap('evs-cancelall-instead');
    expect(screen.queryByTestId('evs-cancelall-instead')).toBeNull();
    expect(screen.queryByText('No coming Thursdays to cancel.')).toBeNull();
  });
});

describe('one-off link test is strict', () => {
  it('pending_review and null show no link', () => {
    for (const life of ['pending_review', null]) {
      mountOne(mk('one_off', life as string));
      expect(screen.queryByTestId('evs-link'), String(life)).toBeNull();
      cleanup();
    }
  });
});

describe('no archived pop-up flash after remove', () => {
  it('through the real WorkspaceGate, even when the refetch lands archived', async () => {
    const live = mk('recurring', 'live');
    gateWs.data = live;
    const seen: string[] = [];
    const obs = new MutationObserver(() => { for (const id of ['p3-event-archived', 'p3-finished-popup']) if (document.querySelector(`[data-testid="${id}"]`)) seen.push(id); if (document.body.textContent?.includes('This event has finished')) seen.push('finished-words'); });
    obs.observe(document.body, { subtree: true, childList: true, characterData: true });
    let leave = () => {};
    const Host = () => { const [gone, setGone] = useState(false); leave = () => setGone(true); return gone ? <p data-testid="events-page" /> : <WorkspaceGate>{(ws) => <EveryBody ws={ws} day="Thursday" saveNow={saveNow as never} onOpenTickets={h.tickets} />}</WorkspaceGate>; };
    h.navigate.mockImplementation(() => { leave(); });
    saveNow.mockImplementation(async (): Promise<Res> => { setTimeout(() => { gateWs.data = { ...live, series: { ...live.series, lifecycle_status: 'archived' } }; gateWs.bump(); }, 0); return { ok: true, error: null }; });
    render(<MemoryRouter initialEntries={['/events/s1']}><Routes><Route path="/events/:seriesId" element={<QueryClientProvider client={client()}><Host /></QueryClientProvider>} /></Routes></MemoryRouter>);
    tap('evs-link'); tap('evs-remove-instead'); tap('evs-confirm');
    await waitFor(() => expect(screen.getByTestId('events-page')).toBeTruthy());
    obs.disconnect();
    expect(seen).toEqual([]);
  });
});

describe('refusals', () => {
  it('series_has_sales swaps to Remove blocked', async () => {
    saveNow.mockResolvedValue({ ok: false, error: 'series_has_sales tickets 2026-11-26' });
    mountEvery(mk('recurring', 'live'));
    tap('evs-link'); tap('evs-remove-instead'); tap('evs-confirm');
    await waitFor(() => expect(screen.getByTestId('evs-blocked-sold')).toBeTruthy());
    expect(h.navigate).not.toHaveBeenCalled();
    tap('evs-buyers');
    expect(h.tickets).toHaveBeenCalled();
  });
  it('admin-only refusal swaps to Remove blocked, words not raw text', async () => {
    saveNow.mockResolvedValue({ ok: false, error: 'permission_denied: ending it needs an admin' });
    mountEvery(mk('recurring', 'live'));
    tap('evs-link'); tap('evs-remove-instead'); tap('evs-confirm');
    await waitFor(() => expect(screen.getByTestId('evs-blocked-other')).toBeTruthy());
    expect(screen.getByTestId('evs-blocked-other').textContent).not.toMatch(/permission_denied/);
  });
  it('another error stays on the open sheet and a retry sends again', async () => {
    saveNow.mockResolvedValueOnce({ ok: false, error: 'Not saved. Try again.' });
    mountEvery(mk('recurring', 'live'));
    tap('evs-link'); tap('evs-pause-instead'); tap('evs-confirm');
    await waitFor(() => expect(screen.getByTestId('evs-error').textContent).toBe('Not saved. Try again.'));
    expect(h.navigate).not.toHaveBeenCalled();
    tap('evs-confirm');
    await waitFor(() => expect(h.navigate).toHaveBeenCalled());
    expect(saveNow).toHaveBeenCalledTimes(2);
  });
});
