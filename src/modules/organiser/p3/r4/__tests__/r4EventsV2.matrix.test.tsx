// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const st = vi.hoisted(() => ({ redirect: { loading: false, to: null as string | null }, choice: null as unknown }));
vi.mock('../r4Notices', () => ({
  confirmationOf: () => null,
  HomeNotices: () => null,
  RemovedToast: () => null,
  useNoPageRedirect: () => st.redirect,
}));
vi.mock('../EventChoice', () => ({ useEventChoice: () => st.choice }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<typeof import('@/lib/featureFlags')>();
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserLookEvents' ? true : (t as Record<string | symbol, unknown>)[k]) }) };
});
import { R4Events } from '../R4Events';
import { r4EventsOf } from '../r4EventsModel';

const row = (id: string, date: string | null, extra: Record<string, unknown> = {}) => ({
  id, name: `Ev ${id}`, lifecycle: 'live', kind: 'one_off', place: 'Soho', upcoming: 1,
  status: { key: 'live', past: false, label: 'Live' },
  next: date ? { date, status: 'scheduled' } : null, nextTime: '9pm', nextStart: '21:00', ...extra,
});
const fin = (id: string) => row(id, null, { status: { key: 'finished', past: true, label: 'Finished' } });
const setRows = (rows: unknown[]) => { st.choice = { loading: false, error: false, page: { id: 'o1' }, rows, today: '2026-12-01', retry: () => {} }; };
const view = () => render(<MemoryRouter><R4Events /></MemoryRouter>);
afterEach(() => { cleanup(); st.redirect = { loading: false, to: null }; });

describe('R4EventsV2 faces', () => {
  it('upcoming: big number equals rows shown in This week + Later', () => {
    const rows = [row('a', '2026-12-02'), row('b', '2026-12-05'), row('c', '2027-01-10'), row('d', null), fin('p1'), fin('p2')];
    setRows(rows);
    view();
    const m = r4EventsOf(rows as never, '2026-12-01');
    expect(screen.getByTestId('r4-events-big').textContent).toBe(String(m.week.length + m.later.length));
    expect(screen.getAllByTestId('r4-event-row')).toHaveLength(m.week.length + m.later.length);
    expect(screen.getByText('nights coming up')).toBeTruthy();
    expect(screen.getByTestId('r4-events-add').getAttribute('href')).toContain('o1');
    expect(screen.getByTestId('r4-events-past-toggle').textContent).toContain('2');
  });
  it('past list opens with the same rows and links', () => {
    setRows([row('a', '2026-12-02'), fin('p1')]);
    view();
    fireEvent.click(screen.getByTestId('r4-events-past-toggle'));
    expect(screen.getAllByTestId('r4-event-row')).toHaveLength(2);
    expect(screen.getAllByTestId('r4-event-row').map((e) => e.getAttribute('href')).join()).toContain('p1');
  });
  it('nothing coming, has past: next-night card', () => {
    setRows([fin('p1')]);
    view();
    expect(screen.getByTestId('r4-events-title').textContent).toBe('Add your next night');
    expect(screen.getByText('Nothing coming up. Open a past night to run it again.')).toBeTruthy();
    expect(screen.queryByTestId('r4-events-big')).toBeNull();
    expect(screen.getByTestId('r4-events-past-toggle')).toBeTruthy();
  });
  it('empty: first-night card', () => {
    setRows([]);
    view();
    expect(screen.getByTestId('r4-events-title').textContent).toBe('Add your first night');
    expect(screen.getByText('It takes about two minutes.')).toBeTruthy();
    expect(screen.getByTestId('r4-events-add').textContent).toBe('Add a night');
    expect(screen.queryByTestId('r4-events-past-toggle')).toBeNull();
  });
  it('over 100 rows: all model rows render and count matches', () => {
    setRows(Array.from({ length: 130 }, (_, i) => row(`n${i}`, '2027-02-01')));
    view();
    expect(screen.getAllByTestId('r4-event-row')).toHaveLength(130);
    expect(screen.getByTestId('r4-events-big').textContent).toBe('130');
  });
  it('loading skeleton and redirect behave as before', () => {
    setRows([]);
    st.redirect = { loading: true, to: null };
    view();
    expect(screen.getByTestId('r4-events-loading')).toBeTruthy();
  });
  it('tap targets are explicit px >= 44', () => {
    setRows([row('a', '2026-12-02')]);
    view();
    expect(screen.getByTestId('r4-event-row').style.minHeight).toBe('56px');
    expect(screen.getByTestId('r4-events-add').style.minHeight).toBe('52px');
  });
});
