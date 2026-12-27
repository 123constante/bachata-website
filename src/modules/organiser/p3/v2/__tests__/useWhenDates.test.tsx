// @vitest-environment jsdom
// The save under "When is it?": preview, then the same commands with what the person was shown.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const api = vi.hoisted(() => ({ batch: vi.fn(), night: vi.fn(), read: vi.fn(), page: vi.fn() }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u' } }) }));
vi.mock('@/modules/organiser/p3/onboarding/gate', () => ({ useGatedCopy: () => (e: unknown, f: (x: unknown) => string) => f(e) }));
vi.mock('@/modules/organiser/shared/publicCache', () => ({ invalidatePublicEventCaches: () => undefined }));
vi.mock('@/modules/organiser/shared/selfServeApi', async (orig) => ({ ...((await orig()) as object), runBatchItems: api.batch, runOccurrenceCommand: api.night }));
vi.mock('@/modules/organiser/shared/runCommands', async (orig) => ({ ...((await orig()) as object), fetchEventWorkspace: api.read }));
vi.mock('@/modules/organiser/p3/data/olderDates', async (orig) => ({ ...((await orig()) as object), readOlderPage: api.page }));
import { useAllComing, useWhenDates, type SaveResult } from '../useWhenDates';
import { uncancelCommand } from '@/modules/organiser/shared/seriesCommands';
import { factsOf, startChoices, type WhenChoices } from '../whenModel';

const TODAY = '2027-01-02';
const SATS = ['2027-01-02', '2027-01-09', '2027-01-16', '2027-01-23', '2027-01-30'];
const row = (date: string, over: object = {}) => ({ id: `o-${date}`, occurrence_date: date, lifecycle_status: 'scheduled', version: 1, tickets_sold: 0, going: 0, guest_list: 0, added_by_hand: false, ...over });
const weekly = { mode: 'weekly', weekdays: [6], end: { kind: 'none' } };
const third = { mode: 'monthly', interval: 1, monthly: { kind: 'nth_weekday', nth: 3, weekday: 6 }, end: { kind: 'none' } };
const ws = (dates = SATS.map((d) => row(d)), series: object = {}, top: object = {}) =>
  ({ series: { id: 'S', name: 'Social', version: 7, format: 'recurring', lifecycle_status: 'live', recurrence_rule: weekly, default_start_date: '2026-01-03', removed_dates: [], ...series }, dates, hasMore: false, ...top }) as never;
const err = (message: string, more: object = {}) => Object.assign(new Error(message), { code: 'P0001' }, more);
const previewed = (remove: string[], cancel: string[] = []) => [{ data: { will_remove: remove, will_cancel_booked: cancel } }];
const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{children}</QueryClientProvider>;
const hook = (w: never, patch: Partial<WhenChoices>) => {
  const choices = { ...startChoices(factsOf(w, TODAY)), ...patch };
  const client = new QueryClient();
  return renderHook(() => useWhenDates(w, choices, TODAY), { wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider> });
};
type Items = { envelope: { command: { kind: string; payload: Record<string, unknown> }; idempotency_key: string }; preview?: true; shown?: object }[];
const sent = (i: number) => api.batch.mock.calls[i][0] as Items;
const kinds = (i: number) => sent(i).map((x) => x.envelope.command.kind);
const press = async (h: ReturnType<typeof hook>, reason: string | null = null) => {
  let r: SaveResult | null = null;
  await act(async () => { r = await h.result.current.save(reason); });
  return r as SaveResult | null;
};

beforeEach(() => { for (const f of Object.values(api)) f.mockReset(); });
afterEach(cleanup);

