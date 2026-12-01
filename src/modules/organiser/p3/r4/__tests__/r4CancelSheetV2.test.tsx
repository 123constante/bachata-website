// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('../../screens/CancelEventSheet', async (orig) => {
  const real = await orig<typeof import('../../screens/CancelEventSheet')>();
  return { ...real, useCancelReasons: () => ({ isPending: false, isError: false, data: [{ key: 'a', label: 'Venue problem' }, { key: 'b', label: 'Not enough people' }], refetch: vi.fn() }) };
});
vi.mock('../../onboarding/gate', () => ({ useGatedCopy: () => () => null }));
import { R4CancelSheetV2 } from '../R4CancelSheetV2';

afterEach(cleanup);
const PLAN = { dateId: 'd1', day: 'Thursday 10 December' };
const mount = (over: Partial<{ sold: number | null; send: ReturnType<typeof vi.fn>; onClose: () => void; onDone: () => void }> = {}) => {
  const send = over.send ?? vi.fn().mockResolvedValue({ data: {}, new_version: 4 });
  const onClose = over.onClose ?? vi.fn();
  const onDone = over.onDone ?? vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <R4CancelSheetV2 name="Friday Social" plan={PLAN} sold={over.sold === undefined ? 3 : over.sold} send={send as never} onDone={onDone as never} onClose={onClose} />
    </QueryClientProvider>,
  );
  return { send, onClose, onDone };
};

describe('R4CancelSheetV2', () => {
  it('sold line: plural', () => {
    mount({ sold: 3 });
    expect(screen.getByTestId('r4-cancel-sold').textContent).toBe('3 people have tickets.');
  });
  it('sold line: singular', () => {
    mount({ sold: 1 });
    expect(screen.getByTestId('r4-cancel-sold').textContent).toBe('1 person has a ticket.');
  });
  it.each([[null], [0]])('sold %s: no sold line', (sold) => {
    mount({ sold });
    expect(screen.queryByTestId('r4-cancel-sold')).toBeNull();
  });
  it('never promises a refund or a message (cancel does neither)', () => {
    mount({ sold: 3 });
    expect(screen.getByTestId('r4-cancel').textContent).not.toMatch(/refund|told|notif|email|message/i);
  });
  it('Keep the night closes the sheet and sends nothing', () => {
    const { onClose, send } = mount();
    fireEvent.click(screen.getByTestId('r4-cancel-keep'));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(send).not.toHaveBeenCalled();
  });
  it('Cancel is disabled until a reason is picked, then sends the go command once', async () => {
    const { send, onDone } = mount();
    const go = screen.getByTestId('r4-cancel-go') as HTMLButtonElement;
    expect(go.disabled).toBe(true);
    expect(screen.getByTestId('r4-cancel-help').textContent).toBe('Pick a reason first.');
    fireEvent.click(screen.getByRole('button', { name: 'Venue problem' }));
    expect(go.disabled).toBe(false);
    fireEvent.click(go);
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(send).toHaveBeenCalledTimes(1);
  });
});
