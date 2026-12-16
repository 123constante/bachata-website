// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { EventWorkspace } from '../../../events/eventModel';

const h = vi.hoisted(() => ({ rpc: vi.fn(), on: true, navigate: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: h.rpc, auth: {}, from: vi.fn() } }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'pauseUntil' ? h.on : t[k as string]) }) };
});
vi.mock('react-router-dom', async (orig) => ({ ...((await orig()) as object), useNavigate: () => h.navigate }));
vi.mock('../../../events/eventsApi', () => ({ useOrganiserHome: () => ({ data: { organisers: [{ role: 'owner', series: [{ id: 's1' }] }] } }) }));
vi.mock('@/lib/londonDate', async (orig) => ({ ...((await orig()) as object), londonTodayKey: () => '2026-12-15' }));
vi.mock('../../screens/CancelEventSheet', () => ({ useCancelReasons: () => ({ data: [{ key: 'n', label: 'No reason' }], isError: false, refetch: () => {} }) }));
import { PausedCard } from '../PausedCard';
import { EventStatus } from '../useEventStatus';
import { useSaveNow } from '../saveNow';

/*
 * W8a: a pause or a back-on date change whose answer is lost keeps ONE idempotency key (and the version it first
 * went against) until it lands, through the REAL send path (useSaveNow -> useV2Save -> series_command_p5 envelope).
 * Only supabase.rpc is stood in for.
 */
type Env = { target_id: string; expected_version: number | null; idempotency_key: string; command: { kind: string; payload: Record<string, unknown> } };
const NIGHTS = ['2026-12-16', '2026-12-23', '2026-12-30', '2027-01-06', '2027-01-13', '2027-01-20'];
const mkWs = (status: string, version = 4) => ({
  series: { id: 's1', name: 'Coco Loco', version, format: 'recurring', recurrence_rule: null, lifecycle_status: status, removed_dates: [] },
  dates: NIGHTS.map((d, i) => ({ id: `o${i}`, occurrence_date: d, lifecycle_status: 'scheduled' })),
  backOn: '2027-01-20',
}) as unknown as EventWorkspace;

const NET = () => { throw new TypeError('Failed to fetch'); };
const REFUSE = (message: string) => () => ({ data: null, error: { message, code: 'P0001' } });
const OK = () => ({ data: { ok: true, new_version: 5 }, error: null });
/** Answers series_command_p5 from `answers` in turn (the last one repeats); returns the envelopes sent. */
function server(answers: Array<() => unknown>) {
  const sent: Env[] = [];
  h.rpc.mockImplementation(async (name: string, args: Record<string, unknown>) => {
    if (name !== 'series_command_p5') return { data: null, error: null };
    sent.push(args.p_envelope as Env);
    return answers[Math.min(sent.length - 1, answers.length - 1)]();
  });
  return sent;
}

function CardHost({ ws, onNotPaused }: { ws: EventWorkspace; onNotPaused?: () => void }) {
  const { saveNow } = useSaveNow(ws.series.id, ws.series.version);
  return <PausedCard ws={ws} saveNow={saveNow} onResume={() => {}} onNotPaused={onNotPaused} />;
}
function StatusHost({ ws, show = true }: { ws: EventWorkspace; show?: boolean }) {
  const { saveNow, busy } = useSaveNow(ws.series.id, ws.series.version);
  return show ? <EventStatus ws={ws} weekly={false} saveNow={saveNow} busy={busy} /> : null;
}
const wrap = (qc: QueryClient, el: JSX.Element) => <QueryClientProvider client={qc}>{el}</QueryClientProvider>;
const qcNew = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

async function tap(id: string) { await act(async () => { fireEvent.click(screen.getByTestId(id)); }); }
async function tapText(t: string) { await act(async () => { fireEvent.click(screen.getByText(t)); }); }
const settle = () => act(async () => { await new Promise((r) => { setTimeout(r, 5); }); });

function openChange(qc = qcNew(), ws = mkWs('paused')) {
  const r = render(wrap(qc, <CardHost ws={ws} />));
  fireEvent.click(screen.getByTestId('paused-change'));
  return { ...r, qc };
}
function openPause(qc = qcNew(), ws = mkWs('live')) {
  const r = render(wrap(qc, <StatusHost ws={ws} />));
  fireEvent.click(screen.getByTestId('evs-link'));
  fireEvent.click(screen.getByTestId('evs-pause-instead'));
  return { ...r, qc };
}

