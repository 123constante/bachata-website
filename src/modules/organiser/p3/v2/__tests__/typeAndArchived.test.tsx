// @vitest-environment jsdom
// Admin editor job 2: the Type row and the archived event page (restore), against a mocked RPC boundary.
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parseEventWorkspace, type EventWorkspace } from '../../../events/eventModel';
import { londonTodayKey } from '@/lib/londonDate';

const h = vi.hoisted(() => ({ rpc: vi.fn(), admin: true, ws: null as unknown }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: (...a: unknown[]) => h.rpc(...a) } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/hooks/useIsAdmin', () => ({ useIsAdmin: () => ({ isAdmin: h.admin, isPending: false }) }));
vi.mock('../../data/useP3Data', async (orig) => ({ ...((await orig()) as object), useP3Home: () => ({ data: { organisers: [] }, isPending: false }) }));
vi.mock('../../../shared/runCommands', async (orig) => ({ ...((await orig()) as object), useEventWorkspace: () => ({ data: h.ws, isPending: false, isError: false, error: null, refetch: vi.fn() }) }));
vi.mock('../../../events/programmeSeriesApi', () => ({ fetchOrganiserPages: async () => [] }));
import { AdminOnly } from '../AdminOnly';
import { WorkspaceGate } from '../../screens/EventPage';

const TODAY = londonTodayKey();
const date = (id: string, occurrence_date: string, more: Record<string, unknown> = {}) => ({ id, occurrence_date, lifecycle_status: 'scheduled', version: 1, override_keys: [], ...more });
const COMING = [date('a', '2099-01-05'), date('b', '2099-01-12', { going: 3, tickets_sold: 1 })];
// The real read's shape, through the real parser.
const mk = (series: Record<string, unknown> = {}, dates: unknown[] = COMING): EventWorkspace => parseEventWorkspace({
  series: { series: { id: 's1', version: 7, format: 'recurring', name: 'Mondays', lifecycle_status: 'live', recurrence_rule: { mode: 'weekly', weekdays: [1] }, created_at: '2026-01-01T00:00:00Z', removed_dates: [], timezone: 'Europe/London', ...series }, program: null },
  occurrences: dates, meta: {},
});
const wrap = (el: React.ReactNode) => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter initialEntries={['/e/s1']}>{el}</MemoryRouter></QueryClientProvider>);
const gate = () => wrap(<Routes><Route path="/e/:seriesId" element={<WorkspaceGate>{() => <p data-testid="live-screen" />}</WorkspaceGate>} /></Routes>);
const tap = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const envelopes = (fn: string) => h.rpc.mock.calls.filter((c) => c[0] === fn).map((c) => c[1].p_envelope);
const SAVE = 'series_command_p5';
const COLLAPSE = 'admin_collapse_series_to_one_off_p5';
let answers: Record<string, () => Promise<unknown>>;
const ok = (data: unknown = { ok: true }) => async () => ({ data, error: null });
const offline = async () => { throw new TypeError('Failed to fetch'); };
const refuse = (message: string) => async () => ({ data: null, error: { code: 'P0001', message } });

beforeEach(() => {
  h.admin = true; h.rpc.mockReset();
  answers = {
    [SAVE]: ok({ ok: true, data: { last_run_date: '2025-11-15', evidenced_nights: 12, phantom_nights: 2, future_nights: 3 } }),
    [COLLAPSE]: ok(),
    admin_event_workspace: ok({ meta: { can_restore: true } }),
    organiser_series_history_v1: ok({ items: [], has_more: false }),
  };
  h.rpc.mockImplementation((fn: string) => (answers[fn] ? answers[fn]() : Promise.resolve({ data: null, error: null })));
});
afterEach(cleanup);

const openType = (ws = mk()) => { wrap(<AdminOnly ws={ws} />); fireEvent.click(screen.getByTestId('admin-type')); };
const toOneNight = () => { tap(/^One night/); fireEvent.click(screen.getByRole('radio', { name: /12 January/ })); tap('Next'); };

