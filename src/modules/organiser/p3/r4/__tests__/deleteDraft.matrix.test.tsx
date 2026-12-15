// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

/**
 * S2.5a matrix: owner-only Delete on My events draft rows (flag organiserDraftV2).
 * rows: state x name x list size x switch. Then the sheet words, one call per tap, and each error.
 */
const st = vi.hoisted(() => ({ draftV2: true, choice: null as unknown, rpc: vi.fn() }));
vi.mock('../r4Notices', () => ({ confirmationOf: () => null, HomeNotices: () => null, RemovedToast: () => null, useNoPageRedirect: () => ({ loading: false, to: null }) }));
vi.mock('../EventChoice', () => ({ useEventChoice: () => st.choice }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: (...a: unknown[]) => st.rpc(...a) } }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<typeof import('@/lib/featureFlags')>();
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserLookEvents' ? true : k === 'organiserDraftV2' ? st.draftV2 : (t as Record<string | symbol, unknown>)[k]) }) };
});
import { R4Events } from '../R4Events';
import { FAILED, deleteDraftErrorOf } from '../../data/deleteDraft';

type State = 'draft' | 'pending_review' | 'rejected' | 'live' | 'paused' | 'ended';
const STATUS: Record<State, { key: string; past: boolean; label: string }> = {
  draft: { key: 'hidden', past: false, label: 'Draft' },
  pending_review: { key: 'review', past: false, label: 'In review' },
  rejected: { key: 'hidden', past: false, label: 'Not approved' },
  live: { key: 'live', past: false, label: 'Live' },
  paused: { key: 'hidden', past: false, label: 'Paused' },
  ended: { key: 'finished', past: true, label: 'Ended' },
};
const LONG = 'A'.repeat(60);
const NAMES = { named: 'Salsa Sunday', blank: 'No name yet', long: LONG } as const;
const row = (id: string, state: State, name: string) => ({
  id, name, lifecycle: state, kind: 'oneoff', place: null, upcoming: 0, status: STATUS[state], next: null, nextTime: 'No time yet', nextStart: null,
});
type Who = 'owner' | 'manager' | 'unknown';
const setChoice = (rows: ReturnType<typeof row>[], who: Who) => {
  const page = who === 'unknown' ? { id: 'o1', role: 'owner', series: [] } : { id: 'o1', role: who, series: rows.map((r) => ({ id: r.id })) };
  st.choice = { loading: false, error: false, page, rows, today: '2026-12-10', retry: () => {} };
};
const view = (home?: unknown) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  if (home) qc.setQueryData(['organiser-home', 'u1'], home);
  const spy = vi.spyOn(qc, 'invalidateQueries');
  const r = render(<QueryClientProvider client={qc}><MemoryRouter><R4Events /></MemoryRouter></QueryClientProvider>);
  return { ...r, spy };
};
const listOf = (n: number, first: ReturnType<typeof row>) => [first, ...Array.from({ length: n - 1 }, (_, i) => row(`x${i}`, 'live', `Other ${i}`))];
const flush = () => act(async () => { await Promise.resolve(); await Promise.resolve(); });

afterEach(() => { cleanup(); st.draftV2 = true; st.rpc.mockReset(); });

describe('Delete button: present only for draft + owner + switch ON', () => {
  const STATES: State[] = ['draft', 'pending_review', 'rejected', 'live', 'paused', 'ended'];
  const WHO: Who[] = ['owner', 'manager', 'unknown'];
  for (const state of STATES) for (const who of WHO) for (const [nk, name] of Object.entries(NAMES)) for (const n of [1, 3, 101]) for (const on of [false, true]) {
    it(`${state} / ${who} / ${nk} / ${n} rows / switch ${on ? 'ON' : 'OFF'}`, () => {
      st.draftV2 = on;
      setChoice(listOf(n, row('d1', state, name)), who);
      view();
      if (state === 'ended') fireEvent.click(screen.getByTestId('r4-events-past-toggle'));
      const want = on && state === 'draft' && who === 'owner';
      const btns = screen.queryAllByTestId('r4-delete-draft');
      expect(btns).toHaveLength(want ? 1 : 0);
      if (want) {
        expect(btns[0].getAttribute('aria-label')).toBe(`Delete draft ${name}`);
        expect(btns[0].textContent).toBe('Delete');
        // the button is never inside the open-the-editor link
        expect(btns[0].closest('a')).toBeNull();
        expect(btns[0].style.fontWeight).toBe('700');
        expect(btns[0].style.minHeight).toBe('44px');
      }
      expect(!!screen.queryByTestId('r4-delete-owner-note')).toBe(on && state === 'draft' && who !== 'owner');
      if (on && state === 'draft' && who !== 'owner') expect(screen.getByTestId('r4-delete-owner-note').textContent).toBe('Only the owner can delete a draft.');
      expect(screen.queryByTestId('r4-delete-done')).toBeNull();
    });
  }
});

