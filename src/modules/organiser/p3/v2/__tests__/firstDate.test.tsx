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
    expect(run).toHaveBeenCalledWith([{ kind: 'occurrence.move_date', payload: { to_date: today }, occurrence: { id: 'd1', version: 4 } }], 7);
  });
  it('a weekly draft with 2+ past dates ends with no past scheduled date; a cancelled past date stays', async () => {
    const today = londonTodayKey();
    const day = (n: number) => addDaysToKey(today, n);
    const wk = { series: { id: 's1', name: 'W', version: 7, lifecycle_status: 'draft' }, dates: [
      { id: 'p1', occurrence_date: day(-14), lifecycle_status: 'scheduled', version: 1 },
      { id: 'p2', occurrence_date: day(-7), lifecycle_status: 'scheduled', version: 2 },
      { id: 'pc', occurrence_date: day(-21), lifecycle_status: 'cancelled', version: 3 },
      { id: 'f1', occurrence_date: day(0), lifecycle_status: 'scheduled', version: 4 },
    ] } as unknown as EventWorkspace;
    setCheck([['first_date_past', 'dates']]);
    run.mockResolvedValue(8);
    render(<MemoryRouter><GoLiveBar ws={wk} onFix={vi.fn()} /></MemoryRouter>);
    fireEvent.click(screen.getByTestId('golive-btn'));
    fireEvent.click(screen.getByTestId('gap-row'));
    expect((screen.getByTestId('fd-date') as HTMLInputElement).value).toBe(day(-14));
    fireEvent.change(screen.getByTestId('fd-date'), { target: { value: day(0) } });
    fireEvent.click(screen.getByTestId('fd-done'));
    await waitFor(() => expect(run).toHaveBeenCalledTimes(1));
    // shift 14 days: p1 -> today is taken, so it steps a week; p2 -> day 7 is then taken, steps on
    expect(run).toHaveBeenCalledWith([
      { kind: 'occurrence.move_date', payload: { to_date: day(7) }, occurrence: { id: 'p1', version: 1 } },
      { kind: 'occurrence.move_date', payload: { to_date: day(14) }, occurrence: { id: 'p2', version: 2 } },
    ], 7);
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
  it('a failed move keeps the typed date and shows the error', async () => {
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
  it('a ready draft still goes live through the existing sheet', () => {
    check.value = { data: { ready: true, eventMissing: [], recommended: [], profileRuleApplies: false, profileMissing: [] }, isError: false, refetch: vi.fn() };
    bar();
    fireEvent.click(screen.getByTestId('golive-btn'));
    expect(screen.getByTestId('status-sheet')).toBeTruthy();
  });
});
