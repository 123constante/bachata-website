// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const h = vi.hoisted(() => ({ on: true, rows: [] as { key: string; label: string }[] }));
vi.mock('@/lib/featureFlags', async (orig) => ({ ...((await orig()) as object), flags: { get organiserMatchEventPage() { return h.on; } } }));
vi.mock('../../../shared/selfServeApi', async (orig) => ({ ...((await orig()) as object), fetchCancellationReasons: async () => h.rows }));
import { NightCancelArea, BackOnNote, shortDate, type CancelResult } from '../CancelNight';
import { NightCancelled } from '../NightCancelled';
import type { EventWorkspace } from '../../../events/eventModel';
import type { WorkspaceDate } from '../../../shared/seriesModel';

const ROWS = [{ key: 'v', label: 'Venue closed' }, { key: 'no_reason', label: 'No reason' }];
const ok: CancelResult = { ok: true, error: null };
type Over = Partial<React.ComponentProps<typeof NightCancelArea>>;
const area = (o: Over = {}) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <NightCancelArea cancelLabel="Cancel Fri 11 Dec" eventCancelled={false} nightCancelled={false} dateLong="Friday 11 December"
      onCancelNight={vi.fn(async () => ok)} onBringBack={vi.fn(async () => ok)} {...o} />
  </QueryClientProvider>);
beforeEach(() => { h.on = true; h.rows = ROWS; });
afterEach(cleanup);

