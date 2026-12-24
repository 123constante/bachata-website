// @vitest-environment jsdom
/** Make it live again on a weekly run whose coming nights are all cancelled: the organiser picks which events come back. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { dateDetailQueryKey } from '../../../shared/selfServeApi';
import type { EventWorkspace } from '../../../events/eventModel';

type Env = { target_id: string; expected_version?: number; idempotency_key: string; command: { kind: string; payload: { cancelled: boolean; reason?: string } } };
const h = vi.hoisted(() => ({
  reasons: {} as Record<string, string | null | 'pending' | 'fail'>,
  sent: [] as Env[],
  calls: 0,
  // what the next occurrence command does: 'ok', 'fail' (throws), or 'hold' (waits for release)
  plan: [] as ('ok' | 'fail' | 'hold')[],
  release: () => {},
}));
vi.mock('../../../shared/publicVenues', () => ({ useVenueOptions: () => ({ data: [], isPending: false }) }));
vi.mock('../../../events/programmeSeriesApi', async (orig) => ({ ...((await orig()) as object), fetchOrganiserPages: async () => [] }));
vi.mock('../ClassInvites', async (orig) => ({ ...((await orig()) as object), fetchUnclaimedTeachers: async () => [], listClassInvites: async () => [] }));
vi.mock('@/lib/londonDate', async (orig) => ({ ...((await orig()) as object), londonTodayKey: () => '2026-11-26' }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  const flags = new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchEventPage' ? true : t[k as string]) });
  return { ...m, flags };
});
vi.mock('../../tickets/data', () => ({
  useSeriesTypes: () => ({ data: [], isSuccess: true, isError: false, refetch: () => {} }),
  useSummary: () => ({ data: { ok: true, types: [] }, isSuccess: true, isError: false, refetch: () => {} }),
}));
vi.mock('../../../events/eventsApi', async (orig) => ({ ...((await orig()) as object), useOrganiserHome: () => ({ data: { organisers: [] } }) }));
vi.mock('../../../screens/CancelEventSheet', () => ({ useCancelReasons: () => ({ data: [], isError: false, refetch: () => undefined }) }));
vi.mock('@/modules/organiser/shared/publicCache', () => ({ invalidatePublicEventCaches: () => undefined }));
vi.mock('../../../shared/selfServeApi', async (orig) => ({
  ...((await orig()) as object),
  fetchDateDetail: (id: string) => {
    const r = h.reasons[id];
    if (r === 'pending') return new Promise(() => {});
    if (r === 'fail') return Promise.reject(new Error('read failed'));
    return Promise.resolve({ cancellationReason: r ?? null });
  },
  fetchDateDetailBatched: (id: string) => {
    const r = h.reasons[id];
    if (r === 'pending') return new Promise(() => {});
    if (r === 'fail') return Promise.reject(new Error('read failed'));
    return Promise.resolve({ cancellationReason: r ?? null });
  },
  // one all-or-nothing call: a failure anywhere in it leaves every date as it was
  runDateCommands: async (envs: Env[]) => {
    h.calls += 1;
    h.sent.push(...envs);
    const out = [];
    for (const env of envs) {
      const next = h.plan.shift() ?? 'ok';
      if (next === 'fail') throw new Error('Failed to fetch');
      if (next === 'hold') await new Promise<void>((r) => { h.release = r; });
      out.push({ ok: true, new_version: (env.expected_version ?? 0) + 1 });
    }
    return out;
  },
  runOccurrenceCommand: (env: Env) => {
    h.calls += 1;
    h.sent.push(env);
    const next = h.plan.shift() ?? 'ok';
    if (next === 'fail') return Promise.reject(new Error('Failed to fetch'));
    const res = { ok: true, new_version: (env.expected_version ?? 0) + 1 };
    if (next === 'hold') return new Promise((r) => { h.release = () => r(res); });
    return Promise.resolve(res);
  },
}));
import { EveryBody } from '../EveryBody';
import { useSaveNow } from '../saveNow';
import { V2Toast } from '../V2Toast';

const RULE = { mode: 'weekly', interval: 1, weekdays: [4], end: { kind: 'none' } };
const night = (id: string, date: string, life = 'cancelled', version = 1) => ({ id, occurrence_date: date, lifecycle_status: life, version, has_override: false, override_keys: [], session_overrides_count: 0, added_sessions_count: 0, materialised_start_utc: null });
const ws = (dates: unknown[]) => ({
  series: { id: 's1', version: 7, format: 'recurring', name: 'Thursdays', lifecycle_status: 'live', recurrence_rule: RULE, default_venue_id: null, default_description: null, default_cover_image_url: null, default_ticket_url: null, passes: null, default_start_date: '2026-01-01', created_at: null },
  program: [], gallery: [], musicStyles: [], organiserIds: ['a'], endedOn: null, dates,
}) as unknown as EventWorkspace;
/** The real save runner (useSaveNow over useV2Save, idempotency keys kept for a retry) under EveryBody, as EditorV2 mounts it. */
function Page({ w }: { w: EventWorkspace }) {
  const { saveNow, toast, onToastDone, busy } = useSaveNow('s1', 7);
  return <><EveryBody ws={w} day="Thursday" saveNow={saveNow} busy={busy} /><V2Toast toast={toast} onDone={onToastDone} /></>;
}
let qc: QueryClient;
const wrap = (w: EventWorkspace) => <QueryClientProvider client={qc}><MemoryRouter><Page w={w} /></MemoryRouter></QueryClientProvider>;
const FOUR = [night('p', '2026-11-19'), night('a', '2026-11-26'), night('b', '2026-12-03'), night('c', '2026-12-10'), night('d', '2026-12-17')];
const tapLive = async () => { fireEvent.click((await screen.findByTestId('end-live')).querySelector('button')!); };
const sheet = () => screen.getByRole('dialog', { name: 'Which events?' });
const goBtn = () => screen.getByTestId('lva-go') as HTMLButtonElement;
const box = (date: string) => within(sheet()).getByLabelText(new RegExp(date)) as HTMLInputElement;
const cancelsSent = () => h.sent.filter((e) => e.command.payload.cancelled);
const backSent = () => h.sent.filter((e) => !e.command.payload.cancelled).map((e) => e.target_id);
const reasonsRead = async () => { await waitFor(() => expect(goBtn().textContent).toMatch(/^Bring back/)); };