describe('owner fact across pages (the RPC: owner of ANY page that runs the event)', () => {
  const d = row('d1', 'draft', 'Salsa Sunday');
  it('manager of the selected page, owner of another page that runs it: Delete, no note', () => {
    setChoice([d], 'manager');
    view({ today: '2026-12-10', organisers: [{ id: 'o1', role: 'manager', series: [{ id: 'd1' }] }, { id: 'o2', role: 'owner', series: [{ id: 'd1' }] }] });
    expect(screen.getAllByTestId('r4-delete-draft')).toHaveLength(1);
    expect(screen.queryByTestId('r4-delete-owner-note')).toBeNull();
  });
  it('owner of another page that does NOT run it: no Delete, note', () => {
    setChoice([d], 'manager');
    view({ today: '2026-12-10', organisers: [{ id: 'o1', role: 'manager', series: [{ id: 'd1' }] }, { id: 'o2', role: 'owner', series: [{ id: 'zz' }] }] });
    expect(screen.queryAllByTestId('r4-delete-draft')).toHaveLength(0);
    expect(screen.getByTestId('r4-delete-owner-note')).toBeTruthy();
  });
  it('note only for drafts on screen: a past draft behind the closed Past toggle shows no note', () => {
    setChoice([row('l1', 'live', 'Live'), { ...row('p1', 'draft', 'Old draft'), status: { key: 'finished', past: true, label: 'Draft' } }], 'manager');
    view();
    expect(screen.queryByTestId('r4-delete-owner-note')).toBeNull();
    fireEvent.click(screen.getByTestId('r4-events-past-toggle'));
    expect(screen.getByTestId('r4-delete-owner-note')).toBeTruthy();
  });
});

describe('switch OFF renders what main renders', () => {
  it('the same HTML whatever the owner fact, and no S2.5a node', () => {
    st.draftV2 = false;
    setChoice([row('d1', 'draft', 'Salsa Sunday'), row('l1', 'live', 'Live night')], 'owner');
    const a = view().container.innerHTML;
    cleanup();
    setChoice([row('d1', 'draft', 'Salsa Sunday'), row('l1', 'live', 'Live night')], 'manager');
    const b = view().container.innerHTML;
    expect(a).toBe(b);
    expect(a).not.toMatch(/r4-delete/);
  });
});

const open = (name = 'Salsa Sunday', others = 2) => {
  setChoice(listOf(others + 1, row('d1', 'draft', name)), 'owner');
  const v = view();
  fireEvent.click(screen.getByTestId('r4-delete-draft'));
  return v;
};

describe('the sheet', () => {
  it('exact words; blank name; Keep closes without a call', () => {
    open();
    expect(screen.getByText('Delete this draft?')).toBeTruthy();
    expect(screen.getByTestId('r4-delete-body').textContent).toBe('Salsa Sunday will be removed from your events.');
    expect(screen.getByTestId('r4-delete-go').textContent).toBe('Delete');
    expect(screen.getByTestId('r4-delete-go').style.fontWeight).toBe('700');
    expect(screen.getByTestId('r4-delete-go').style.minHeight).toBe('52px');
    expect(screen.getByTestId('r4-delete-keep').style.minHeight).toBe('48px');
    fireEvent.click(screen.getByTestId('r4-delete-keep'));
    expect(screen.queryByTestId('r4-delete-sheet')).toBeNull();
    expect(st.rpc).not.toHaveBeenCalled();
    cleanup();
    open('No name yet');
    expect(screen.getByTestId('r4-delete-body').textContent).toBe('This draft will be removed from your events.');
  });

  it('one tap = one call; double tap = one call; success hides the row, shows the line, refreshes the list', async () => {
    let done!: (v: unknown) => void;
    st.rpc.mockReturnValue(new Promise((r) => { done = r; }));
    const { spy } = open();
    const go = screen.getByTestId('r4-delete-go');
    fireEvent.click(go);
    fireEvent.click(go);
    expect((go as HTMLButtonElement).disabled).toBe(true);
    expect(st.rpc).toHaveBeenCalledTimes(1);
    expect(st.rpc).toHaveBeenCalledWith('organiser_delete_draft_v1', { p_series_id: 'd1' });
    await act(async () => { done({ data: { ok: true }, error: null }); });
    await flush();
    expect(screen.queryByTestId('r4-delete-sheet')).toBeNull();
    expect(screen.queryAllByTestId('r4-event-row').map((e) => e.getAttribute('data-id'))).not.toContain('d1');
    expect(screen.getByTestId('r4-delete-done').textContent).toBe('Draft deleted.');
    expect(screen.getByTestId('r4-delete-done').style.color).toBe('rgb(23, 113, 58)');
    expect(spy).toHaveBeenCalledWith({ queryKey: ['organiser-home'] });
  });

  it('a new sheet clears the old success line; another page chosen closes the sheet', async () => {
    st.rpc.mockResolvedValue({ data: { ok: true }, error: null });
    setChoice([row('d1', 'draft', 'A'), row('d2', 'draft', 'B')], 'owner');
    const v = view();
    fireEvent.click(screen.getAllByTestId('r4-delete-draft')[0]);
    fireEvent.click(screen.getByTestId('r4-delete-go'));
    await flush();
    expect(screen.getByTestId('r4-delete-done')).toBeTruthy();
    fireEvent.click(screen.getByTestId('r4-delete-draft'));
    expect(screen.queryByTestId('r4-delete-done')).toBeNull();
    expect(screen.getByTestId('r4-delete-sheet')).toBeTruthy();
    st.choice = { ...(st.choice as object), page: { id: 'o9', role: 'owner', series: [] } };
    v.rerender(<QueryClientProvider client={new QueryClient()}><MemoryRouter><R4Events /></MemoryRouter></QueryClientProvider>);
    expect(screen.queryByTestId('r4-delete-sheet')).toBeNull();
  });

  it('delete the last draft (only row): the empty state returns', async () => {
    st.rpc.mockResolvedValue({ data: { ok: true }, error: null });
    open('Salsa Sunday', 0);
    fireEvent.click(screen.getByTestId('r4-delete-go'));
    await flush();
    expect(screen.getByTestId('r4-events-empty')).toBeTruthy();
    expect(screen.getByTestId('r4-delete-done')).toBeTruthy();
  });
});