afterEach(() => { cleanup(); h.on = true; h.navigate.mockClear(); h.rpc.mockReset(); });

describe('Change the date (PausedCard): one key per command until it lands', () => {
  it('a retry after a lost answer sends the SAME envelope (key and version)', async () => {
    const sent = server([NET, OK]);
    openChange();
    await tapText('2 weeks');
    await tap('evs-confirm');
    await settle();
    await waitFor(() => screen.getByTestId('evs-error'));
    await tap('evs-confirm');
    await settle();
    expect(sent).toHaveLength(2);
    expect(sent[0].command).toEqual({ kind: 'series.set_back_on', payload: { back_on: '2026-12-30' } });
    expect(sent[0].expected_version).toBe(4);
    expect(sent[1]).toEqual(sent[0]);
  });
});

describe('Pause until (EventStatus): one key per command until it lands', () => {
  it('a retry after a lost answer sends the SAME envelope (key and version)', async () => {
    const sent = server([NET, OK]);
    openPause();
    await tapText('2 weeks');
    await tap('evs-confirm');
    await settle();
    await waitFor(() => screen.getByTestId('evs-error'));
    await tap('evs-confirm');
    await settle();
    expect(sent).toHaveLength(2);
    expect(sent[0].command.kind).toBe('series.set_lifecycle');
    expect(sent[1]).toEqual(sent[0]);
  });
});

