// @vitest-environment jsdom
// B81: a failed Stripe, ticket types or night price read is not "Loading" for ever, nor a Publish that only closes.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';
import type { EventWorkspace } from '../../../events/eventModel';

const h = vi.hoisted(() => ({ stripe: vi.fn(), types: vi.fn(), night: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: vi.fn(), from: vi.fn() } }));
vi.mock('../../../tickets/ticketsApi', async (orig) => ({
  ...(await orig<typeof import('../../../tickets/ticketsApi')>()),
  fetchStripeAccount: h.stripe,
  fetchSeriesTypes: h.types,
  fetchSalesSummary: vi.fn(async () => ({ ok: true, types: [] })),
  fetchNightPrices: h.night,
}));
import { NightPriceSheet } from '../PriceSheet';
import { useSeriesTypes } from '../../tickets/data';
import { ticketKeys } from '../../../tickets/ticketsApi';

const date = { id: 'n1', occurrence_date: '2026-11-26', lifecycle_status: 'scheduled', has_override: false, override_keys: [] as string[], session_overrides_count: 0, added_sessions_count: 0, version: 3 };
const ws = { series: { id: 's1', version: 7, format: 'recurring', name: 'Thursdays', default_ticket_url: null, passes: null }, organiserIds: ['o1'], dates: [date] } as unknown as EventWorkspace;
const connected = { charges_enabled: true, payouts_enabled: true, details_submitted: true };
const type = { id: 't1', name: 't1', status: 'on_sale', pricePence: 1000, capacity: 10, occurrenceId: null };
const prices = { ok: true, reason: null, nightOpen: true, tickets: [{ ticketTypeId: 't1', name: 't1', usualPence: 1000, nightPence: null, canChange: true }] };

const sheet = () => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, retryDelay: 1 } } })}><MemoryRouter>
    <NightPriceSheet ws={ws} date={date as never} detail={undefined} weekly long="Thursday 26 November" day="Thursday" dateWords="Thu 26 Nov"
      oneOff={false} changed={false} onSave={vi.fn()} onBack={vi.fn()} onGoTickets={vi.fn()} onLink={vi.fn()} onClose={vi.fn()} />
  </MemoryRouter></QueryClientProvider>);
const field = () => screen.getByLabelText(/t1/) as HTMLInputElement;

beforeEach(() => {
  h.stripe.mockReset().mockResolvedValue(connected);
  h.types.mockReset().mockResolvedValue([type]);
  h.night.mockReset().mockResolvedValue(prices);
});
afterEach(() => { cleanup(); onlineManager.setOnline(true); });

describe('price sheet, a failed read', () => {
  for (const [name, read] of [['Stripe state', h.stripe], ['ticket types', h.types], ['night prices', h.night]] as const) {
    it(`${name}: says so, Try again reads once more and the fields come back`, async () => {
      read.mockRejectedValueOnce(new Error('down'));
      if (read === h.night) read.mockRejectedValueOnce(new Error('down')); // this read retries once on its own
      sheet();
      expect(await screen.findByTestId('price-failed', undefined, { timeout: 3000 })).toBeTruthy();
      expect(screen.queryByTestId('price-loading')).toBeNull();
      expect(screen.queryByTestId('price-done')).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
      await waitFor(() => expect(field().readOnly).toBe(false));
      expect(screen.queryByTestId('price-failed')).toBeNull();
    });
  }
  it('night prices answer ok:false: the failure with Try again, no Publish or Done', async () => {
    h.night.mockResolvedValueOnce({ ok: false, reason: 'x', nightOpen: false, tickets: [] });
    sheet();
    expect(await screen.findByTestId('price-failed')).toBeTruthy();
    expect(screen.queryByTestId('price-done')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(field().readOnly).toBe(false));
  });
  it('ticket types held, the sales summary paused offline: failed, not loading; back online it carries on', async () => {
    const client = new QueryClient();
    client.setQueryData(ticketKeys.types('o1', 's1'), [type]);
    onlineManager.setOnline(false);
    const { result } = renderHook(() => useSeriesTypes('o1', 's1', false), { wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider> });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect([result.current.isPending, result.current.isLoading]).toEqual([false, false]);
    onlineManager.setOnline(true);
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.isError).toBe(false);
  });
  it('no signal: a paused read says so, never "Loading"', async () => {
    onlineManager.setOnline(false);
    sheet();
    expect(await screen.findByTestId('price-failed')).toBeTruthy();
    expect(screen.queryByTestId('price-loading')).toBeNull();
  });
});
