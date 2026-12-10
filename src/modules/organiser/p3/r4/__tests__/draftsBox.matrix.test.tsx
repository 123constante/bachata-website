// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

/**
 * S2.5b matrix: Home Drafts box (switch organiserDraftV2). logins x owner fact x names x dated x Home face x switch.
 * Then the failure list. Delete reuses the S2.5a sheet + RPC (supabase.rpc mocked).
 */
const st = vi.hoisted(() => ({ on: true, home: undefined as unknown, rpc: vi.fn(), stripe: null as unknown }));
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ data: st.home }) }));
vi.mock('../../dash/pastNights', () => ({ fetchDoorNight: async () => ({ result: 'ok', totalCount: 3, inCount: 0 }) }));
vi.mock('../../tickets/data', () => ({ organiserOfSeries: () => null, useStripe: () => ({ query: { isSuccess: true, isPending: false, data: st.stripe } }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: (...a: unknown[]) => st.rpc(...a) } }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<typeof import('@/lib/featureFlags')>();
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserHomeV2' || k === 'organiserTicketing' ? true : k === 'organiserDraftV2' ? st.on : (t as Record<string | symbol, unknown>)[k]) }) };
});
import { R4HomeV2 } from '../R4HomeV2';
import { draftsOf } from '../r4HomeV2Model';

const TODAY = '2026-12-10';
const LONG = 'B'.repeat(60);
type Who = 'owner' | 'manager' | 'unknown';
type Row = { id: string; name: string; lifecycle: string; status: { key: string; past: boolean; label: string }; next: { date: string; status: string } | null; nextTime: string; nextStart: string | null; publicEventRef: string; raw: string; edited: string };
const draft = (id: string, raw: string, date: string | null, edited: string, lifecycle = 'draft'): Row => ({
  id, raw, edited, name: raw.trim() || 'No name yet', lifecycle, status: { key: 'hidden', past: false, label: 'Draft' },
  next: date ? { date, status: 'scheduled' } : null, nextTime: '9pm', nextStart: date ? '21:00' : null, publicEventRef: '',
});
const live = (id: string, date: string, extra: Partial<Row> = {}): Row => ({ ...draft(id, `Live ${id}`, date, '2026-01-01'), lifecycle: 'live', status: { key: 'live', past: false, label: 'Live' }, publicEventRef: id, ...extra });
const homeOf = (rows: Row[], who: Who) => who === 'unknown' ? undefined : ({
  today: TODAY, organisers: [{ id: 'o1', role: who, series: rows.map((r) => ({ id: r.id, name: r.raw, created_at: '2026-01-01T00:00:00Z', updated_at: r.edited, next_dates: [] })) }],
});
// page.series = [] : the chosen page does not list the event either (owner fact unknown/false)
const choice = (rows: Row[], role = 'owner', series: Array<{ id: string }> = []) => ({ loading: false, error: false, noPage: false, retry: () => {}, page: { id: 'o1', role, series }, rows, today: TODAY, eventId: null, event: null, choose: () => {} }) as never;
let qc: QueryClient;
function Where() { const l = useLocation(); return <p data-testid="where">{l.pathname}{l.search}</p>; }
const view = (rows: Row[], who: Who, clock: 'before' | 'after' = 'before', last: never | null = null) => {
  st.home = homeOf(rows, who);
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}><MemoryRouter initialEntries={['/account/p3']}><Routes><Route path="/account/p3" element={<R4HomeV2 c={choice(rows, who === 'manager' ? 'manager' : 'owner')} clock={clock} last={last} />} /><Route path="*" element={<Where />} /></Routes></MemoryRouter></QueryClientProvider>);
};
const drafts = (n: number, name: string, date: string | null) => Array.from({ length: n }, (_, i) => draft(`d${i}`, i === 0 ? name : `Draft ${i}`, i === 0 ? date : null, `2026-12-0${(i % 9) + 1}T10:00:00Z`));
const flush = () => act(async () => { for (let i = 0; i < 4; i++) await Promise.resolve(); });

afterEach(() => { cleanup(); st.on = true; st.home = undefined; st.rpc.mockReset(); st.stripe = null; });

type Face = 'nothing' | 'only-drafts' | 'drafts+live' | 'saleoff' | 'after';
const NAMES = { normal: 'Salsa Sunday', blank: '   ', long: LONG } as const;

