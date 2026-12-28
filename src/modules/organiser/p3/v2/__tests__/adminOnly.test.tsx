// @vitest-environment jsdom
// Admin editor job 3: the admin-only group (History, Copy this event), where the raffle box mounts, and the save bar's Undo rule.
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EventWorkspace } from '../../../events/eventModel';

const h = vi.hoisted(() => ({ rpc: vi.fn(), navigate: vi.fn(), admin: true }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: (...a: unknown[]) => h.rpc(...a) } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/hooks/useIsAdmin', () => ({ useIsAdmin: () => ({ isAdmin: h.admin }) }));
vi.mock('react-router-dom', async (orig) => ({ ...((await orig()) as object), useNavigate: () => h.navigate }));
vi.mock('../EveryBody', () => ({ EveryBody: () => null, EventLinks: () => null }));
vi.mock('../NightBody', () => ({ NightBody: () => null, badClassesOf: () => [], draftRows: () => [] }));
vi.mock('../AdminBar', () => ({ AdminBar: () => null }));
vi.mock('../../events/raffle/RaffleBox', () => ({ RaffleBox: () => <p data-testid="box" /> }));
import { AdminOnly } from '../AdminOnly';
import { EditorV2 } from '../EditorV2';
import { undoPlan } from '../saveNow';
import { lifecycleCommand, upsertCommand } from '../../../shared/seriesCommands';

const PASSES = [{ id: 'p', name: 'Door', price: 12, tiers: ['team shape'] }];
const mk = (series: Record<string, unknown> = {}, over: Record<string, unknown> = {}) => ({
  series: { id: 's1', version: 7, format: 'recurring', name: 'Mondays', lifecycle_status: 'live', recurrence_rule: { mode: 'weekly', weekdays: [1] }, created_at: '2026-01-01T00:00:00Z', removed_dates: [], passes: PASSES, payment_methods: 'door,cash', ...series },
  gallery: ['g.jpg'], videoUrls: ['v'], organiserIds: [], dates: [{ id: 'a', occurrence_date: '2099-01-05', lifecycle_status: 'scheduled', version: 1, override_keys: [] }], ...over,
}) as unknown as EventWorkspace;
const wrap = (el: React.ReactNode, url = '/e') => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter initialEntries={[url]}>{el}</MemoryRouter></QueryClientProvider>);
const tap = (id: string) => fireEvent.click(screen.getByTestId(id));
const calls = (fn: string) => h.rpc.mock.calls.filter((c) => c[0] === fn).map((c) => c[1].p_envelope);
const COPY = 'admin_duplicate_event_p5';
const SAVE = 'series_command_p5';
let answers: Record<string, () => Promise<unknown>>;

beforeEach(() => {
  h.admin = true; h.navigate.mockReset(); h.rpc.mockReset();
  answers = {
    [COPY]: async () => ({ data: { ok: true, data: { new_series_id: 'new1' } }, error: null }),
    [SAVE]: async () => ({ data: { ok: true }, error: null }),
    organiser_series_history_v1: async () => ({ data: { items: [], has_more: false }, error: null }),
  };
  h.rpc.mockImplementation((fn: string) => (answers[fn] ? answers[fn]() : Promise.resolve({ data: null, error: null })));
});
afterEach(cleanup);