describe('W8a failure list', () => {
  it('Change: the retry keeps key AND first version though the refetch moved the version (the lost write landed)', async () => {
    const sent = server([NET, OK]);
    const qc = qcNew();
    const r = render(wrap(qc, <CardHost ws={mkWs('paused')} />));
    fireEvent.click(screen.getByTestId('paused-change'));
    await tapText('2 weeks');
    await tap('evs-confirm');
    await settle();
    r.rerender(wrap(qc, <CardHost ws={mkWs('paused', 5)} />));
    await tap('evs-confirm');
    await settle();
    expect(sent[1]).toEqual(sent[0]);
  });
  it('Change: a new key after a success', async () => {
    const sent = server([OK]);
    openChange();
    await tapText('2 weeks');
    await tap('evs-confirm');
    await settle();
    fireEvent.click(screen.getByTestId('paused-change'));
    await tapText('2 weeks');
    await tap('evs-confirm');
    await settle();
    expect(sent).toHaveLength(2);
    expect(sent[1].idempotency_key).not.toBe(sent[0].idempotency_key);
  });
  it('Change: a new key when the chosen date differs', async () => {
    const sent = server([NET, OK]);
    openChange();
    await tapText('2 weeks');
    await tap('evs-confirm');
    await settle();
    await tap('evs-back');
    await tapText('1 week');
    await tap('evs-confirm');
    await settle();
    expect(sent).toHaveLength(2);
    expect(sent[1].command.payload.back_on).not.toBe(sent[0].command.payload.back_on);
    expect(sent[1].idempotency_key).not.toBe(sent[0].idempotency_key);
  });
  it('Change: double tap while busy sends once', async () => {
    let release: (v: unknown) => void = () => {};
    const sent: Env[] = [];
    h.rpc.mockImplementation(async (name: string, args: Record<string, unknown>) => {
      if (name !== 'series_command_p5') return { data: null, error: null };
      sent.push(args.p_envelope as Env);
      return new Promise((res) => { release = res; });
    });
    openChange();
    await tapText('2 weeks');
    const b = screen.getByTestId('evs-confirm');
    await act(async () => { fireEvent.click(b); fireEvent.click(b); });
    await act(async () => { release(OK()); });
    await settle();
    expect(sent).toHaveLength(1);
  });
  it('Change: card unmounted and remounted between attempts keeps the key', async () => {
    const sent = server([NET, OK]);
    const qc = qcNew();
    function Toggle({ show }: { show: boolean }) {
      const { saveNow } = useSaveNow('s1', 4);
      return show ? <PausedCard ws={mkWs('paused')} saveNow={saveNow} onResume={() => {}} /> : null;
    }
    const r = render(wrap(qc, <Toggle show />));
    fireEvent.click(screen.getByTestId('paused-change'));
    await tapText('2 weeks');
    await tap('evs-confirm');
    await settle();
    r.rerender(wrap(qc, <Toggle show={false} />));
    r.rerender(wrap(qc, <Toggle show />));
    fireEvent.click(screen.getByTestId('paused-change'));
    await tapText('2 weeks');
    await tap('evs-confirm');
    await settle();
    expect(sent).toHaveLength(2);
    expect(sent[1]).toEqual(sent[0]);
  });
  it('Change: after a notPaused answer the page refreshes; a later change is a new key', async () => {
    const sent = server([REFUSE('series_not_paused'), OK]);
    const onNotPaused = vi.fn();
    const qc = qcNew();
    const r = render(wrap(qc, <CardHost ws={mkWs('paused')} onNotPaused={onNotPaused} />));
    fireEvent.click(screen.getByTestId('paused-change'));
    await tapText('2 weeks');
    await tap('evs-confirm');
    await settle();
    expect(onNotPaused).toHaveBeenCalledTimes(1);
    r.rerender(wrap(qc, <CardHost ws={mkWs('paused', 5)} onNotPaused={onNotPaused} />));
    fireEvent.click(screen.getByTestId('paused-change'));
    await tapText('2 weeks');
    await tap('evs-confirm');
    await settle();
    expect(sent).toHaveLength(2);
    expect(sent[1].idempotency_key).not.toBe(sent[0].idempotency_key);
    expect(sent[1].expected_version).toBe(5);
  });
  it('Pause: after a blocked refusal (the server ran nothing) the same date goes again with a NEW key at the current version', async () => {
    const sent = server([REFUSE('pause_blocked_by_bookings [{"date":"2026-12-23","occurrence_id":"o1"}]'), OK]);
    const qc = qcNew();
    const r = render(wrap(qc, <StatusHost ws={mkWs('live')} />));
    fireEvent.click(screen.getByTestId('evs-link'));
    fireEvent.click(screen.getByTestId('evs-pause-instead'));
    await tapText('2 weeks');
    await tap('evs-confirm');
    await settle();
    await waitFor(() => screen.getByTestId('evs-blocked-nights'));
    r.rerender(wrap(qc, <StatusHost ws={mkWs('live', 6)} />)); // the person moved those bookings elsewhere
    await tap('evs-pick-another');
    await tapText('2 weeks');
    await tap('evs-confirm');
    await settle();
    expect(sent).toHaveLength(2);
    expect(sent[1].command).toEqual(sent[0].command);
    expect(sent[1].idempotency_key).not.toBe(sent[0].idempotency_key);
    expect(sent[1].expected_version).toBe(6);
  });
  it('Pause: a retryable refusal (answer unknown) keeps the key', async () => {
    const sent = server([REFUSE('retryable: lock timeout'), OK]);
    openPause();
    await tapText('2 weeks');
    await tap('evs-confirm');
    await settle();
    await tap('evs-confirm');
    await settle();
    expect(sent).toHaveLength(2);
    expect(sent[1]).toEqual(sent[0]);
  });
  it('Pause: a new key when the chosen date differs, and after a success', async () => {
    const sent = server([NET, OK]);
    openPause();
    await tapText('2 weeks');
    await tap('evs-confirm');
    await settle();
    await tap('evs-back');
    await tapText('1 week');
    await tap('evs-confirm');
    await settle();
    expect(sent).toHaveLength(2);
    expect(sent[1].idempotency_key).not.toBe(sent[0].idempotency_key);
    expect(h.navigate).toHaveBeenCalled();
  });
  it('flag off: the one-tap pause keeps today’s plain command', async () => {
    h.on = false;
    const sent = server([OK]);
    openPause();
    await tap('evs-confirm');
    await settle();
    expect(sent).toHaveLength(1);
    expect(sent[0].command).toEqual({ kind: 'series.set_lifecycle', payload: { to: 'paused' } });
  });
});

describe('pauseRanNothing: the one rule for "the server ran nothing"', async () => {
  const { pauseRanNothing } = await import('../../data/pauseError');
  it.each([
    [{ text: 'Failed to fetch', network: true }, false],
    [{ text: 'retryable: lock timeout', network: false }, false],
    [{ text: 'something odd', network: false }, false],
    [{ text: '', network: false }, false],
    [{ text: 'pause_blocked_by_bookings [{"date":"2026-12-23","occurrence_id":"o1"}]', network: false }, true],
    [{ text: 'series_not_paused', network: false }, true],
    [{ text: 'invalid_payload: back_on_too_far', network: false }, true],
    [{ text: 'version_conflict: expected 4, found 5', network: false }, true],
  ])('%j -> %s', (raw, want) => { expect(pauseRanNothing(raw)).toBe(want); });
  it('null is not a refusal', () => { expect(pauseRanNothing(null)).toBe(false); });
});
