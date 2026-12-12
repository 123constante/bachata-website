// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

/** organiserMatchDrafts: plain draft list + new Delete sheet (flag off = today's screen). */
const st = vi.hoisted(() => ({ drafts: false, choice: null as unknown, rpc: vi.fn() }));
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ data: undefined }) }));
vi.mock('../../data/useP3RefLink', () => ({ useP3RefLink: () => (l: string) => l }));
vi.mock('../../tickets/data', () => ({ organiserOfSeries: () => null }));
vi.mock('../r4Notices', () => ({ confirmationOf: () => null, HomeNotices: () => null, RemovedToast: () => null, useNoPageRedirect: () => ({ loading: false, to: null }) }));
vi.mock('../EventChoice', () => ({ useEventChoice: () => st.choice }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: (...a: unknown[]) => st.rpc(...a) } }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<typeof import('@/lib/featureFlags')>();
  const o: Record<string, boolean> = { get organiserMatchDrafts() { return st.drafts; } } as never;
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserLookEvents' || k === 'organiserMatchMyEvents' || k === 'organiserDraftV2' ? true : k === 'organiserMatchDrafts' ? o.organiserMatchDrafts : (t as Record<string | symbol, unknown>)[k]) }) };
});
import { R4Events } from '../R4Events';

const row = (id: string, name: string, o: Record<string, unknown> = {}) => ({
  id, name, lifecycle: 'draft', kind: 'oneoff', place: null, upcoming: 0, status: { key: 'hidden', past: false, label: 'Draft' }, next: null, nextTime: 'No time yet', nextStart: null, ...o,
});
const live = (id: string) => row(id, 'Live night', { lifecycle: 'live', status: { key: 'live', past: false, label: 'Live' }, upcoming: 1, next: { date: '2026-12-18', status: 'scheduled' }, publicEventRef: id });
const past = (id: string) => row(id, 'Old party', { lifecycle: 'ended', status: { key: 'finished', past: true, label: 'Ended' } });
const set = (rows: unknown[], role = 'owner') => {
  st.choice = { loading: false, error: false, page: { id: 'o1', role, series: (rows as { id: string }[]).map((r) => ({ id: r.id })) }, rows, today: '2026-12-11', retry: () => {}, eventId: null, event: null, choose: () => {}, noPage: false };
};
const wrap = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter><R4Events /></MemoryRouter></QueryClientProvider>);
const flush = () => act(async () => { await Promise.resolve(); await Promise.resolve(); });
afterEach(() => { cleanup(); st.drafts = false; st.rpc.mockReset(); });

describe('plain list', () => {
  it('flag off: today screen and old sheet words', () => {
    set([row('d1', 'Salsa')]);
    const v = wrap();
    expect(v.container.querySelector('[data-face="drafts-plain"]')).toBeNull();
    expect(screen.getByTestId('r4me-live')).toBeTruthy();
    fireEvent.click(screen.getByTestId('r4-delete-draft'));
    expect(screen.getByTestId('r4-delete-go').textContent).toBe('Delete');
    expect(screen.getByTestId('r4-delete-keep').textContent).toBe('Keep');
  });
  it.each([1, 2])('flag on: %i draft(s) = plain rows, no Put it live', (n) => {
    st.drafts = true;
    set(Array.from({ length: n }, (_, i) => row(`d${i}`, `Draft ${i}`)));
    wrap();
    expect(screen.getAllByTestId('r4-event-row')).toHaveLength(n);
    expect(screen.getAllByText('No date yet')).toHaveLength(n);
    expect(screen.getAllByTestId('r4-delete-draft')).toHaveLength(n);
    expect(screen.getAllByTestId('r4-delete-draft')[0].textContent).toBe('Delete this draft');
    expect(screen.queryByTestId('r4me-live')).toBeNull();
    expect(screen.getByTestId('r4-events-add')).toBeTruthy();
  });
  it('a draft WITH a date, a live event, or past parties = today screen', () => {
    st.drafts = true;
    const dated = row('d1', 'Dated', { upcoming: 1, next: { date: '2026-12-20', status: 'scheduled' } });
    for (const rows of [[dated], [row('d1', 'A'), live('l1')], [row('d1', 'A'), past('p1')]]) {
      set(rows);
      const v = wrap();
      expect(v.container.querySelector('[data-face="drafts-plain"]')).toBeNull();
      cleanup();
    }
  });
  it('non-owner has no delete', () => {
    st.drafts = true;
    set([row('d1', 'A')], 'manager');
    wrap();
    expect(screen.getAllByTestId('r4-event-row')).toHaveLength(1);
    expect(screen.queryByTestId('r4-delete-draft')).toBeNull();
  });
});

describe('delete sheet look', () => {
  const open = () => { st.drafts = true; set([row('d1', 'A'), row('d2', 'B')]); wrap(); fireEvent.click(screen.getAllByTestId('r4-delete-draft')[0]); };
  it('words, no body, Keep it sends no call', () => {
    open();
    expect(screen.getByText('Delete this draft?')).toBeTruthy();
    expect(screen.queryByTestId('r4-delete-body')).toBeNull();
    expect(screen.getByTestId('r4-delete-go').textContent).toBe('Yes, delete it');
    fireEvent.click(screen.getByTestId('r4-delete-keep'));
    expect(screen.queryByTestId('r4-delete-sheet')).toBeNull();
    expect(st.rpc).not.toHaveBeenCalled();
  });
  it('Yes, delete it sends one call (double tap too) and the row goes', async () => {
    st.rpc.mockResolvedValue({ data: { ok: true }, error: null });
    open();
    fireEvent.click(screen.getByTestId('r4-delete-go'));
    fireEvent.click(screen.getByTestId('r4-delete-go'));
    await flush();
    expect(st.rpc).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(st.rpc.mock.calls[0])).toContain('d1');
    expect(screen.getAllByTestId('r4-event-row')).toHaveLength(1);
    expect(screen.getByTestId('r4-event-row').getAttribute('data-id')).toBe('d2');
    expect(screen.getByTestId('r4-delete-done').textContent).toBe('Draft deleted.');
  });
  it('failure shows the message and Try again', async () => {
    st.rpc.mockResolvedValue({ data: null, error: { message: 'boom' } });
    open();
    fireEvent.click(screen.getByTestId('r4-delete-go'));
    await flush();
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getAllByTestId('r4-delete-go').map((b) => b.textContent)).toEqual(['Try again']);
    expect(screen.getAllByTestId('r4-event-row')).toHaveLength(2);
  });
});