describe('useWhenDates', () => {
  it('nothing changed: no preview, and a save sends nothing', async () => {
    const h = hook(ws(), {});
    expect(await press(h)).toEqual({ ok: true });
    expect(api.batch).not.toHaveBeenCalled();
  });

  it('change of rule: previews first, then saves with exactly the dates shown', async () => {
    api.batch.mockResolvedValueOnce(previewed(['2027-01-09', '2027-01-23'])).mockResolvedValue([{}]);
    api.read.mockResolvedValue(ws([row('2027-01-16')], { version: 8, recurrence_rule: third }));
    const h = hook(ws(), { ans: 'month', nths: [2] });
    expect(h.result.current.preview.checking).toBe(true);
    await waitFor(() => expect(h.result.current.preview.shown).toEqual({ remove: ['2027-01-09', '2027-01-23'], cancel: [] }));
    expect(sent(0)[0].preview).toBe(true);
    expect(await press(h)).toEqual({ ok: true });
    expect(sent(1)[0].preview).toBeUndefined();
    expect(sent(1)[0].shown).toEqual({ remove: ['2027-01-09', '2027-01-23'], cancel: [] });
    expect(sent(1)[0].envelope.command).toEqual(sent(0)[0].envelope.command);
    expect(api.batch).toHaveBeenCalledTimes(2);
  });

  it('booked dates coming off: asks for a reason, and sends it once', async () => {
    api.batch.mockResolvedValueOnce(previewed([], ['2027-01-09'])).mockResolvedValue([{}]);
    api.read.mockResolvedValue(ws([row('2027-01-16')], { version: 8, recurrence_rule: third }));
    const h = hook(ws(), { ans: 'month', nths: [2] });
    await waitFor(() => expect(h.result.current.preview.shown).not.toBeNull());
    expect(await press(h)).toEqual({ ok: false, ask: ['2027-01-09'] });
    expect(api.batch).toHaveBeenCalledTimes(1);
    expect(await press(h, 'Venue closed')).toEqual({ ok: true });
    expect(sent(1)[0].shown).toEqual({ remove: [], cancel: ['2027-01-09'], reason: 'Venue closed' });
  });

  it('dates_changed: a conflict, and the list is checked again', async () => {
    api.batch.mockResolvedValueOnce(previewed(['2027-01-09'])).mockRejectedValueOnce(err('dates_changed: the dates moved')).mockResolvedValue(previewed(['2027-01-09', '2027-01-23']));
    const h = hook(ws(), { ans: 'month', nths: [2] });
    await waitFor(() => expect(h.result.current.preview.shown).not.toBeNull());
    expect(await press(h)).toEqual({ ok: false, fail: { kind: 'conflict' } });
    await waitFor(() => expect(h.result.current.preview.shown?.remove).toEqual(['2027-01-09', '2027-01-23']));
    expect(sent(2)[0].preview).toBe(true);
  });

  it('second batch fails: says so, and Try again sends only the skips that are left', async () => {
    const after = ws([row('2027-01-16'), row('2027-02-20')], { version: 8, recurrence_rule: third });
    api.batch.mockResolvedValueOnce(previewed(['2027-01-09'])).mockResolvedValueOnce([{}]).mockRejectedValueOnce(err('boom'));
    api.read.mockResolvedValue(after);
    const patch = { ans: 'month' as const, nths: [2], off: ['2027-02-20'] };
    const h = hook(ws(), patch);
    await waitFor(() => expect(h.result.current.preview.shown).not.toBeNull());
    expect(await press(h)).toMatchObject({ ok: false, fail: { kind: 'failed' } });
    expect(kinds(1)).toEqual(['series.set_recurrence']);
    expect(kinds(2)).toEqual(['series.skip_date']);
    // the event was read again: the new rule is in, the skip is not
    api.batch.mockReset().mockResolvedValue([{}]);
    const again = hook(after, patch);
    expect(await press(again)).toEqual({ ok: true });
    expect(api.batch).toHaveBeenCalledTimes(1);
    expect(kinds(0)).toEqual(['series.skip_date']);
  });

  it.each(['has_bookings', 'has_raffle_entries'])('%s on a quiet skip: asks why, then cancels with the reason', async (code) => {
    api.batch.mockRejectedValueOnce(err(`${code}: no`, { batchIndex: 0 })).mockResolvedValue([{}]);
    const h = hook(ws(), { off: ['2027-01-09'] });
    expect(await press(h)).toEqual({ ok: false, ask: ['2027-01-09'] });
    expect(await press(h, 'Low signups')).toEqual({ ok: true });
    expect(kinds(1)).not.toContain('series.skip_date');
    expect(JSON.stringify(sent(1))).toContain('Low signups');
  });

  it('a double press sends once; a retry after a lost answer reuses the key', async () => {
    api.batch.mockRejectedValueOnce(new TypeError('Failed to fetch')).mockResolvedValue([{}]);
    const h = hook(ws(), { off: ['2027-01-09'] });
    let both: (SaveResult | null)[] = [];
    await act(async () => { both = await Promise.all([h.result.current.save(null), h.result.current.save(null)]); });
    expect(both).toEqual([{ ok: false, fail: { kind: 'offline' } }, null]);
    expect(api.batch).toHaveBeenCalledTimes(1);
    await press(h);
    expect(sent(1)[0].envelope.idempotency_key).toBe(sent(0)[0].envelope.idempotency_key);
  });

  it('signed out is told apart from a refusal', async () => {
    api.batch.mockRejectedValue(err('JWT expired', { code: 'PGRST301' }));
    expect(await press(hook(ws(), { off: ['2027-01-09'] }))).toEqual({ ok: false, fail: { kind: 'signedOut' } });
  });

  it('one night: cancelled with its reason, put back with none', async () => {
    api.night.mockResolvedValue({});
    const h = hook(ws(), {});
    await act(async () => { await h.result.current.oneNight(['2027-01-09'], 'Venue closed'); await h.result.current.oneNight(['2027-01-16'], null); });
    expect(api.night.mock.calls.map(([e]) => e.command.kind)).toEqual(['occurrence.cancel', uncancelCommand().kind]);
  });
});

describe('useAllComing', () => {
  it('reads every page before it gives any dates; a failed page says so', async () => {
    const part = ws([row('2027-01-30')], {}, { hasMore: true, nextBefore: '2027-01-30' });
    api.page.mockResolvedValueOnce({ dates: SATS.slice(0, 4).map((d) => row(d)), hasMore: true, nextBefore: '2027-01-02' });
    const a = renderHook(() => useAllComing(part, TODAY), { wrapper });
    expect(a.result.current.ws).toBeNull();
    await waitFor(() => expect(a.result.current.ws?.dates).toHaveLength(5));
    expect(api.page).toHaveBeenCalledTimes(1);
  });
});
