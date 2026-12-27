// @vitest-environment jsdom
// The course cancel sheet's extra-class line, and the server's words after a bring back.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';

const net = vi.hoisted(() => ({ rpc: vi.fn(), wide: true }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: (...a: unknown[]) => net.rpc(...a) } }));
vi.mock('../../screens/CancelEventSheet', () => ({ useCancelReasons: () => ({ data: [{ key: 'v', label: 'Venue not available' }, { key: 'no_reason', label: 'No reason' }] }) }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchEventPage' ? net.wide : t[k as string]) }) };
});
import { NightCancelArea } from '../CancelNight';

const onCancel = vi.fn(async () => ({ ok: true, error: null }));
const open = () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <NightCancelArea courseDateId="o1" cancelLabel="Cancel Tue 2 Mar" eventCancelled={false} nightCancelled={false} dateLong="Tuesday 2 March"
        onCancelNight={onCancel} onBringBack={onCancel} />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByTestId('cancel-open'));
};
const off = () => (screen.getByTestId('cancel-go') as HTMLButtonElement).disabled;
const line = () => screen.queryByTestId('cancel-extra')?.textContent;
const FAILED = 'We could not check whether an extra class will be added.';

beforeEach(() => { net.rpc.mockReset(); onCancel.mockClear(); });
afterEach(() => { cleanup(); onlineManager.setOnline(true); });

describe.each([['new sheet', true], ['old sheet', false]])('extra-class line, %s', (_name, wide) => {
  beforeEach(() => { net.wide = wide; });
  it('loading: says so and Cancel cannot be tapped', () => {
    net.rpc.mockReturnValue(new Promise(() => {}));
    open();
    expect(line()).toBe('Checking the extra class\u2026');
    expect(off()).toBe(true);
    fireEvent.click(screen.getByTestId('cancel-go'));
    expect(onCancel).not.toHaveBeenCalled();
  });
  it('shown: names the date', async () => {
    net.rpc.mockResolvedValue({ data: { is_course: true, extra_date: '2027-04-06' }, error: null });
    open();
    await waitFor(() => expect(line()).toBe('An extra class will be added on Tuesday 6 April.'));
    expect(off()).toBe(false);
  });
  it('failed: says it could not check and does not block', async () => {
    net.rpc.mockResolvedValue({ data: null, error: new Error('no') });
    open();
    await waitFor(() => expect(line()).toBe(FAILED));
    expect(off()).toBe(false);
  });
  it('no signal: asks anyway, says it could not check and does not block', async () => {
    onlineManager.setOnline(false);
    net.rpc.mockRejectedValue(new TypeError('Failed to fetch'));
    open();
    await waitFor(() => expect(line()).toBe(FAILED));
    expect(off()).toBe(false);
  });
});