describe('cancel sheets new look', () => {
  it('shortDate', () => {
    expect(shortDate('Cancel Fri 11 Dec', 'x')).toBe('Fri 11 Dec');
    expect(shortDate(undefined, 'Friday 11 December')).toBe('Fri 11 Dec');
  });
  it('one weekly date: saves No reason, no reason choice, no See buyers without a handler', async () => {
    const onCancelNight = vi.fn(async () => ok);
    area({ onCancelNight, soldCount: 12 });
    fireEvent.click(screen.getByTestId('cancel-open'));
    expect(screen.getByRole('dialog').getAttribute('aria-label')).toBe('Cancel Fri 11 Dec?');
    expect(screen.getByText('Dancers will see this date is cancelled.')).toBeTruthy();
    expect(screen.getByText('12 tickets sold.')).toBeTruthy();
    expect(screen.queryByTestId('cancel-buyers')).toBeNull();
    expect(screen.queryByRole('radio')).toBeNull();
    await waitFor(() => expect((screen.getByTestId('cancel-go') as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getByTestId('cancel-go'));
    await waitFor(() => expect(onCancelNight).toHaveBeenCalledWith('No reason'));
  });
  it('no sales: no sold line; See buyers shows only with sales and a handler', () => {
    const onSeeBuyers = vi.fn();
    const { unmount } = area({ soldCount: 0, onSeeBuyers });
    fireEvent.click(screen.getByTestId('cancel-open'));
    expect(screen.queryByTestId('cancel-sold')).toBeNull();
    expect(screen.queryByTestId('cancel-buyers')).toBeNull();
    unmount(); cleanup();
    area({ soldCount: 3, onSeeBuyers });
    fireEvent.click(screen.getByTestId('cancel-open'));
    fireEvent.click(screen.getByTestId('cancel-buyers'));
    expect(onSeeBuyers).toHaveBeenCalled();
  });
  it('no "No reason" row: button disabled with a line saying why', async () => {
    h.rows = [{ key: 'v', label: 'Venue closed' }];
    area();
    fireEvent.click(screen.getByTestId('cancel-open'));
    await waitFor(() => expect(screen.getByTestId('cancel-why-disabled').textContent).toContain('cannot be cancelled yet'));
    expect((screen.getByTestId('cancel-go') as HTMLButtonElement).disabled).toBe(true);
  });
  it('a failed save shows its error and the sheet stays; busy blocks a second tap', async () => {
    let done: (v: CancelResult) => void = () => undefined;
    const onCancelNight = vi.fn(() => new Promise<CancelResult>((r) => { done = r; }));
    area({ onCancelNight });
    fireEvent.click(screen.getByTestId('cancel-open'));
    await waitFor(() => expect((screen.getByTestId('cancel-go') as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getByTestId('cancel-go'));
    fireEvent.click(screen.getByTestId('cancel-go'));
    expect(onCancelNight).toHaveBeenCalledTimes(1);
    expect((screen.getByTestId('cancel-go') as HTMLButtonElement).disabled).toBe(true);
    done({ ok: false, error: 'Server said no' });
    await waitFor(() => expect(screen.getByTestId('cancel-error').textContent).toBe('Server said no'));
    expect(screen.getByRole('dialog')).toBeTruthy();
  });
  it('one-off: reason list, then confirm with Back; sends the picked reason', async () => {
    const onCancelNight = vi.fn(async () => ok);
    area({ oneOff: true, onCancelNight, dateLong: 'Saturday 19 December', soldCount: 12 });
    fireEvent.click(screen.getByTestId('cancel-open'));
    expect(screen.getByRole('dialog').getAttribute('aria-label')).toBe('Why is it off?');
    await waitFor(() => expect(screen.getAllByTestId('cancel-reason')).toHaveLength(2));
    fireEvent.click(screen.getByText('Venue closed'));
    expect(screen.getByRole('dialog').getAttribute('aria-label')).toBe('Cancel the event on Saturday 19 December?');
    expect(screen.getByText('Dancers will see:')).toBeTruthy();
    expect(screen.getByTestId('cancel-picked').textContent).toBe('Venue closed');
    fireEvent.click(screen.getByTestId('cancel-back'));
    expect(screen.getByRole('dialog').getAttribute('aria-label')).toBe('Why is it off?');
    expect(onCancelNight).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Venue closed'));
    fireEvent.click(screen.getByTestId('cancel-go'));
    await waitFor(() => expect(onCancelNight).toHaveBeenCalledWith('Venue closed'));
  });
  it('put back: one tap, then "Back on."; a failure is shown', async () => {
    const onBringBack = vi.fn(async (): Promise<CancelResult> => ({ ok: false, error: 'Nope' }));
    const { rerender } = area({ nightCancelled: true, nightReason: 'Venue closed', onBringBack });
    expect(screen.getByText('This date is cancelled.')).toBeTruthy();
    expect(await screen.findByText('Dancers see: Venue closed')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Put Fri 11 Dec back on' }));
    await waitFor(() => expect(screen.getByTestId('bring-error').textContent).toBe('Nope'));
    expect(screen.queryByTestId('v2-sheet')).toBeNull();
    onBringBack.mockResolvedValue(ok);
    fireEvent.click(screen.getByTestId('bring-open'));
    await waitFor(() => expect(onBringBack).toHaveBeenCalledTimes(2));
    rerender(<span />);
  });
  it('NightCancelled passes oneOff and See buyers through (flag on, one_off, tickets sold)', async () => {
    const onOpenTickets = vi.fn();
    const ws = { series: { format: 'one_off', lifecycle_status: 'live' } } as unknown as EventWorkspace;
    const date = { id: 'd1', occurrence_date: '2026-12-19', lifecycle_status: 'live' } as unknown as WorkspaceDate;
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <NightCancelled ws={ws} date={date} soldCount={12} onOpenTickets={onOpenTickets} onCancelNight={vi.fn(async () => ok)} onBringBack={vi.fn(async () => ok)} />
      </QueryClientProvider>);
    fireEvent.click(screen.getByTestId('cancel-open'));
    expect(screen.getByRole('dialog').getAttribute('aria-label')).toBe('Why is it off?');
    await waitFor(() => expect(screen.getAllByTestId('cancel-reason')).toHaveLength(2));
    fireEvent.click(screen.getByText('Venue closed'));
    fireEvent.click(screen.getByTestId('cancel-buyers'));
    expect(onOpenTickets).toHaveBeenCalled();
  });
  it('one-off "No reason" shows Cancelled alone but still sends the label', async () => {
    const onCancelNight = vi.fn(async () => ok);
    area({ oneOff: true, onCancelNight, dateLong: 'Saturday 19 December' });
    fireEvent.click(screen.getByTestId('cancel-open'));
    await waitFor(() => expect(screen.getAllByTestId('cancel-reason')).toHaveLength(2));
    fireEvent.click(screen.getByText('No reason'));
    expect(screen.getByText('Cancelled')).toBeTruthy();
    expect(screen.queryByTestId('cancel-picked')).toBeNull();
    fireEvent.click(screen.getByTestId('cancel-go'));
    await waitFor(() => expect(onCancelNight).toHaveBeenCalledWith('No reason'));
  });
  it('put back saved: tells the page (onPutBack); the area itself draws no "Back on."', async () => {
    const onPutBack = vi.fn();
    area({ nightCancelled: true, onPutBack });
    fireEvent.click(screen.getByTestId('bring-open'));
    await waitFor(() => expect(onPutBack).toHaveBeenCalledTimes(1));
    expect(screen.queryByText('Back on.')).toBeNull();
    cleanup();
    render(<BackOnNote />);
    expect(screen.getByText('Back on.')).toBeTruthy();
  });
  it('flag off keeps today: radios and the old words', () => {
    h.on = false;
    area();
    fireEvent.click(screen.getByTestId('cancel-open'));
    expect(screen.getByLabelText('Venue not available')).toBeTruthy();
    expect(screen.queryByText('Yes, cancel it')).toBeNull();
  });
  it('Dancers see line: hidden for No reason and while loading, shown for a real reason', async () => {
    area({ nightCancelled: true, nightReason: 'Venue closed' });
    expect(screen.queryByText('Dancers see: Venue closed')).toBeNull();
    expect(await screen.findByText('Dancers see: Venue closed')).toBeTruthy();
    cleanup();
    area({ nightCancelled: true, nightReason: 'No reason' });
    await waitFor(() => expect(screen.getByTestId('cancel-area')).toBeTruthy());
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByText(/Dancers see/)).toBeNull();
  });
});
