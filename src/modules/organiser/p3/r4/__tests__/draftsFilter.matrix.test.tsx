// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

/**
 * S2.5c matrix: My events `?show=drafts` (Home's "See all drafts") lists only drafts (switch organiserDraftV2).
 * param x switch x owner fact x where the drafts sit (week / later / past / none). Then the failure list.
 */
const st = vi.hoisted(() => ({ on: true, choice: null as unknown, rpc: vi.fn() }));
vi.mock('../r4Notices', () => ({ confirmationOf: () => null, HomeNotices: () => null, RemovedToast: () => null, useNoPageRedirect: () => ({ loading: false, to: null }) }));
vi.mock('../EventChoice', () => ({ useEventChoice: () => st.choice }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: (...a: unknown[]) => st.rpc(...a) } }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<typeof import('@/lib/featureFlags')>();
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserLookEvents' ? true : k === 'organiserDraftV2' ? st.on : (t as Record<string | symbol, unknown>)[k]) }) };
});
import { R4Events } from '../R4Events';

const TODAY = '2026-12-10';
type Spot = 'week' | 'later' | 'past';
const row = (id: string, lifecycle: 'draft' | 'live', spot: Spot) => ({
  id, name: `${lifecycle} ${id}`, lifecycle, kind: 'oneoff', place: null, upcoming: 0,
  status: spot === 'past' ? { key: 'finished', past: true, label: lifecycle === 'draft' ? 'Draft' : 'Ended' } : lifecycle === 'draft' ? { key: 'hidden', past: false, label: 'Draft' } : { key: 'live', past: false, label: 'Live' },
  next: spot === 'week' ? { date: '2026-12-12', status: 'scheduled' } : spot === 'later' ? { date: '2027-02-01', status: 'scheduled' } : null,
  nextTime: '9pm', nextStart: spot === 'past' ? null : '21:00',
});
type Who = 'owner' | 'manager';
const setChoice = (rows: ReturnType<typeof row>[], who: Who) => {
  st.choice = { loading: false, error: false, page: { id: 'o1', role: who, series: rows.map((r) => ({ id: r.id })) }, rows, today: TODAY, retry: () => {} };
};
function Where() { const l = useLocation(); return <p data-testid="where">{l.pathname}{l.search}</p>; }
const view = (q = '') => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[`/account/p3/events${q}`]}><R4Events /><Where /></MemoryRouter>
  </QueryClientProvider>,
);
const ids = () => screen.queryAllByTestId('r4-event-row').map((e) => e.getAttribute('data-id'));
const flush = () => act(async () => { for (let i = 0; i < 4; i++) await Promise.resolve(); });
// every list: one live row per spot, plus drafts in the given spots
const listWith = (draftSpots: Spot[]) => [
  row('lw', 'live', 'week'), row('ll', 'live', 'later'), row('lp', 'live', 'past'),
  ...draftSpots.map((s) => row(`d-${s}`, 'draft', s)),
];
const SPOTS: Spot[][] = [[], ['week'], ['later'], ['past'], ['week', 'later', 'past']];

afterEach(() => { cleanup(); st.on = true; st.rpc.mockReset(); });

describe('matrix: param x switch x owner x draft spots', () => {
  for (const q of ['', '?show=drafts', '?show=xyz', '?show=DRAFTS']) for (const on of [false, true]) for (const who of ['owner', 'manager'] as Who[]) for (const spots of SPOTS) {
    it(`${q || 'no param'} / switch ${on ? 'ON' : 'OFF'} / ${who} / drafts in [${spots.join(',')}]`, () => {
      st.on = on;
      setChoice(listWith(spots), who);
      view(q);
      const filtered = on && q === '?show=drafts';
      expect(!!screen.queryByTestId('r4-drafts-filter')).toBe(filtered);
      if (!filtered) {
        // full list; past rows behind the toggle
        expect(screen.getByTestId('r4-events-past-toggle')).toBeTruthy();
        expect(ids()).toEqual(['lw', ...spots.filter((s) => s === 'week').map((s) => `d-${s}`), 'll', ...spots.filter((s) => s === 'later').map((s) => `d-${s}`)]);
        return;
      }
      // only drafts, past ones shown without the Past toggle
      expect(screen.queryByTestId('r4-events-past-toggle')).toBeNull();
      expect(ids()).toEqual(spots.map((s) => `d-${s}`));
      const line = screen.getByTestId(spots.length ? 'r4-drafts-only' : 'r4-drafts-none');
      expect(line.textContent).toBe(spots.length ? 'Showing drafts only' : 'No drafts left.');
      const all = screen.getByTestId('r4-drafts-show-all');
      expect(all.textContent).toBe('Show all events');
      expect(all.style.minHeight).toBe('48px');
      expect(screen.queryAllByTestId('r4-delete-draft')).toHaveLength(who === 'owner' ? spots.length : 0);
      expect(!!screen.queryByTestId('r4-delete-owner-note')).toBe(who === 'manager' && spots.length > 0);
    });
  }
});

