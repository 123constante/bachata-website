// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const h = vi.hoisted(() => ({ wide: true }));
vi.mock('@/lib/featureFlags', async (orig) => ({ ...((await orig()) as object), flags: { get organiserMatchEventPage() { return h.wide; } } }));
vi.mock('../../../shared/selfServeApi', async (orig) => ({ ...((await orig()) as object), fetchCancellationReasons: async () => [{ key: 'no_reason', label: 'No reason' }] }));
import { NightCancelArea, type CancelResult } from '../CancelNight';
import { commandErrorMessage, OFFLINE_SAVE_MESSAGE } from '../../../shared/selfServeErrors';
import { RemoveExtraProvider, removeExtraFor, cancelOnlyText, refusalText, nextComingAfter, type RemoveExtraValue } from '../RemoveExtra';

const ok: CancelResult = { ok: true, error: null };
const TODAY = '2026-12-14';
const row = (o: Record<string, unknown> = {}) => ({ id: 'occ1', occurrence_date: '2026-12-15', added_by_hand: true, removable: true, tickets_sold: 0, going: 0, guest_list: 0, ...o });
type Save = RemoveExtraValue['onSave'];
const mk = (impl: Save) => vi.fn(impl);
const mount = (o: { d?: ReturnType<typeof row> | null; status?: string; area?: Partial<React.ComponentProps<typeof NightCancelArea>>; save?: Save } = {}) => {
  const onSave = o.save ?? mk(async () => ({ ok: true, error: null }));
  const value = o.d === null ? null : removeExtraFor('s1', o.status ?? 'live', o.d ?? row(), TODAY, onSave);
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RemoveExtraProvider value={value}>
        <NightCancelArea cancelLabel="Cancel Tue 15 Dec" eventCancelled={false} nightCancelled={false} dateLong="Tuesday 15 December"
          onCancelNight={vi.fn(async () => ok)} onBringBack={vi.fn(async () => ok)} {...o.area} />
      </RemoveExtraProvider>
    </QueryClientProvider>);
  return onSave;
};
beforeEach(() => { h.wide = true; });
afterEach(cleanup);