beforeEach(() => {
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  h.reasons = { p: 'Venue closed', a: 'Teacher away', b: 'Venue closed', c: 'Venue closed', d: 'Venue closed' };
  h.sent = []; h.plan = []; h.calls = 0;
});
afterEach(() => { cleanup(); });

describe('3. the pick list', () => {
  it('an unticked date stays cancelled: no command is sent for it', async () => {
    render(wrap(ws(FOUR)));
    await tapLive();
    await reasonsRead();
    fireEvent.click(box('Thursday 3 December'));
    fireEvent.click(goBtn());
    await waitFor(() => expect(backSent()).toEqual(['a', 'c', 'd']));
    expect(h.sent.some((e) => e.target_id === 'b')).toBe(false);
  });
  it('two or more: "Which events?", coming dates only (today counts, past never), all ticked, own reasons', async () => {
    render(wrap(ws(FOUR)));
    await tapLive();
    expect(h.sent).toHaveLength(0);
    await reasonsRead();
    const s = within(sheet());
    expect(s.getByText('Ticked events come back. Unticked events stay cancelled.')).toBeTruthy();
    expect(s.getAllByRole('checkbox').map((c) => (c as HTMLInputElement).checked)).toEqual([true, true, true, true]);
    expect(s.queryByText(/19 November/)).toBeNull();
    expect(box('Thursday 26 November').closest('label')!.textContent).toContain('Reason: Teacher away');
    expect(box('Thursday 3 December').closest('label')!.textContent).toContain('Reason: Venue closed');
    expect(s.getByText('4 of 4 ticked')).toBeTruthy();
    expect(goBtn().textContent).toBe('Bring back 4 events');
  });
  it('Untick all: 0 ticked disables the button with a reason; Tick all ticks every one', async () => {
    render(wrap(ws(FOUR)));
    await tapLive();
    await reasonsRead();
    fireEvent.click(within(sheet()).getByText('Untick all'));
    expect(goBtn().disabled).toBe(true);
    expect(goBtn().textContent).toBe('Bring back events');
    expect(within(sheet()).getByText('Tick at least one event.')).toBeTruthy();
    fireEvent.click(within(sheet()).getByText('Tick all'));
    expect(goBtn().textContent).toBe('Bring back 4 events');
    fireEvent.click(box('Thursday 26 November'));
    expect(goBtn().textContent).toBe('Bring back 3 events');
    fireEvent.click(within(sheet()).getByText('Tick all'));
    fireEvent.click(box('Thursday 26 November'));
    fireEvent.click(box('Thursday 3 December'));
    fireEvent.click(box('Thursday 10 December'));
    expect(goBtn().textContent).toBe('Bring back 1 event');
  });
  it('a pending read disables the button: "Reading reasons…"', async () => {
    h.reasons.c = 'pending';
    render(wrap(ws(FOUR)));
    await tapLive();
    await waitFor(() => expect(within(sheet()).getAllByText('Reason: Venue closed').length).toBe(2));
    expect(goBtn().disabled).toBe(true);
    expect(goBtn().textContent).toBe('Reading reasons\u2026');
    expect(box('Thursday 10 December').closest('label')!.textContent).toContain('Reading reason\u2026');
  });
  it('a failed read says so, saving stays allowed, and there is no Undo', async () => {
    h.reasons.b = 'fail';
    render(wrap(ws(FOUR)));
    await tapLive();
    await reasonsRead();
    expect(box('Thursday 3 December').closest('label')!.textContent).toContain('Reason could not be read');
    expect(goBtn().disabled).toBe(false);
    fireEvent.click(goBtn());
    await screen.findByText('Event is live again');
    expect(screen.queryByText('Undo')).toBeNull();
  });
  it('no reason: "No reason given", and no Undo (the server refuses a cancel without a label)', async () => {
    h.reasons.d = null;
    h.reasons.c = 'No reason'; // what cancelling one weekly date saves
    render(wrap(ws(FOUR)));
    await tapLive();
    await reasonsRead();
    expect(box('Thursday 17 December').closest('label')!.textContent).toContain('No reason given');
    expect(box('Thursday 10 December').closest('label')!.textContent).toContain('No reason given');
    fireEvent.click(goBtn());
    await screen.findByText('Event is live again');
    expect(screen.queryByText('Undo')).toBeNull();
  });
  it('Close and the scrim save nothing', async () => {
    render(wrap(ws(FOUR)));
    await tapLive();
    await reasonsRead();
    fireEvent.click(within(sheet()).getByText('Close'));
    expect(screen.queryByRole('dialog')).toBeNull();
    await tapLive();
    await reasonsRead();
    fireEvent.click(document.querySelector('.p3-scrim')!);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(h.sent).toHaveLength(0);
  });
  it('53 coming dates: 53 rows', async () => {
    const many = Array.from({ length: 53 }, (_, i) => night(`n${i}`, new Date(Date.UTC(2026, 10, 26 + 7 * i)).toISOString().slice(0, 10)));
    render(wrap(ws(many)));
    await tapLive();
    await waitFor(() => expect(within(sheet()).getAllByRole('checkbox')).toHaveLength(53));
    expect(within(sheet()).getByText('53 of 53 ticked')).toBeTruthy();
  });
});

