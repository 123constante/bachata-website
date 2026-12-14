// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { flags } from '@/lib/featureFlags';
import { londonTodayKey } from '@/lib/londonDate';
import { DatesSheet } from '../DatesSheet';
import { EventShell } from '../EventShell';
import { plusDays } from '../AddDateForm';
import type { EventWorkspace } from '../../../events/eventModel';
import type { WorkspaceDate } from '../../../shared/seriesModel';

const F = flags as { organiserExtraDate: boolean };
const today = londonTodayKey();
const mk = (n: number, over: (i: number) => Partial<WorkspaceDate> = () => ({})) =>
  Array.from({ length: n }, (_, i) => ({ id: `d${i}`, occurrence_date: plusDays(today, i + 1), lifecycle_status: 'scheduled', version: 1, has_override: false, override_keys: [], session_overrides: [], ...over(i) })) as unknown as WorkspaceDate[];
const wsOf = (series: Record<string, unknown> = {}, extra: Record<string, unknown> = {}) => ({
  series: { id: 's1', name: 'Fridays', format: 'weekly', lifecycle_status: 'live', version: 1, recurrence_rule: { freq: 'weekly' }, ...series },
  dates: [], ...extra,
}) as unknown as EventWorkspace;
const show = (dates: WorkspaceDate[], p: { ws?: EventWorkspace; onAddDate?: () => void; onClose?: () => void } = {}) =>
  render(<DatesSheet open dates={dates} seriesStatus="live" onPick={vi.fn()} onClose={p.onClose ?? vi.fn()} ws={p.ws ?? wsOf()} onAddDate={p.onAddDate ?? vi.fn()} />);
const rows = () => screen.queryAllByTestId('dates-row');

beforeEach(() => { F.organiserExtraDate = true; });
afterEach(() => { F.organiserExtraDate = false; cleanup(); });