describe('copy this event', () => {
  const start = (ws = mk()) => { wrap(<AdminOnly ws={ws} />); tap('admin-copy'); };
  it('two taps make one copy; everything the server copy leaves out is sent to the copy', async () => {
    start();
    fireEvent.click(screen.getByTestId('admin-copy-go'));
    fireEvent.click(screen.getByTestId('admin-copy-go'));
    await screen.findByTestId('admin-copy-done');
    expect(calls(COPY)).toEqual([{ target_id: 's1', idempotency_key: expect.any(String), command: { kind: 'series.duplicate', payload: { copy_dates: false } } }]);
    expect(calls(SAVE)).toEqual([{ target_id: 'new1', expected_version: 1, idempotency_key: expect.any(String), command: { kind: 'series.upsert', payload: { name: 'Copy of Mondays', default_passes: PASSES, payment_methods: 'door,cash', default_gallery: ['g.jpg'], default_video_urls: ['v'] } } }]);
    expect(screen.queryByTestId('admin-copy-go')).toBeNull();
    tap('admin-copy-open');
    expect(h.navigate).toHaveBeenCalledWith(expect.stringMatching(/\/events\/new1$/));
  });
  it('a one-off takes its date; nothing left over means no second command', async () => {
    start(mk({ format: 'one_off', recurrence_rule: null, passes: [], payment_methods: null }, { gallery: [], videoUrls: [] }));
    expect(screen.queryByTestId('admin-copy-norule')).toBeNull();
    tap('admin-copy-go');
    await screen.findByTestId('admin-copy-done');
    expect(calls(COPY)[0].command.payload).toEqual({ copy_dates: true });
    expect(calls(SAVE)).toEqual([]);
  });
  it('a repeating event with no pattern says what its copy will be', () => {
    start(mk({ recurrence_rule: null }));
    expect(screen.getByTestId('admin-copy-norule').textContent).toMatch(/starts as a one-off with no date/);
  });
  it.each([[COPY, false], [SAVE, true]])('%s fails: says so, and Try again uses the same keys', async (fn, made) => {
    const good = answers[fn];
    answers[fn] = async () => { throw new TypeError('Failed to fetch'); };
    start();
    tap('admin-copy-go');
    expect((await screen.findByTestId('admin-copy-failed')).textContent?.includes('The copy is made')).toBe(made);
    answers[fn] = good;
    tap('admin-copy-go');
    await screen.findByTestId('admin-copy-done');
    for (const f of [COPY, SAVE]) expect(new Set(calls(f).map((e) => e.idempotency_key)).size).toBe(1);
  });
  it('a festival has no copy', () => {
    wrap(<AdminOnly ws={mk({ format: 'festival' })} />);
    expect(screen.queryByTestId('admin-copy')).toBeNull();
  });
});

describe('history', () => {
  it('empty: No history yet. The row opens the history page', async () => {
    wrap(<AdminOnly ws={mk()} />);
    await waitFor(() => expect(screen.getByTestId('admin-history-last').textContent).toBe('No history yet.'));
    tap('admin-history');
    expect(h.navigate).toHaveBeenCalledWith(expect.stringMatching(/\/events\/s1\/history$/));
  });
  it('shows the newest change', async () => {
    answers.organiser_series_history_v1 = async () => ({ data: { items: [{ at: '2026-12-01T10:00:00Z', label: 'Older', who: 'you' }, { at: '2026-12-02T10:00:00Z', label: 'Price changed', who: 'you' }] }, error: null });
    wrap(<AdminOnly ws={mk()} />);
    await waitFor(() => expect(screen.getByTestId('admin-history-last').textContent).toMatch(/^Last edited .*2 Dec.*: Price changed/));
  });
  it('a failed read is not "no history"', async () => {
    answers.organiser_series_history_v1 = async () => ({ data: null, error: { message: 'boom' } });
    wrap(<AdminOnly ws={mk()} />);
    await waitFor(() => expect(screen.getByTestId('admin-history-last').textContent).toMatch(/could not read/));
  });
});

describe('where they show in the editor', () => {
  it.each([['every', true, true], ['every', false, true], ['night', true, false], ['night', false, false]])('%s view, admin %s: box %s', (view, admin, box) => {
    h.admin = admin;
    wrap(<EditorV2 ws={mk()} />, view === 'every' ? '/e?tab=every' : '/e?night=a');
    expect(!!screen.queryByTestId('box')).toBe(box);
    expect(!!screen.queryByTestId('admin-only')).toBe(admin);
  });
});

describe('save bar: Undo only where there is an exact way back', () => {
  const step = (command: unknown) => ({ part: 'x', target: 'series', id: 's1', version: 1, command, order: 1 }) as never;
  it('a status move has none; a name change with its old value has one', () => {
    expect(undoPlan([step(lifecycleCommand('archived'))], [])).toBeNull();
    expect(undoPlan([step(upsertCommand({ name: 'New' }))], [{ name: 'Old' }])).toHaveLength(1);
  });
});
