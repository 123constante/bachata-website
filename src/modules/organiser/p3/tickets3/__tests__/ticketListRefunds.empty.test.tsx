// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// P468 r2: TicketListRefunds draws `empty` (the list's invite line) only when it has answered with no rows.
const h = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: (...a: unknown[]) => h.rpc(...a), auth: {} } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'me' } }) }));
import { TicketListRefunds } from '../TicketListRefunds';
import { withBatches } from '../../../../../../tests/helpers/batchRpcFake';

/** Prod shape of organiser_night_refund_summary_v1. */
const OK = (orders: number) => ({ ok: true, night_cancelled: true, orders_to_refund: orders, pence_to_refund: orders * 1000, free_orders_to_end: 0, orders: [] });
const answers: Record<string, () => Promise<unknown>> = {
  none: async () => ({ data: OK(0), error: null }),
  manager: async () => ({ data: { ok: false, reason: 'not_allowed' }, error: null }),
  loading: () => new Promise(() => {}),
  rows: async () => ({ data: OK(2), error: null }),
  error: async () => ({ data: null, error: new Error('x') }),
};
function draw(kind: keyof typeof answers) {
  h.rpc.mockReset().mockImplementation(withBatches(answers[kind]));
  const client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
  render(<QueryClientProvider client={client}>
    <TicketListRefunds seriesId="s1" nights={[{ occurrenceId: 'c1', date: '2026-12-19' }]} today="2026-12-14" onOpen={() => {}} empty={<p data-testid="empty-stub" />} />
  </QueryClientProvider>);
}
afterEach(cleanup);

describe('TicketListRefunds empty (P468 r2)', () => {
  it.each(['none', 'manager'] as const)('%s: answered with no rows shows empty', async (kind) => {
    draw(kind);
    expect(await screen.findByTestId('empty-stub')).toBeTruthy();
    expect(screen.queryByTestId('tix3-refunds')).toBeNull();
  });
  it('loading: draws nothing', async () => {
    draw('loading');
    await waitFor(() => expect(h.rpc).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByTestId('empty-stub')).toBeNull();
    expect(screen.queryByTestId('tix3-refunds')).toBeNull();
  });
  it('orders to refund: rows, no empty', async () => {
    draw('rows');
    expect(await screen.findByTestId('tix3-refund-open-c1')).toBeTruthy();
    expect(screen.queryByTestId('empty-stub')).toBeNull();
  });
  it('read error: error line, no empty', async () => {
    draw('error');
    expect(await screen.findByTestId('tix3-refunds-error', {}, { timeout: 3000 })).toBeTruthy();
    expect(screen.queryByTestId('empty-stub')).toBeNull();
  });
});