describe('All dates, flag on', () => {
  it.each([[19, 19, false], [20, 20, false], [21, 20, true], [45, 20, true]])('%i dates show %i rows, Show more %s', (n, shown, more) => {
    show(mk(n));
    expect(rows()).toHaveLength(shown);
    expect(!!screen.queryByTestId('dates-more')).toBe(more);
  });
  it.each([[21, 'Show 1 more date'], [45, 'Show 25 more dates'], [52, 'Show 32 more dates']])('%i dates: button reads %s', (n, text) => {
    show(mk(n));
    expect(screen.getByTestId('dates-more').textContent).toBe(text);
  });
  it('after one tap on 45 it reads Show 5 more dates', () => {
    show(mk(45));
    fireEvent.click(screen.getByTestId('dates-more'));
    expect(screen.getByTestId('dates-more').textContent).toBe('Show 5 more dates');
  });
  it('a space sits before the pill and the tag', () => {
    show(mk(1, () => ({ added_by_hand: true })));
    expect(screen.getByTestId('extra-pill').previousSibling?.textContent).toBe(' ');
  });
  it('Show more adds 20, then the button goes', () => {
    show(mk(45));
    fireEvent.click(screen.getByTestId('dates-more'));
    expect(rows()).toHaveLength(40);
    fireEvent.click(screen.getByTestId('dates-more'));
    expect(rows()).toHaveLength(45);
    expect(screen.queryByTestId('dates-more')).toBeNull();
  });
  it('closing and reopening starts at 20 again', () => {
    const dates = mk(45);
    const el = (open: boolean) => <DatesSheet open={open} dates={dates} seriesStatus="live" onPick={vi.fn()} onClose={vi.fn()} ws={wsOf()} onAddDate={vi.fn()} />;
    const r = render(el(true));
    fireEvent.click(screen.getByTestId('dates-more'));
    expect(rows()).toHaveLength(40);
    r.rerender(el(false));
    r.rerender(el(true));
    expect(rows()).toHaveLength(20);
  });
  it('soonest first', () => {
    const d = mk(3);
    show([d[2], d[0], d[1]]);
    const order = rows().map((r) => r.textContent);
    cleanup();
    show(d);
    expect(order).toEqual(rows().map((r) => r.textContent));
  });
  it('shows the year only for a later year', () => {
    const y = Number(today.slice(0, 4));
    show(mk(2, (i) => ({ occurrence_date: i === 0 ? `${y}-12-31` : `${y + 1}-01-01` })));
    const t = rows().map((r) => r.textContent ?? '');
    expect(t[0]).not.toMatch(/\d{4}/);
    expect(t[1]).toContain(String(y + 1));
  });
  it('Extra pill only on added dates; Cancelled and Changed stay', () => {
    show(mk(3, (i) => ({ added_by_hand: i === 1, lifecycle_status: i === 2 ? 'cancelled' : 'scheduled' })));
    expect(screen.getAllByTestId('extra-pill')).toHaveLength(1);
    expect(rows()[1].textContent).toContain('Extra');
    expect(rows()[0].textContent).not.toContain('Extra');
    expect(rows()[2].textContent).toContain('Cancelled');
  });
  it('Add a date closes the sheet and opens the form once', () => {
    const onAddDate = vi.fn(); const onClose = vi.fn();
    show(mk(2), { onAddDate, onClose });
    fireEvent.click(screen.getByTestId('dates-add-open'));
    expect(onAddDate).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
  it.each([
    ['paused', { lifecycle_status: 'paused' }, {}, 'Make the event live again to add a date.'],
    ['ended', { lifecycle_status: 'ended' }, {}, 'This event has finished'],
    ['cancelled', { lifecycle_status: 'cancelled' }, {}, 'This event has finished'],
    ['10 extra', {}, { extra_coming: 10, extra_cap: 10 }, 'You have 10 extra dates coming up'],
  ])('greyed with the reason: %s', (_n, series, extra, reason) => {
    const onAddDate = vi.fn();
    show(mk(2), { ws: wsOf(series, extra), onAddDate });
    const b = screen.getByTestId('dates-add-open') as HTMLButtonElement;
    expect(b.disabled).toBe(true);
    expect(screen.getByTestId('dates-add-blocked').textContent).toContain(reason);
    fireEvent.click(b);
    expect(onAddDate).not.toHaveBeenCalled();
  });
  it('no add button where the floating one is not offered (draft)', () => {
    show(mk(2), { ws: wsOf({ lifecycle_status: 'draft' }) });
    expect(screen.queryByTestId('dates-add-open')).toBeNull();
  });
  it('nothing coming: the empty line and the add button', () => {
    show([]);
    expect(screen.getByTestId('dates-empty')).toBeTruthy();
    expect(screen.getByTestId('dates-add-open')).toBeTruthy();
  });
});

describe('All dates full page, flag on', () => {
  it('is a page: Back link and title, no scrim, no round X, no card', () => {
    show(mk(3));
    expect(screen.getByTestId('v2-sheet').className).toContain('ev2-sheet-page');
    expect(screen.queryByTestId('v2-sheet-scrim')).toBeNull();
    expect(screen.getByTestId('v2-sheet-close').textContent).toBe('\u2039 Back');
    expect(screen.getByRole('heading').textContent).toBe('All dates');
    expect(document.querySelector('.ds-list.card')).toBeNull();
  });
  it('the Back link closes it', () => {
    const onClose = vi.fn();
    show(mk(3), { onClose });
    fireEvent.click(screen.getByTestId('v2-sheet-close'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
  it('the phone Back button (popstate) closes it', () => {
    const onClose = vi.fn();
    show(mk(3), { onClose });
    window.dispatchEvent(new PopStateEvent('popstate'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('flag off = today\'s sheet', () => {
  it('is still the bottom sheet: scrim, round X, card, no history entry', () => {
    F.organiserExtraDate = false;
    const before = window.history.length;
    show(mk(3));
    expect(screen.getByTestId('v2-sheet').className).not.toContain('ev2-sheet-page');
    expect(screen.getByTestId('v2-sheet-scrim')).toBeTruthy();
    expect(screen.getByLabelText('Close')).toBeTruthy();
    expect(document.querySelector('.card')).toBeTruthy();
    expect(window.history.length).toBe(before);
  });
  it('12 rows, no pill, no add button, no Show more', () => {
    F.organiserExtraDate = false;
    show(mk(30, () => ({ added_by_hand: true })));
    expect(rows()).toHaveLength(12);
    expect(screen.queryByTestId('extra-pill')).toBeNull();
    expect(screen.queryByTestId('dates-add-open')).toBeNull();
    expect(screen.queryByTestId('dates-more')).toBeNull();
  });
});

describe('night header pill', () => {
  const shell = (added: boolean | undefined, every = false) => {
    const d = mk(1, () => ({ added_by_hand: added }));
    render(<MemoryRouter><EventShell ws={wsOf({ default_venue_id: null })} weekly every={every} picked={d[0]} coming={d} day="Friday" onPick={vi.fn()} sheetLink={null} /></MemoryRouter>);
  };
  it('shows on an added night', () => { shell(true); expect(screen.getByTestId('extra-pill')).toBeTruthy(); });
  it('not on an ordinary night, nor the every tab, nor flag off', () => {
    shell(false); expect(screen.queryByTestId('extra-pill')).toBeNull(); cleanup();
    shell(true, true); expect(screen.queryByTestId('extra-pill')).toBeNull(); cleanup();
    F.organiserExtraDate = false; shell(true); expect(screen.queryByTestId('extra-pill')).toBeNull();
  });
});