describe.each([true, false])('removing an added date (organiserMatchEventPage %s)', (wide) => {
  beforeEach(() => { h.wide = wide; });

  it('removable: the link replaces the cancel control', () => {
    mount();
    expect(screen.getByTestId('remove-extra-open').textContent).toBe('Remove this date');
    expect(screen.queryByTestId('cancel-open')).toBeNull();
    expect(screen.queryByTestId('cancel-only-note')).toBeNull();
  });

  it('the sheet, the exact command, once only, then closes', async () => {
    let release: (r: { ok: boolean; error: string | null }) => void = () => {};
    const save = mk(() => new Promise((r) => { release = r; }));
    mount({ save });
    fireEvent.click(screen.getByTestId('remove-extra-open'));
    expect(screen.getByRole('dialog').getAttribute('aria-label')).toBe('Remove Tuesday 15 December?');
    expect(screen.getByText('Nobody has bought or joined. The date goes from the calendar and your other dates stay.')).toBeTruthy();
    expect(screen.getByTestId('v2-sheet-close').textContent).toBe('Close');
    expect(screen.getByTestId('remove-extra-keep').textContent).toBe('Keep it');
    fireEvent.click(screen.getByTestId('remove-extra-go'));
    fireEvent.click(screen.getByTestId('remove-extra-go'));
    expect(save).toHaveBeenCalledTimes(1);
    expect((screen.getByTestId('remove-extra-go') as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByTestId('remove-extra-keep') as HTMLButtonElement).disabled).toBe(true);
    expect(save).toHaveBeenCalledWith(
      [{ part: 'date', target: 'series', id: 's1', version: null, order: 0, command: { kind: 'series.remove_date', payload: { occurrence_id: 'occ1', remove_extra: true } } }],
      [], 'Date removed', { noUndo: true });
    release({ ok: true, error: null });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  // The real chain: what useV2Save gives saveNow is commandErrorMessage(rawError), not the server code.
  it.each([
    ['has_bookings', { message: 'has_bookings: 2 sold', code: 'P0001' }, 'People have already booked this date, so it cannot be removed. Cancel it instead, so they see why.'],
    ['past_date', { message: 'past_date', code: 'P0001' }, 'This date has already happened, so it can no longer be changed.'],
    ['network failure (no "What you typed is still here.")', new TypeError('Failed to fetch'), OFFLINE_SAVE_MESSAGE.replace(' What you typed is still here.', '')],
    ['unknown error', { message: 'boom', code: 'P0001' }, 'Something went wrong. Please try again.'],
  ])('refusal %s keeps the sheet open with the friendly line as it is', async (_n, raw, line) => {
    mount({ save: mk(async () => ({ ok: false, error: commandErrorMessage(raw) })) });
    fireEvent.click(screen.getByTestId('remove-extra-open'));
    fireEvent.click(screen.getByTestId('remove-extra-go'));
    const a = await screen.findByRole('alert');
    expect(a.textContent).toBe(line);
    expect(screen.getByRole('dialog')).toBeTruthy();
    await waitFor(() => expect((screen.getByTestId('remove-extra-go') as HTMLButtonElement).disabled).toBe(false));
  });

  it('the offline line in the sheet never says what you typed is still here', async () => {
    mount({ save: mk(async () => ({ ok: false, error: commandErrorMessage(new TypeError('Failed to fetch')) })) });
    fireEvent.click(screen.getByTestId('remove-extra-open'));
    fireEvent.click(screen.getByTestId('remove-extra-go'));
    const t = (await screen.findByRole('alert')).textContent ?? '';
    expect(t).not.toMatch(/typed/);
    expect(t).toMatch(/offline/);
    expect(OFFLINE_SAVE_MESSAGE).toMatch(/still here/);
  });

  it('a thrown error shows the usual refusal line, never the raw text', async () => {
    mount({ save: mk(async () => { throw new Error('secret raw boom'); }) });
    fireEvent.click(screen.getByTestId('remove-extra-open'));
    fireEvent.click(screen.getByTestId('remove-extra-go'));
    const a = await screen.findByRole('alert');
    expect(a.textContent).toBe('That did not work. Nothing has changed.');
    expect(a.textContent).not.toMatch(/boom/);
  });

  it('an empty error says nothing has changed', async () => {
    mount({ save: mk(async () => ({ ok: false, error: null })) });
    fireEvent.click(screen.getByTestId('remove-extra-open'));
    fireEvent.click(screen.getByTestId('remove-extra-go'));
    expect((await screen.findByRole('alert')).textContent).toBe('That did not work. Nothing has changed.');
  });

  it('phone Back while sending does not close the sheet', async () => {
    let release: (r: { ok: boolean; error: string | null }) => void = () => {};
    mount({ save: mk(() => new Promise((r) => { release = r; })) });
    fireEvent.click(screen.getByTestId('remove-extra-open'));
    fireEvent.click(screen.getByTestId('remove-extra-go'));
    fireEvent(window, new PopStateEvent('popstate'));
    expect(screen.getByRole('dialog')).toBeTruthy();
    release({ ok: false, error: commandErrorMessage({ message: 'past_date' }) });
    expect((await screen.findByRole('alert')).textContent).toMatch(/already happened/);
  });

  it('Keep it closes without sending; phone Back closes the sheet only', () => {
    const save = mount();
    fireEvent.click(screen.getByTestId('remove-extra-open'));
    fireEvent.click(screen.getByTestId('remove-extra-keep'));
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByTestId('remove-extra-open'));
    expect(window.history.state).toEqual({ removeExtraSheet: true });
    fireEvent(window, new PopStateEvent('popstate'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByTestId('remove-extra-open')).toBeTruthy();
    expect(save).not.toHaveBeenCalled();
  });

  it('a cancelled removable added date keeps its lines and gets the link too', () => {
    mount({ area: { nightCancelled: true, nightReason: 'Sick' } });
    expect(screen.getByTestId('remove-extra-open')).toBeTruthy();
    expect(screen.getByTestId('bring-open')).toBeTruthy();
  });

  it('event cancelled or series ended: no link', () => {
    mount({ area: { eventCancelled: true } });
    expect(screen.queryByTestId('remove-extra-open')).toBeNull();
    cleanup();
    mount({ status: 'ended', area: { noButtons: true } });
    expect(screen.queryByTestId('remove-extra-open')).toBeNull();
    cleanup();
    mount({ status: 'ended' });
    expect(screen.queryByTestId('remove-extra-open')).toBeNull();
  });

  it('a past date is not removable: no link', () => {
    mount({ d: row({ occurrence_date: '2026-12-13', removable: true }) });
    expect(screen.queryByTestId('remove-extra-open')).toBeNull();
  });

  it.each([
    [{ tickets_sold: 9 }, '9 tickets sold on this date, so it can only be cancelled.'],
    [{ tickets_sold: 1 }, '1 ticket sold on this date, so it can only be cancelled.'],
    [{ going: 4, guest_list: 2 }, '4 people are going and 2 are on the guest list, so it can only be cancelled.'],
    [{ going: 1, guest_list: 1 }, '1 person is going and 1 is on the guest list, so it can only be cancelled.'],
    [{ going: 3 }, '3 people are going, so it can only be cancelled.'],
    [{ guest_list: 2 }, '2 people are on the guest list, so it can only be cancelled.'],
    [{}, 'This date has other records, so it can only be cancelled.'],
  ])('not removable %j: note above the unchanged cancel control', (over, line) => {
    mount({ d: row({ removable: false, ...over }) });
    const note = screen.getByTestId('cancel-only-note');
    expect(note.textContent).toBe(line);
    const cancel = screen.getByTestId('cancel-open');
    expect(cancel.textContent).toBe('Cancel Tue 15 Dec');
    expect(note.compareDocumentPosition(cancel) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByTestId('remove-extra-open')).toBeNull();
  });

  it('tickets win over people; the note is not shown on a cancelled date', () => {
    expect(cancelOnlyText({ ticketsSold: 2, going: 5, guestList: 1 })).toBe('2 tickets sold on this date, so it can only be cancelled.');
    mount({ d: row({ removable: false, tickets_sold: 2 }), area: { nightCancelled: true } });
    expect(screen.queryByTestId('cancel-only-note')).toBeNull();
  });

  it('old server answer (removable undefined), a normal date, or no provider: today exactly', () => {
    for (const d of [row({ removable: undefined }), row({ added_by_hand: false }), row({ added_by_hand: undefined, removable: false, tickets_sold: 5 }), null]) {
      mount({ d });
      expect(screen.getByTestId('cancel-open').textContent).toBe('Cancel Tue 15 Dec');
      expect(screen.queryByTestId('remove-extra-open')).toBeNull();
      expect(screen.queryByTestId('cancel-only-note')).toBeNull();
      expect(document.body.textContent).not.toMatch(/Remove this date|can only be cancelled/);
      cleanup();
    }
  });
});

describe('helpers', () => {
  it('nextComingAfter: next after the removed date, else the last left, else nothing', () => {
    const c = [{ occurrence_date: '2026-12-08' }, { occurrence_date: '2026-12-18' }];
    expect(nextComingAfter(c, '2026-12-15')).toBe(c[1]);
    expect(nextComingAfter(c, '2026-12-20')).toBe(c[1]);
    expect(nextComingAfter(c, '2026-12-01')).toBe(c[0]);
    expect(nextComingAfter(c, undefined)).toBeUndefined();
    expect(nextComingAfter([], '2026-12-15')).toBeUndefined();
  });
  it('refusalText shows the text as it is; empty gets the fallback', () => {
    expect(refusalText('This date has already happened, so it can no longer be changed.')).toBe('This date has already happened, so it can no longer be changed.');
    expect(refusalText(null)).toBe('That did not work. Nothing has changed.');
    expect(refusalText('')).toBe('That did not work. Nothing has changed.');
  });
});