describe('4. while saving', () => {
  it('"Saving…", ticks, Tick all and Close locked, the scrim closes nothing, a double tap sends once', async () => {
    h.plan = ['hold'];
    render(wrap(ws(FOUR)));
    await tapLive();
    await reasonsRead();
    fireEvent.click(goBtn());
    fireEvent.click(goBtn());
    await waitFor(() => expect(goBtn().textContent).toBe('Saving\u2026'));
    expect(goBtn().disabled).toBe(true);
    expect(within(sheet()).getAllByRole('checkbox').every((c) => (c as HTMLInputElement).disabled)).toBe(true);
    expect((within(sheet()).getByText('Untick all') as HTMLButtonElement).disabled).toBe(true);
    expect((within(sheet()).getByText('Close') as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(document.querySelector('.p3-scrim')!);
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(h.calls).toBe(1);
    await act(async () => { h.release(); });
    await screen.findByText('Event is live again');
    expect(backSent()).toEqual(['a', 'b', 'c', 'd']);
  });
  it('one coming cancelled date: no list, back at once, a double tap sends once', async () => {
    h.plan = ['hold'];
    render(wrap(ws([night('p', '2026-11-19'), night('a', '2026-12-03')])));
    await tapLive();
    await tapLive();
    expect(screen.queryByRole('dialog')).toBeNull();
    await act(async () => { h.release(); });
    await screen.findByText('Event is live again');
    expect(backSent()).toEqual(['a']);
  });
  it('one date that fails shows the error under the card, as before', async () => {
    h.plan = ['fail'];
    render(wrap(ws([night('a', '2026-12-03')])));
    await tapLive();
    expect((await screen.findByTestId('live-again-error')).textContent).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('5-6. Undo', () => {
  it('re-cancels only the returned dates, each with its own reason', async () => {
    render(wrap(ws(FOUR)));
    await tapLive();
    await reasonsRead();
    fireEvent.click(box('Thursday 10 December'));
    fireEvent.click(goBtn());
    fireEvent.click(await screen.findByText('Undo'));
    await screen.findByText('Undone');
    expect(cancelsSent().map((e) => [e.target_id, e.command.payload.reason]).sort()).toEqual([['a', 'Teacher away'], ['b', 'Venue closed'], ['d', 'Venue closed']]);
  });
  it('one date with a reason: Undo puts its reason back', async () => {
    render(wrap(ws([night('a', '2026-12-03')])));
    await waitFor(() => expect(screen.getByTestId('end-cancelled').textContent).toContain('Teacher away'));
    await tapLive();
    fireEvent.click(await screen.findByText('Undo'));
    await screen.findByText('Undone');
    expect(cancelsSent().map((e) => [e.target_id, e.command.payload.reason])).toEqual([['a', 'Teacher away']]);
  });
  it('one date with no reason: no Undo', async () => {
    h.reasons.a = null;
    render(wrap(ws([night('a', '2026-12-03')])));
    await tapLive();
    await screen.findByText('Event is live again');
    expect(screen.queryByText('Undo')).toBeNull();
  });
  it('an Undo that fails says "Could not undo. Check your dates."', async () => {
    render(wrap(ws(FOUR)));
    await tapLive();
    await reasonsRead();
    fireEvent.click(goBtn());
    const undo = await screen.findByText('Undo');
    h.plan = ['fail'];
    fireEvent.click(undo);
    await screen.findByText('Could not undo. Check your dates.');
  });
});

describe('7. a save that stops', () => {
  it('nothing landed: the sheet keeps its ticks and shows the error', async () => {
    h.plan = ['fail'];
    render(wrap(ws(FOUR)));
    await tapLive();
    await reasonsRead();
    fireEvent.click(box('Thursday 3 December'));
    fireEvent.click(goBtn());
    expect((await within(sheet()).findByRole('alert')).textContent).toBeTruthy();
    expect(box('Thursday 3 December').checked).toBe(false);
    expect(goBtn().textContent).toBe('Bring back 3 events');
  });
  it('one date refused: none came back, every date stays listed, and the retry is one call with the same keys', async () => {
    h.plan = ['ok', 'ok', 'fail'];
    const view = render(wrap(ws(FOUR)));
    await tapLive();
    await reasonsRead();
    fireEvent.click(goBtn());
    const alert = await within(sheet()).findByRole('alert');
    expect(alert.textContent).not.toContain('Brought back');
    expect(h.calls).toBe(1);
    const first = h.sent.splice(0);
    // the page refetches: nothing came back; c was changed elsewhere since and is at version 3
    view.rerender(wrap(ws([night('p', '2026-11-19'), night('a', '2026-11-26'), night('b', '2026-12-03'), night('c', '2026-12-10', 'cancelled', 3), night('d', '2026-12-17')])));
    expect(within(sheet()).getAllByRole('checkbox')).toHaveLength(4);
    expect(screen.getByRole('dialog')).toBeTruthy();
    fireEvent.click(goBtn());
    await screen.findByText('Event is live again');
    expect(h.calls).toBe(2);
    expect(h.sent.map((e) => [e.target_id, e.expected_version])).toEqual([['a', 1], ['b', 1], ['c', 3], ['d', 1]]);
    // the call may have landed with its answer lost: every date keeps its idempotency key (a replay, never a second write)
    expect(h.sent.map((e) => e.idempotency_key)).toEqual(first.map((e) => e.idempotency_key));
    expect(screen.queryByText('Undo')).toBeNull();
  });
});

describe('8. review 3556 r1', () => {
  const allLive = FOUR.map((n) => (n.id === 'p' ? n : night(n.id, n.occurrence_date, 'scheduled', 2)));
  afterEach(() => { onlineManager.setOnline(true); });

  it('dates that all came back elsewhere close the sheet for good: a later cancel does not reopen it', async () => {
    const view = render(wrap(ws(FOUR)));
    await tapLive();
    await reasonsRead();
    view.rerender(wrap(ws(allLive)));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    view.rerender(wrap(ws(FOUR)));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
  it('a lost reply on the first date: no Undo on the retry (that date may already be back)', async () => {
    h.plan = ['fail'];
    const view = render(wrap(ws(FOUR)));
    await tapLive();
    await reasonsRead();
    fireEvent.click(goBtn());
    await within(sheet()).findByRole('alert');
    view.rerender(wrap(ws([night('p', '2026-11-19'), night('a', '2026-11-26', 'scheduled', 2), night('b', '2026-12-03'), night('c', '2026-12-10'), night('d', '2026-12-17')])));
    await waitFor(() => expect(within(sheet()).getAllByRole('checkbox')).toHaveLength(3));
    fireEvent.click(goBtn());
    await screen.findByText('Event is live again');
    expect(screen.queryByText('Undo')).toBeNull();
  });
  it('offline: an unread reason does not leave the button stuck on "Reading reasons…"', async () => {
    onlineManager.setOnline(false);
    render(wrap(ws(FOUR)));
    await tapLive();
    await waitFor(() => expect(goBtn().textContent).toBe('Bring back 4 events'));
    expect(within(sheet()).getAllByText('Reason could not be read')).toHaveLength(4);
  });
  it('a stored reason being read again counts as reading, not as known', async () => {
    for (const n of FOUR) qc.setQueryData(dateDetailQueryKey(n.id, undefined), { cancellationReason: 'Old reason' });
    h.reasons = { p: 'pending', a: 'pending', b: 'pending', c: 'pending', d: 'pending' };
    render(wrap(ws(FOUR)));
    await tapLive();
    expect(goBtn().textContent).toBe('Reading reasons…');
  });
});
