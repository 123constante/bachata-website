// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { EventWorkspace } from '../../../events/eventModel';

vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchEventPage' ? true : t[k as string]) }) };
});
const check = vi.hoisted(() => ({ value: { data: undefined, isError: false, refetch: () => undefined } as { data?: unknown; isError: boolean; refetch: () => void } }));
const run = vi.hoisted(() => vi.fn());
vi.mock('../../../shared/goLiveCheck', async (orig) => ({ ...((await orig()) as object), useGoLiveCheck: () => check.value }));
vi.mock('../../../shared/runCommands', () => ({ eventWorkspaceQueryKey: (id: string) => ['ws', id], useSendOnce: () => vi.fn(), useRunCommands: () => vi.fn() }));
vi.mock('../../screens/Toast', () => ({ useToast: () => ({ run, show: vi.fn(), node: null }) }));
vi.mock('../../screens/StatusSheet', () => ({ StatusSheet: () => <div data-testid="status-sheet" /> }));
vi.mock('../../../shared/seriesCommands', async (orig) => orig());
import { WhenSheet } from '../WhenSheet';
import { RepeatSheetV2 } from '../RepeatSheetV2';
import { GoLiveBar } from '../GoLiveBar';
import { addDaysToKey, londonTodayKey } from '@/lib/londonDate';
import { shortDate } from '../FirstDateSheet';

afterEach(() => { cleanup(); vi.clearAllMocks(); check.value = { data: undefined, isError: false, refetch: () => undefined }; });

const oneOffDate = { id: 'a', occurrence_date: '2026-12-18', lifecycle_status: 'scheduled', version: 3 };
const when = (onSave = vi.fn().mockResolvedValue({ ok: true, error: null }), onClose = vi.fn()) => {
  render(<QueryClientProvider client={new QueryClient()}><WhenSheet date={oneOffDate as never} oneOff today="2026-12-01" onSave={onSave} onClose={onClose} /></QueryClientProvider>);
  return { onSave, onClose };
};