describe('failure list', () => {
  it('switch OFF with ?show=drafts renders exactly what OFF renders without it', () => {
    st.on = false;
    setChoice(listWith(['week', 'past']), 'owner');
    const a = view('?show=drafts').container.querySelector('[data-testid="r4-events"]')!.outerHTML;
    cleanup();
    setChoice(listWith(['week', 'past']), 'owner');
    const b = view().container.querySelector('[data-testid="r4-events"]')!.outerHTML;
    expect(a).toBe(b);
    expect(a).not.toMatch(/r4-drafts|r4-delete/);
  });
  it('show=xyz is ignored: same output as no param (switch ON)', () => {
    setChoice(listWith(['later']), 'owner');
    const a = view('?show=xyz').container.querySelector('[data-testid="r4-events"]')!.outerHTML;
    cleanup();
    setChoice(listWith(['later']), 'owner');
    const b = view().container.querySelector('[data-testid="r4-events"]')!.outerHTML;
    expect(a).toBe(b);
  });
  it('filter ON with 0 drafts: "No drafts left." and Show all events', () => {
    setChoice(listWith([]), 'owner');
    view('?show=drafts');
    expect(screen.getByTestId('r4-drafts-none').textContent).toBe('No drafts left.');
    expect(screen.getByTestId('r4-drafts-show-all')).toBeTruthy();
    expect(ids()).toEqual([]);
  });
  it('delete the last draft while filtered: "No drafts left." and the button', async () => {
    st.rpc.mockResolvedValue({ data: { ok: true }, error: null });
    setChoice(listWith(['past']), 'owner');
    view('?show=drafts');
    expect(screen.getByTestId('r4-drafts-only').textContent).toBe('Showing drafts only');
    fireEvent.click(screen.getByTestId('r4-delete-draft'));
    fireEvent.click(screen.getByTestId('r4-delete-go'));
    await flush();
    expect(ids()).toEqual([]);
    expect(screen.getByTestId('r4-delete-done').textContent).toBe('Draft deleted.');
    expect(screen.getByTestId('r4-drafts-none').textContent).toBe('No drafts left.');
    expect(screen.getByTestId('r4-drafts-show-all')).toBeTruthy();
  });
  it('non-owner rows still show the owner note (a past draft counts: it is on screen)', () => {
    setChoice(listWith(['past']), 'manager');
    view('?show=drafts');
    expect(screen.getByTestId('r4-delete-owner-note').textContent).toBe('Only the owner can delete a draft.');
    expect(screen.queryAllByTestId('r4-delete-draft')).toHaveLength(0);
  });
  it('filter ON then "Show all events" restores the full list and drops the query', () => {
    setChoice(listWith(['week', 'past']), 'owner');
    view('?show=drafts');
    expect(ids()).toEqual(['d-week', 'd-past']);
    fireEvent.click(screen.getByTestId('r4-drafts-show-all'));
    expect(screen.getByTestId('where').textContent).toBe('/account/p3/events');
    expect(screen.queryByTestId('r4-drafts-filter')).toBeNull();
    expect(ids()).toEqual(['lw', 'd-week', 'll']);
    expect(screen.getByTestId('r4-events-past-toggle')).toBeTruthy();
  });
  it('Delete is 44px on My events (DraftsBox: draftsBox.matrix); the rest of the button unchanged', () => {
    setChoice(listWith(['later']), 'owner');
    view('?show=drafts');
    const d = screen.getByTestId('r4-delete-draft');
    expect(d.style.minHeight).toBe('44px');
    expect(d.style.border).toBe('2px solid rgb(179, 38, 30)');
    expect(d.style.borderRadius).toBe('12px');
    expect(d.style.fontSize).toBe('15px');
    expect(d.style.fontWeight).toBe('700');
  });
});