describe('type change', () => {
  it('repeats to one night: one collapse call with the kept date and nothing after it', async () => {
    openType();
    toOneNight();
    tap('Change it');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(envelopes(COLLAPSE)).toEqual([{ target_id: 's1', expected_version: 7, idempotency_key: expect.any(String), command: { kind: 'series.collapse_to_one_off', payload: { survivor_occurrence_id: 'b' } } }]);
    expect(envelopes(SAVE)).toEqual([]);
  });

  it('no signal: the step and the chosen date stay, and Try again sends the same key', async () => {
    answers[COLLAPSE] = offline;
    openType();
    toOneNight();
    tap('Change it');
    expect((await screen.findByRole('alert')).textContent).toContain('Not saved');
    expect(screen.getByText(/You keep .*12 January/)).toBeTruthy();
    answers[COLLAPSE] = ok();
    tap('Try again');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const sent = envelopes(COLLAPSE);
    expect(sent).toHaveLength(2);
    expect(sent[0].idempotency_key).toBe(sent[1].idempotency_key);
  });

  it('a stale version offers Reload and keeps the choice', async () => {
    answers[COLLAPSE] = refuse('version_conflict: expected 7');
    openType();
    toOneNight();
    tap('Change it');
    fireEvent.click(await screen.findByRole('button', { name: 'Reload' }));
    expect(await screen.findByRole('button', { name: 'Change it' })).toBeTruthy();
    expect(screen.getByText(/You keep .*12 January/)).toBeTruthy();
    expect(envelopes(COLLAPSE)).toHaveLength(1);
  });

  it('a past date the server will not keep is said in plain words', async () => {
    answers[COLLAPSE] = refuse('invalid_payload: kept_date_in_past: the date to keep must be today or later');
    openType();
    toOneNight();
    tap('Change it');
    expect((await screen.findByRole('alert')).textContent).toBe('Only today or a later date can be kept.');
  });

  it('repeating with no coming date cannot become one night, and says why', () => {
    openType(mk({}, [date('p', '2020-01-06')]));
    tap(/^One night/);
    expect((screen.getByRole('button', { name: 'Change it' }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText('Only today or a later date can be kept.')).toBeTruthy();
  });

  it('one night to repeats: type and rule go in one upsert, even with the day it opened on', async () => {
    openType(mk({ format: 'one_off', recurrence_rule: null }, [date('a', '2099-01-05')]));
    tap(/^Repeats/);
    fireEvent.click(screen.getByTestId('repeat-done'));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(envelopes(SAVE).map((e) => e.command)).toEqual([{ kind: 'series.upsert', payload: { name: 'Mondays', format: 'recurring', recurrence_rule: { mode: 'weekly', interval: 1, weekdays: [1], end: { kind: 'none' } } } }]);
  });

  it('festival to repeats asks for the day first', async () => {
    openType(mk({ format: 'festival', recurrence_rule: null }, [date('a', '2099-01-05')]));
    tap(/^Repeats/);
    fireEvent.click(screen.getByTestId('repeat-done'));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(envelopes(SAVE)[0].command.payload.recurrence_rule).toEqual({ mode: 'weekly', interval: 1, weekdays: [1], end: { kind: 'none' } });
  });

  it('the sheet stays while saving, so a failure is seen', async () => {
    let fail: (e: Error) => void = () => undefined;
    answers[COLLAPSE] = () => new Promise((_, no) => { fail = no; });
    openType();
    toOneNight();
    tap('Change it');
    tap('Close');
    expect(screen.getByRole('dialog')).toBeTruthy();
    fail(new TypeError('Failed to fetch'));
    expect((await screen.findByRole('alert')).textContent).toContain('Not saved');
  });

  it('festival with more than one date (a past one counts) is refused and nothing is sent', () => {
    openType(mk({}, [date('p', '2020-01-06'), date('a', '2099-01-05')]));
    tap(/^Festival/);
    expect(screen.getByText('A festival holds one date. Make a new event instead.')).toBeTruthy();
    expect(envelopes(SAVE)).toEqual([]);
  });

  it('one date to festival is one upsert', async () => {
    openType(mk({ format: 'one_off', recurrence_rule: null }, [date('a', '2099-01-05')]));
    tap(/^Festival/);
    tap('Change it');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(envelopes(SAVE).map((e) => e.command.payload)).toEqual([{ name: 'Mondays', format: 'festival', recurrence_rule: null }]);
  });

  it('no row when every date is cancelled, or on an archived event', () => {
    wrap(<AdminOnly ws={mk({}, [date('a', '2099-01-05', { lifecycle_status: 'cancelled' })])} />);
    expect(screen.queryByTestId('admin-type')).toBeNull();
    cleanup();
    wrap(<AdminOnly ws={mk({ lifecycle_status: 'archived' })} />);
    expect(screen.queryByTestId('admin-type')).toBeNull();
  });
});

const archived = (dates: unknown[] = [date('p', '2020-01-06')]) => mk({ lifecycle_status: 'archived' }, dates);

describe('archived event', () => {
  it('a non-admin keeps the old archived card: no restore, no Type row, no read', () => {
    h.admin = false; h.ws = archived();
    gate();
    expect(screen.getByTestId('p3-event-archived')).toBeTruthy();
    expect(screen.queryByTestId('admin-type')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Restore as finished' })).toBeNull();
    expect(h.rpc.mock.calls.filter((c) => c[0] === 'admin_event_workspace')).toEqual([]);
  });

  it('restore is hidden when the server says it cannot; the copy row stays and the old-editor link is gone', async () => {
    answers.admin_event_workspace = ok({ meta: { can_restore: false } });
    h.ws = archived();
    gate();
    expect(await screen.findByText(/it cannot be restored/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Restore as finished' })).toBeNull();
    expect(screen.getByTestId('admin-copy')).toBeTruthy();
    expect(screen.queryByTestId('p3-old-editor')).toBeNull();
  });

  it.each([['Yes, it is on', 'ran'], ['No, it is not', 'not_running']])('a date today is asked about first; "%s" sends %s', async (button, answer) => {
    h.ws = archived([date('t', TODAY)]);
    gate();
    fireEvent.click(await screen.findByRole('button', { name: 'Restore as finished' }));
    tap('Restore it');
    expect(envelopes(SAVE)).toEqual([]);
    tap(button);
    expect(await screen.findByText(/12 nights happened/)).toBeTruthy();
    expect(envelopes(SAVE).map((e) => e.command)).toEqual([{ kind: 'series.restore_ended', payload: { today_session: answer } }]);
  });

  it('the done sheet shows the server counts and stays up after the event is re-read as ended', async () => {
    h.ws = archived();
    const view = gate();
    fireEvent.click(await screen.findByRole('button', { name: 'Restore as finished' }));
    answers[SAVE] = async () => { h.ws = mk({ lifecycle_status: 'ended' }); return { data: { ok: true, data: { last_run_date: '2025-11-15', evidenced_nights: 1, phantom_nights: 2, future_nights: 3 } }, error: null }; };
    tap('Restore it');
    expect(await screen.findByText('Finished. Last night: Saturday 15 November 2025.')).toBeTruthy();
    expect(screen.getByText('1 night happened and is on its page.')).toBeTruthy();
    expect(screen.getByText('3 coming dates were cancelled.')).toBeTruthy();
    expect(view.container.querySelector('[data-testid="live-screen"]')).toBeNull();
    tap('Done');
    expect(await screen.findByTestId('live-screen')).toBeTruthy();
  });

  it('no signal keeps the step; Try again sends the same key', async () => {
    h.ws = archived();
    gate();
    fireEvent.click(await screen.findByRole('button', { name: 'Restore as finished' }));
    const good = answers[SAVE];
    answers[SAVE] = offline;
    tap('Restore it');
    expect((await screen.findByRole('alert')).textContent).toContain('Not saved');
    answers[SAVE] = good;
    tap('Try again');
    await screen.findByText(/12 nights happened/);
    const sent = envelopes(SAVE);
    expect(sent[0].idempotency_key).toBe(sent[1].idempotency_key);
  });

  it('a server refusal says why and that nothing changed', async () => {
    answers[SAVE] = refuse('publish_blocked: say how many sessions this course runs');
    h.ws = archived();
    gate();
    fireEvent.click(await screen.findByRole('button', { name: 'Restore as finished' }));
    tap('Restore it');
    expect(await screen.findByText('This course has no number of classes saved, so it cannot be restored.')).toBeTruthy();
    expect(screen.getByText(/Nothing was changed/)).toBeTruthy();
  });
});