describe('S2.5b matrix: box only when ON and N >= 1, <= 3 rows, newest first, owner-only Delete', () => {
  for (const n of [0, 1, 2, 3, 4, 101]) for (const who of ['owner', 'manager', 'unknown'] as Who[]) for (const [nk, name] of Object.entries(NAMES)) for (const dated of [true, false]) for (const face of ['nothing', 'only-drafts', 'drafts+live', 'saleoff', 'after'] as Face[]) for (const on of [false, true]) {
    if (face === 'nothing' && n > 0) continue;
    it(`${n} drafts / ${who} / ${nk} / ${dated ? 'dated' : 'dateless'} / ${face} / ${on ? 'ON' : 'OFF'}`, () => {
      st.on = on;
      // 101 = 101 series total (1 live + 100 drafts)
      const nd = n === 101 ? 100 : n;
      let rows = drafts(nd, name, dated ? '2026-12-12' : null);
      if (face === 'drafts+live' || face === 'saleoff' || n === 101) rows = [...rows, live('L1', '2026-12-14')];
      if (face !== 'saleoff') st.stripe = { charges_enabled: true };
      rows = [...rows, draft('pr', 'In review', null, '2026-12-31T00:00:00Z', 'pending_review'), draft('rj', 'Rejected one', null, '2026-12-31T00:00:00Z', 'rejected')];
      const lastNight = face === 'after' ? ({ seriesId: 'L0', name: 'Last', cameIn: 4, sold: 5 } as never) : null;
      view(rows, who, face === 'after' ? 'after' : 'before', lastNight);
      const box = screen.queryByTestId('r4-drafts-box');
      expect(!!box).toBe(on && nd >= 1);
      expect(screen.queryByText('In review')).toBeNull();
      expect(screen.queryByText('Rejected one')).toBeNull();
      if (face === 'only-drafts' && !dated && n !== 101) expect(screen.getByTestId('r4-home-title').textContent).toBe('Add your first night');
      if (!box) { expect(screen.queryByTestId('r4-drafts')).toBeNull(); return; }
      const rowsEl = screen.getAllByTestId('r4-draft-row');
      expect(rowsEl).toHaveLength(Math.min(3, nd));
      // newest edited first: d0 edited 12-01 is the oldest of the first 9
      // no home read = no edited time: order falls back to id
      if (nd >= 2 && who !== 'unknown') expect(rowsEl[0].getAttribute('data-id')).not.toBe('d0');
      const shown = rowsEl.map((r) => r.getAttribute('data-id'));
      const first = rowsEl.find((r) => r.getAttribute('data-id') === 'd0');
      if (first) {
        const want = nk === 'blank' ? 'Untitled event' : name;
        expect(first.textContent).toContain(want);
        expect(first.querySelector('[data-testid="r4-draft-line"]')!.textContent).toBe(dated ? 'Not live yet · Saturday 12 December' : 'Not live yet');
      }
      const dels = screen.queryAllByTestId('r4-delete-draft');
      expect(dels).toHaveLength(who === 'owner' ? shown.length : 0);
      for (const d of dels) { expect(d.closest('[data-testid="r4-draft-open"]')).toBeNull(); expect(d.style.fontWeight).toBe('700'); expect(d.style.minHeight).toBe('44px'); expect(d.textContent).toBe('Delete'); }
      expect(screen.queryAllByTestId('r4-delete-owner-note')).toHaveLength(who === 'owner' ? 0 : 1);
      const all = screen.queryByTestId('r4-drafts-all');
      expect(!!all).toBe(nd > 3);
      if (all) expect(all.textContent).toBe(`See all drafts (${nd})`);
    });
  }
});

