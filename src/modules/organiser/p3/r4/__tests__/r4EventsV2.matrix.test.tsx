// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

const st = vi.hoisted(() => ({ redirect: { loading: false, to: null as string | null }, choice: null as unknown, flagOn: true }));
vi.mock('../r4Notices', () => ({
  confirmationOf: () => null,
  HomeNotices: () => null,
  RemovedToast: () => null,
  useNoPageRedirect: () => st.redirect,
}));
vi.mock('../EventChoice', () => ({ useEventChoice: () => st.choice }));
// Not an admin: no query client here, and these screens are what everyone else sees.
vi.mock('@/hooks/useIsAdmin', () => ({ useIsAdmin: () => ({ isAdmin: false }) }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<typeof import('@/lib/featureFlags')>();
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserLookEvents' ? st.flagOn : (t as Record<string | symbol, unknown>)[k]) }) };
});
import { R4Events } from '../R4Events';
import { r4EventsOf } from '../r4EventsModel';
import { dayBlock, secondLine } from '../R4EventsV2';

const row = (id: string, date: string | null, extra: Record<string, unknown> = {}) => ({
  id, name: `Ev ${id}`, lifecycle: 'live', kind: 'one_off', place: 'Soho', upcoming: 1,
  status: { key: 'live', past: false, label: 'Live' },
  next: date ? { date, status: 'scheduled' } : null, nextTime: '9pm', nextStart: '21:00', ...extra,
});
const fin = (id: string) => row(id, null, { status: { key: 'finished', past: true, label: 'Finished' } });
const setRows = (rows: unknown[]) => { st.choice = { loading: false, error: false, page: { id: 'o1' }, rows, today: '2026-12-01', retry: () => {} }; };
const view = () => render(<MemoryRouter><R4Events /></MemoryRouter>);
afterEach(() => { cleanup(); st.redirect = { loading: false, to: null }; st.flagOn = true; });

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
  it('flag OFF renders the old screen, not the new look', () => {
    st.flagOn = false;
    setRows([row('a', '2026-12-02')]);
    view();
    expect(document.querySelector('[data-face]')).toBeNull();
    expect(screen.queryByTestId('r4-events-card')).toBeNull();
  });
  it('redirect.to navigates away from the Events screen', () => {
    st.redirect = { loading: false, to: '/organiser/new' };
    setRows([row('a', '2026-12-02')]);
    const Here = () => <span data-testid="landed">{useLocation().pathname}</span>;
    render(<MemoryRouter initialEntries={['/events']}><Routes><Route path="/events" element={<R4Events />} /><Route path="*" element={<Here />} /></Routes></MemoryRouter>);
    expect(screen.queryByTestId('r4-events')).toBeNull();
    expect(screen.getByTestId('landed').textContent).toBe('/organiser/new');
  });
  it('Selling and Sales off pills use different colours; list is bare', () => {
    setRows([row('a', '2026-12-02'), row('b', '2026-12-03', { status: { key: 'paused', past: false, label: 'Sales off' } })]);
    view();
    const pills = screen.getAllByTestId('r4-event-pill') as HTMLElement[];
    expect(pills).toHaveLength(2);
    expect(pills[0].style.backgroundColor).not.toBe(pills[1].style.backgroundColor);
    expect(pills[0].style.height).toBe('24px');
    expect(pills[0].style.borderRadius).toBe('999px');
    const rows = screen.getAllByTestId('r4-event-row') as HTMLElement[];
    expect(rows[0].style.borderTop).toMatch(/^(0|none)/);
    expect(rows[1].style.borderTop).toContain('1px solid');
  });
  it('Past nights: heading over one count row', () => {
    setRows([row('a', '2026-12-02'), fin('p1')]);
    view();
    expect(screen.getByText('Past nights')).toBeTruthy();
    expect(screen.getByTestId('r4-events-past-toggle').textContent).toBe('1 past night');
  });
  it('no kicker, no row chevron; past toggle keeps its chevron', () => {
    setRows([row('a', '2026-12-02'), fin('p1')]);
    view();
    expect(screen.queryByText('Events')).toBeNull();
    expect(screen.getByTestId('r4-event-row').querySelector('svg')).toBeNull();
    expect(screen.getByTestId('r4-events-past-toggle').querySelector('svg')).not.toBeNull();
  });
  it('opening Past nights keeps one heading', () => {
    setRows([row('a', '2026-12-02'), fin('p1')]);
    view();
    fireEvent.click(screen.getByTestId('r4-events-past-toggle'));
    expect(screen.getAllByText('Past nights')).toHaveLength(1);
    expect(screen.queryByText('Past')).toBeNull();
  });
  it('row second line is place and time, not the date again', () => {
    setRows([row('a', '2026-12-02')]);
    view();
    expect(screen.getByTestId('r4-event-line').textContent).toBe('Soho \u00b7 9pm');
    expect(secondLine('Friday 20 November, 9pm, Leeds, UK')).toEqual({ kind: 'split', place: 'Leeds, UK', time: '9pm' });
    expect(secondLine('Friday 20 November, Leeds')).toEqual({ kind: 'text', text: 'Leeds' });
    expect(secondLine('Friday 20 November')).toEqual({ kind: 'text', text: null });
    expect(secondLine('Leeds')).toEqual({ kind: 'text', text: 'Leeds' });
    expect(secondLine(null)).toEqual({ kind: 'text', text: null });
  });
  it('dayBlock only reads real weekday names', () => {
    expect(dayBlock('Friday 20 November, 21:00')).toEqual({ wd: 'Fri', d: '20' });
    expect(dayBlock('Sat 5 Dec, 9pm')).toEqual({ wd: 'Sat', d: '5' });
    expect(dayBlock('Studio 68 London')).toBeNull();
    expect(dayBlock('Sunrise 12 Club')).toBeNull();
  });
});
