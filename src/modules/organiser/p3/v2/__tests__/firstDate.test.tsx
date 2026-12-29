// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchEventPage' ? true : t[k as string]) }) };
});
vi.mock('../../../shared/runCommands', () => ({ eventWorkspaceQueryKey: (id: string) => ['ws', id], useSendOnce: () => vi.fn(), useRunCommands: () => vi.fn() }));
vi.mock('../../../shared/seriesCommands', async (orig) => orig());
import { WhenSheet } from '../WhenSheet';
vi.mock('../../data/repeat', () => ({ previewRepeat: async () => ({}) }));
import { RepeatSheetV2 } from '../RepeatSheetV2';
import { restartRefusal } from '../GoLiveBar';
import { FirstDateSheet } from '../FirstDateSheet';

afterEach(() => { cleanup(); vi.clearAllMocks(); });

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

describe('repeats sheet (frame ev-d-repeats)', () => {
  const ws = { series: { id: 's1', version: 1, format: 'recurring', lifecycle_status: 'live', recurrence_rule: null }, organiserIds: [], dates: [] };
  const rep = (onSave = vi.fn(), onClose = vi.fn()) => {
    render(<QueryClientProvider client={new QueryClient()}><RepeatSheetV2 ws={ws as never} day={1} endedOn={null} startDate="2026-12-01" today="2026-12-01" onSave={onSave} onClose={onClose} /></QueryClientProvider>);
    return { onSave, onClose };
  };
  it('shows seven day buttons, and an untouched Done sends nothing', () => {
    const { onSave, onClose } = rep();
    expect(screen.getAllByRole('button', { pressed: undefined }).filter((b) => b.className === 'fd-day')).toHaveLength(7);
    expect(screen.getByText('Leave empty to keep repeating.')).toBeTruthy();
    fireEvent.click(screen.getByTestId('repeat-done'));
    expect(onSave).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });
  it('Save sends the new day once, with no second step, after a pattern is picked and the dates are checked', async () => {
    const { onSave } = rep();
    fireEvent.click(screen.getByText('Fri'));
    // nothing is stored yet, so a day alone does not say how often
    expect(screen.getByTestId('repeat-error').textContent).toBe('Pick how often it repeats.');
    fireEvent.click(screen.getByTestId('repeat-done'));
    expect(onSave).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Every week'));
    expect((screen.getByTestId('repeat-done') as HTMLButtonElement).disabled).toBe(true);
    await waitFor(() => expect((screen.getByTestId('repeat-done') as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getByTestId('repeat-done'));
    expect(screen.queryByText('Change repeat?')).toBeNull();
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith(5, null, { often: 'weekly' });
  });
});

describe('First date sheet (a draft whose date has passed)', () => {
  const sheet = (onSave = vi.fn(async (): Promise<string | null> => null), onClose = vi.fn()) => { render(<FirstDateSheet date="2026-11-28" today="2026-12-01" onSave={onSave} onClose={onClose} />); return { onSave, onClose }; };
  const type = (v: string) => { fireEvent.change(screen.getByTestId('fd-date'), { target: { value: v } }); fireEvent.click(screen.getByTestId('fd-done')); };
  it('a past date is refused and sends nothing; a coming one is sent once', async () => {
    const { onSave, onClose } = sheet();
    type('2026-11-29');
    expect(screen.getByTestId('fd-error').textContent).toBe('Pick a date that is today or later.');
    expect(onSave).not.toHaveBeenCalled();
    type('2026-12-05');
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(onSave.mock.calls).toEqual([['2026-12-05']]);
  });
  it.each([
    ['date_in_past', 'Pick today or a later date.'],
    ['date_too_far', 'That date is too far ahead. Pick an earlier one.'],
    ['date_not_on_rule', 'Pick one of this event\u2019s usual days.'],
    ['date_taken: this event already has a date in the way', 'This event already has a date on that day. Pick another day.'],
    ['series_has_sales 2026-11-28', 'A date that has passed has a ticket or a booking on it, so it cannot be moved or removed.'],
    ['series_was_live', 'This event has been live, so the first date cannot be changed here.'],
    ['series_not_draft', 'This event has been live, so the first date cannot be changed here.'],
    ['no_past_date', 'The first date has not passed, so there is nothing to move.'],
  ])('server %s: plain words, sheet stays open, date kept', async (code, words) => {
    sheet(vi.fn(async () => restartRefusal({ message: `invalid_transition: ${code}` })));
    type('2026-12-05');
    await waitFor(() => expect(screen.getByTestId('fd-error').textContent).toBe(words));
    expect((screen.getByTestId('fd-date') as HTMLInputElement).value).toBe('2026-12-05');
  });
});