describe('one-off date sheet (frames ev-d-date-sheet, ev-d-date-empty)', () => {
  it('shows the frame look and sends nothing when the date is unchanged', () => {
    const { onSave, onClose } = when();
    expect(document.querySelector('.fd-sheet')).not.toBeNull();
    fireEvent.click(screen.getByText('Save the date'));
    expect(onSave).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });
  it('a changed date sends exactly one move_date command', async () => {
    const { onSave, onClose } = when();
    fireEvent.change(document.getElementById('w-date') as HTMLInputElement, { target: { value: '2027-01-09' } });
    fireEvent.click(screen.getByText('Save the date'));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave.mock.calls[0][0]).toHaveLength(1);
    expect(onSave.mock.calls[0][0][0].command).toEqual({ kind: 'occurrence.move_date', payload: { to_date: '2027-01-09' } });
  });
  it('an empty date says "Add a date." and sends nothing', () => {
    const { onSave, onClose } = when();
    fireEvent.change(document.getElementById('w-date') as HTMLInputElement, { target: { value: '' } });
    fireEvent.click(screen.getByText('Save the date'));
    expect(screen.getByRole('alert').textContent).toBe('Add a date.');
    expect(screen.getByRole('alert').className).toBe('fd-err');
    expect(onSave).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe('repeats sheet (frames ev-d-repeats, ev-d-repeats-warn)', () => {
  const lost = [{ id: 'n1', date: '2026-12-18', word: 'Own times' }];
  const rep = (onSave = vi.fn(), onClose = vi.fn()) => {
    render(<RepeatSheetV2 day={1} endedOn={null} startDate="2026-12-01" today="2026-12-01" lostFor={() => lost} onSave={onSave} onClose={onClose} />);
    return { onSave, onClose };
  };
  it('shows seven day buttons, and an untouched Done sends nothing', () => {
    const { onSave, onClose } = rep();
    expect(screen.getAllByRole('button', { pressed: undefined }).filter((b) => b.className === 'fd-day')).toHaveLength(7);
    expect(screen.getByText('Leave empty for no end date.')).toBeTruthy();
    fireEvent.click(screen.getByTestId('repeat-done'));
    expect(onSave).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });
  it('warns with the dates, and Keep sends nothing', () => {
    const { onSave, onClose } = rep();
    fireEvent.click(screen.getByText('Fri'));
    fireEvent.click(screen.getByTestId('repeat-done'));
    expect(screen.getByText('Change repeat?')).toBeTruthy();
    expect(screen.getByTestId('lost-row').textContent).toBe('Fri 18 Dec');
    fireEvent.click(screen.getByTestId('repeat-keep'));
    expect(onSave).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });
  it('Change repeat sends the new day once', () => {
    const { onSave } = rep();
    fireEvent.click(screen.getByText('Fri'));
    fireEvent.click(screen.getByTestId('repeat-done'));
    fireEvent.click(screen.getByTestId('repeat-change'));
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith(5, null);
  });
});

describe('first date passed (frames ev-d-firstpast*)', () => {
  const ws = { series: { id: 's1', name: 'Winter social', version: 7, lifecycle_status: 'draft' }, dates: [{ id: 'd1', occurrence_date: '2020-11-28', lifecycle_status: 'scheduled', version: 4 }] } as unknown as EventWorkspace;
  const setCheck = (codes: Array<[string, string]>) => {
    check.value = { data: { ready: false, eventMissing: codes.map(([code, section]) => ({ code, section })), recommended: [], profileRuleApplies: false, profileMissing: [] }, isError: false, refetch: vi.fn() };
  };
  const bar = (onFix = vi.fn()) => render(<MemoryRouter><GoLiveBar ws={ws} onFix={onFix} /></MemoryRouter>);

  it('with no other gaps: says so, one thing to fix, and the row opens the First date sheet', async () => {
    setCheck([['first_date_past', 'dates']]);
    bar();
    expect(screen.getByTestId('firstpast-note').textContent).toContain('The first date has passed');
    fireEvent.click(screen.getByTestId('golive-btn'));
    expect(screen.getByText('Before it can go live')).toBeTruthy();
    expect(screen.getByText('One thing to fix.')).toBeTruthy();
    fireEvent.click(screen.getByTestId('gap-row'));
    expect(screen.getByText('Today or later. This is the first date of the event.')).toBeTruthy();
    expect(screen.queryByTestId('fd-error')).toBeNull();
    const today = londonTodayKey();
    // a past date is refused and sends nothing
    fireEvent.change(screen.getByTestId('fd-date'), { target: { value: '2020-11-29' } });
    fireEvent.click(screen.getByTestId('fd-done'));
    expect(screen.getByTestId('fd-error').textContent).toBe('Pick a date that is today or later.');
    expect(run).not.toHaveBeenCalled();
    run.mockResolvedValue(8);
    fireEvent.change(screen.getByTestId('fd-date'), { target: { value: today } });
    fireEvent.click(screen.getByTestId('fd-done'));
    await waitFor(() => expect(run).toHaveBeenCalledTimes(1));
    expect(run).toHaveBeenCalledWith([{ kind: 'series.restart_from', payload: { date: today } }], 7);
    expect(document.querySelector('.fd-close, [data-testid="v2-sheet-close"]')).toBeNull();
  });
  it('a weekly draft with 2+ past dates still sends ONE restart_from with the picked date', async () => {
    const today = londonTodayKey();
    const day = (n: number) => addDaysToKey(today, n);
    const wk = { series: { id: 's1', name: 'W', version: 7, lifecycle_status: 'draft' }, dates: [
      { id: 'p1', occurrence_date: day(-14), lifecycle_status: 'scheduled', version: 1 },
      { id: 'p2', occurrence_date: day(-7), lifecycle_status: 'scheduled', version: 2 },
    ] } as unknown as EventWorkspace;
    setCheck([['first_date_past', 'dates']]);
    run.mockImplementation(async () => { check.value = { ...check.value, data: { ready: true, eventMissing: [], recommended: [], profileRuleApplies: false, profileMissing: [] } }; return 8; });
    const { rerender } = render(<MemoryRouter><GoLiveBar ws={wk} onFix={vi.fn()} /></MemoryRouter>);
    fireEvent.click(screen.getByTestId('golive-btn'));
    fireEvent.click(screen.getByTestId('gap-row'));
    fireEvent.change(screen.getByTestId('fd-date'), { target: { value: day(0) } });
    fireEvent.click(screen.getByTestId('fd-done'));
    await waitFor(() => expect(run).toHaveBeenCalledTimes(1));
    expect(run).toHaveBeenCalledWith([{ kind: 'series.restart_from', payload: { date: day(0) } }], 7);
    rerender(<MemoryRouter><GoLiveBar ws={wk} onFix={vi.fn()} /></MemoryRouter>);
    await waitFor(() => expect(screen.getByTestId('firstdate-changed').textContent).toBe(`Date changed to ${shortDate(day(0))}.`));
  });
  it('a gap row with nothing to move says why', () => {
    setCheck([['first_date_past', 'dates']]);
    render(<MemoryRouter><GoLiveBar ws={{ ...ws, dates: [{ id: 'c', occurrence_date: '2020-01-01', lifecycle_status: 'cancelled', version: 1 }] } as unknown as EventWorkspace} onFix={vi.fn()} /></MemoryRouter>);
    fireEvent.click(screen.getByTestId('golive-btn'));
    expect((screen.getByTestId('gap-row') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByTestId('gap-why').textContent).toContain('no date to move');
  });
  it('the red notice sits on the page, not in the sticky bar', () => {
    setCheck([['first_date_past', 'dates']]);
    bar();
    expect(screen.getByTestId('golive-bar').contains(screen.getByTestId('firstpast-note'))).toBe(false);
  });
  it('with other gaps: lists each, and Back to the event closes the sheet', () => {
    setCheck([['first_date_past', 'dates'], ['cover', 'cover']]);
    bar();
    fireEvent.click(screen.getByTestId('golive-btn'));
    expect(screen.getByText('2 things to fix.')).toBeTruthy();
    expect(screen.getAllByTestId('gap-row')).toHaveLength(2);
    fireEvent.click(screen.getByTestId('gap-back'));
    expect(screen.queryByText('Before it can go live')).toBeNull();
  });
  it('a failed move keeps the typed date and shows the generic error', async () => {
    setCheck([['first_date_past', 'dates']]);
    run.mockRejectedValue(new Error('boom'));
    bar();
    fireEvent.click(screen.getByTestId('golive-btn'));
    fireEvent.click(screen.getByTestId('gap-row'));
    const to = londonTodayKey();
    fireEvent.change(screen.getByTestId('fd-date'), { target: { value: to } });
    fireEvent.click(screen.getByTestId('fd-done'));
    await waitFor(() => screen.getByTestId('fd-error'));
    expect((screen.getByTestId('fd-date') as HTMLInputElement).value).toBe(to);
  });
  it.each([
    ['date_in_past', 'Pick today or a later date.'],
    ['date_too_far', 'That date is too far ahead. Pick an earlier one.'],
    ['date_not_on_rule', 'Pick one of this event\u2019s usual days.'],
    ['series_has_sales', 'This event already has bookings, so the first date cannot be changed.'],
    ['series_was_live', 'This event has been live, so the first date cannot be changed here.'],
    ['series_not_draft', 'This event has been live, so the first date cannot be changed here.'],
  ])('server %s shows plain words, sheet stays open, date kept', async (code, words) => {
    setCheck([['first_date_past', 'dates']]);
    run.mockRejectedValue(Object.assign(new Error(`${code} detail`), { code: 'P0001' }));
    bar();
    fireEvent.click(screen.getByTestId('golive-btn'));
    fireEvent.click(screen.getByTestId('gap-row'));
    const to = addDaysToKey(londonTodayKey(), 3);
    fireEvent.change(screen.getByTestId('fd-date'), { target: { value: to } });
    fireEvent.click(screen.getByTestId('fd-done'));
    await waitFor(() => expect(screen.getByTestId('fd-error').textContent).toBe(words));
    expect(screen.getByTestId('fd-date')).toBeTruthy();
    expect((screen.getByTestId('fd-date') as HTMLInputElement).value).toBe(to);
  });
  it('a ready draft still goes live through the existing sheet', () => {
    check.value = { data: { ready: true, eventMissing: [], recommended: [], profileRuleApplies: false, profileMissing: [] }, isError: false, refetch: vi.fn() };
    bar();
    fireEvent.click(screen.getByTestId('golive-btn'));
    expect(screen.getByTestId('status-sheet')).toBeTruthy();
  });
});