describe('failures (each maps to its exact words)', () => {
  const CASES: Array<{ test: string; reply: () => unknown; words: string; refresh: boolean; retry: boolean }> = [
    { test: 'offline delete', reply: () => Promise.reject(new TypeError('Failed to fetch')), words: FAILED, refresh: false, retry: true },
    { test: 'RPC 40P01 (deadlock)', reply: () => Promise.resolve({ data: null, error: { code: '40P01', message: 'deadlock detected' } }), words: FAILED, refresh: false, retry: true },
    { test: 'RPC timeout (57014)', reply: () => Promise.resolve({ data: null, error: { code: '57014', message: 'canceling statement due to statement timeout' } }), words: FAILED, refresh: false, retry: true },
    { test: 'draft put live between list and delete', reply: () => Promise.resolve({ data: null, error: { code: 'P0001', message: 'not_a_draft: only a draft can be deleted (this event is live)' } }), words: 'This event is no longer a draft.', refresh: true, retry: false },
    { test: 'owner removed from the event mid-session', reply: () => Promise.resolve({ data: null, error: { code: 'P0001', message: 'permission_denied: only an owner of this event can delete its draft' } }), words: 'Only the owner can delete a draft.', refresh: true, retry: false },
    { test: 'two phones delete the same draft (second sees it gone)', reply: () => Promise.resolve({ data: null, error: { code: 'P0001', message: 'series_not_found: no event with this id' } }), words: 'That event is already gone.', refresh: true, retry: false },
    { test: 'two phones delete the same draft (real server: archived, not_a_draft)', reply: () => Promise.resolve({ data: null, error: { code: 'P0001', message: 'not_a_draft: only a draft can be deleted (this event is archived)' } }), words: 'That event is already gone.', refresh: true, retry: false },
    { test: 'signed out', reply: () => Promise.resolve({ data: null, error: { code: 'P0001', message: 'not_signed_in: sign in to delete a draft' } }), words: 'Your sign-in ended. Sign in again.', refresh: false, retry: false },
  ];
  for (const c of CASES) {
    it(c.test, async () => {
      st.rpc.mockImplementation(c.reply);
      const { spy } = open();
      fireEvent.click(screen.getByTestId('r4-delete-go'));
      await flush();
      const body = screen.getByTestId('r4-delete-body');
      expect(body.textContent).toBe(c.words);
      expect(body.style.color).toBe('rgb(179, 38, 30)');
      // failure keeps the row and the sheet
      expect(screen.getAllByTestId('r4-event-row').map((e) => e.getAttribute('data-id'))).toContain('d1');
      expect(screen.queryByTestId('r4-delete-done')).toBeNull();
      expect(spy.mock.calls.some(([a]) => JSON.stringify(a) === JSON.stringify({ queryKey: ['organiser-home'] }))).toBe(c.refresh);
      expect(screen.queryByTestId('r4-delete-go')?.textContent ?? null).toBe(c.retry ? 'Try again' : null);
      if (c.retry) {
        fireEvent.click(screen.getByTestId('r4-delete-go'));
        await flush();
        expect(st.rpc).toHaveBeenCalledTimes(2);
      }
      fireEvent.click(screen.getByTestId('r4-delete-keep'));
      expect(screen.queryByTestId('r4-delete-sheet')).toBeNull();
    });
  }
  it('home query fails or is slow after delete: the row stays gone this visit', async () => {
    st.rpc.mockResolvedValue({ data: { ok: true }, error: null });
    open();
    fireEvent.click(screen.getByTestId('r4-delete-go'));
    await flush();
    // the (stale) rows still carry d1: the list hides it until the re-read lands
    expect(screen.queryAllByTestId('r4-event-row').map((e) => e.getAttribute('data-id'))).not.toContain('d1');
  });
  it('reload while the sheet is open: nothing was sent', () => {
    open();
    cleanup();
    expect(st.rpc).not.toHaveBeenCalled();
  });
  it('unknown error text never shows raw server words', () => {
    expect(deleteDraftErrorOf({ message: 'something odd' })).toEqual({ ok: false, message: FAILED, refresh: false, retry: true });
    expect(deleteDraftErrorOf(null).message).toBe(FAILED);
  });
});