describe('S2.5b behaviour', () => {
  it('switch OFF renders exactly what it renders with no drafts box (main)', () => {
    st.on = false;
    const rows = [...drafts(2, 'A', null), live('L1', '2026-12-14')];
    const a = view(rows, 'owner').container.innerHTML;
    cleanup();
    st.on = true;
    st.home = undefined;
    const b = view([live('L1', '2026-12-14')], 'owner').container.innerHTML;
    expect(a).toBe(b);
  });
  it('tapping a row opens its editor (same as My events)', () => {
    view(drafts(1, 'Salsa', null), 'owner');
    fireEvent.click(screen.getByTestId('r4-draft-open'));
    expect(screen.getByTestId('where').textContent).toBe('/account/p3/events/d0');
  });
  it('See all drafts goes to My events filtered to Draft (S2.5c)', () => {
    view(drafts(5, 'Salsa', null), 'owner');
    fireEvent.click(screen.getByTestId('r4-drafts-all'));
    expect(screen.getByTestId('where').textContent).toBe('/account/p3/events?show=drafts');
  });
  it('Delete opens the S2.5a sheet; Keep never calls the server', () => {
    view(drafts(1, 'Salsa', null), 'owner');
    fireEvent.click(screen.getByTestId('r4-delete-draft'));
    expect(screen.getByTestId('r4-delete-body').textContent).toBe('Salsa will be removed from your events.');
    fireEvent.click(screen.getByTestId('r4-delete-keep'));
    expect(st.rpc).not.toHaveBeenCalled();
  });
  it('blank name: aria-label says Untitled event, sheet says "This draft"', () => {
    view(drafts(1, '', null), 'owner');
    const b = screen.getByTestId('r4-delete-draft');
    expect(b.getAttribute('aria-label')).toBe('Delete draft Untitled event');
    fireEvent.click(b);
    expect(screen.getByTestId('r4-delete-body').textContent).toBe('This draft will be removed from your events.');
  });
  it('delete the last draft: box gone, "Draft deleted." shown, add card stays, home re-read', async () => {
    st.rpc.mockResolvedValue({ data: null, error: null });
    view(drafts(1, 'Salsa', null), 'owner');
    const spy = vi.spyOn(qc, 'invalidateQueries');
    fireEvent.click(screen.getByTestId('r4-delete-draft'));
    fireEvent.click(screen.getByTestId('r4-delete-go'));
    await flush();
    expect(st.rpc).toHaveBeenCalledWith('organiser_delete_draft_v1', { p_series_id: 'd0' });
    expect(screen.queryByTestId('r4-drafts-box')).toBeNull();
    expect(screen.getByTestId('r4-delete-done').textContent).toBe('Draft deleted.');
    expect(screen.getByTestId('r4-home-title').textContent).toBe('Add your first night');
    expect(spy).toHaveBeenCalled();
  });
  it('delete one of 4: the 4th moves up, See all goes away, the line is above the box', async () => {
    st.rpc.mockResolvedValue({ data: null, error: null });
    view(drafts(4, 'Salsa', null), 'owner');
    fireEvent.click(screen.getAllByTestId('r4-delete-draft')[0]);
    fireEvent.click(screen.getByTestId('r4-delete-go'));
    await flush();
    expect(screen.getAllByTestId('r4-draft-row')).toHaveLength(3);
    expect(screen.queryByTestId('r4-drafts-all')).toBeNull();
    const done = screen.getByTestId('r4-delete-done');
    expect(done.compareDocumentPosition(screen.getByTestId('r4-drafts-box')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
  it('delete twice quickly sends ONE call', async () => {
    let res: (v: unknown) => void = () => {};
    st.rpc.mockReturnValue(new Promise((r) => { res = r; }));
    view(drafts(1, 'Salsa', null), 'owner');
    fireEvent.click(screen.getByTestId('r4-delete-draft'));
    const go = screen.getByTestId('r4-delete-go');
    fireEvent.click(go); fireEvent.click(go);
    res({ data: null, error: null });
    await flush();
    expect(st.rpc).toHaveBeenCalledTimes(1);
  });
  const fail = async (rpc: () => unknown) => {
    st.rpc.mockImplementation(rpc);
    view(drafts(1, 'Salsa', null), 'owner');
    fireEvent.click(screen.getByTestId('r4-delete-draft'));
    fireEvent.click(screen.getByTestId('r4-delete-go'));
    await flush();
    return screen.getByTestId('r4-delete-body').textContent;
  };
  it('offline delete: S2.5a failure words, Try again, draft still listed', async () => {
    expect(await fail(() => Promise.reject(new TypeError('Failed to fetch')))).toBe('Could not delete. Your event is still there. Try again.');
    expect(screen.getByTestId('r4-delete-go').textContent).toBe('Try again');
    expect(screen.getAllByTestId('r4-draft-row')).toHaveLength(1);
  });
  it('RPC 40P01 deadlock or timeout: same failure words, retry kept', async () => {
    expect(await fail(async () => ({ data: null, error: { code: '40P01', message: 'deadlock detected' } }))).toBe('Could not delete. Your event is still there. Try again.');
    cleanup();
    expect(await fail(async () => ({ data: null, error: { code: '57014', message: 'canceling statement due to statement timeout' } }))).toBe('Could not delete. Your event is still there. Try again.');
  });
  it('two phones delete the same draft: "already gone"', async () => {
    expect(await fail(async () => ({ data: null, error: { code: 'P0001', message: 'not_a_draft: this event is archived' } }))).toBe('That event is already gone.');
  });
  it('draft put live between list and delete: "no longer a draft"', async () => {
    expect(await fail(async () => ({ data: null, error: { code: 'P0001', message: 'not_a_draft: live' } }))).toBe('This event is no longer a draft.');
  });
  it('owner removed mid-session: "Only the owner can delete a draft."', async () => {
    expect(await fail(async () => ({ data: null, error: { code: 'P0001', message: 'permission_denied: not owner' } }))).toBe('Only the owner can delete a draft.');
  });
  it('home query slow after delete: the deleted row stays hidden while the stale list is still in hand', async () => {
    st.rpc.mockResolvedValue({ data: null, error: null });
    const rows = drafts(2, 'Salsa', null);
    view(rows, 'owner');
    const id = screen.getAllByTestId('r4-draft-row')[0].getAttribute('data-id');
    fireEvent.click(screen.getAllByTestId('r4-delete-draft')[0]);
    fireEvent.click(screen.getByTestId('r4-delete-go'));
    await flush();
    expect(screen.getAllByTestId('r4-draft-row').map((r) => r.getAttribute('data-id'))).not.toContain(id);
  });
  it('switch OFF mid-session: the box goes away on the next render', () => {
    const rows = drafts(1, 'Salsa', null);
    const r = view(rows, 'owner');
    expect(screen.getByTestId('r4-drafts-box')).toBeTruthy();
    st.on = false;
    r.rerender(<QueryClientProvider client={qc}><MemoryRouter><R4HomeV2 c={choice(rows)} clock="before" last={null} /></MemoryRouter></QueryClientProvider>);
    expect(screen.queryByTestId('r4-drafts')).toBeNull();
  });
  it('reload while the sheet is open: a fresh mount shows no sheet and sends nothing', () => {
    view(drafts(1, 'Salsa', null), 'owner');
    fireEvent.click(screen.getByTestId('r4-delete-draft'));
    cleanup();
    view(drafts(1, 'Salsa', null), 'owner');
    expect(screen.queryByTestId('r4-delete-sheet')).toBeNull();
    expect(st.rpc).not.toHaveBeenCalled();
  });
  it('owner fact missing: no Delete, the note once', () => {
    view(drafts(3, 'Salsa', null), 'unknown');
    expect(screen.queryAllByTestId('r4-delete-draft')).toHaveLength(0);
    expect(screen.getAllByTestId('r4-delete-owner-note')).toHaveLength(1);
  });
  it('no home read yet: owner fact falls back to the chosen page (as S2.5a)', () => {
    const rows = drafts(1, 'Salsa', null);
    st.home = undefined;
    render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><R4HomeV2 c={choice(rows, 'owner', [{ id: 'd0' }])} clock="before" last={null} /></MemoryRouter></QueryClientProvider>);
    expect(screen.getAllByTestId('r4-delete-draft')).toHaveLength(1);
    expect(screen.queryByTestId('r4-delete-owner-note')).toBeNull();
  });
  it('delete a dated draft that is the hero: card and box both drop it before the re-read lands', async () => {
    st.rpc.mockResolvedValue({ data: null, error: null });
    st.stripe = { charges_enabled: true };
    view([draft('d0', 'Dated', '2026-12-12', '2026-12-05')], 'owner');
    expect(screen.getByTestId('r4-home-kicker').textContent).toContain('Dated');
    fireEvent.click(screen.getByTestId('r4-delete-draft'));
    fireEvent.click(screen.getByTestId('r4-delete-go'));
    await flush();
    expect(screen.queryByTestId('r4-home-kicker')).toBeNull();
    expect(screen.getByTestId('r4-home-title').textContent).toBe('Add your first night');
    expect(screen.queryByTestId('r4-drafts-box')).toBeNull();
  });
  it('a draft whose only date is past: still in the box, not in the upcoming list', () => {
    view([draft('p', 'Old one', null, '2026-12-01')], 'owner');
    expect(screen.getByTestId('r4-draft-row').textContent).toContain('Old one');
    expect(screen.queryAllByTestId('r4v2-row')).toHaveLength(0);
  });
});

describe('draftsOf (pure)', () => {
  it('owner of ANY page that lists the event; unknown without a home read', () => {
    const rows = [{ id: 'a', name: 'A', lifecycle: 'draft', next: null }];
    expect(draftsOf(rows, { organisers: [{ role: 'manager', series: [{ id: 'a' }] }, { role: 'owner', series: [{ id: 'a' }] }] }).shown[0].owner).toBe(true);
    expect(draftsOf(rows, { organisers: [{ role: 'manager', series: [{ id: 'a' }] }] }).shown[0].owner).toBe(false);
    expect(draftsOf(rows, undefined).shown[0].owner).toBeNull();
  });
  it('no updated_at: created_at newest first', () => {
    const rows = [{ id: 'a', name: 'A', lifecycle: 'draft', next: null }, { id: 'b', name: 'B', lifecycle: 'draft', next: null }];
    const h = { organisers: [{ role: 'owner', series: [{ id: 'a', created_at: '2026-01-01' }, { id: 'b', created_at: '2026-02-01' }] }] };
    expect(draftsOf(rows, h).shown.map((x) => x.seriesId)).toEqual(['b', 'a']);
  });
});
