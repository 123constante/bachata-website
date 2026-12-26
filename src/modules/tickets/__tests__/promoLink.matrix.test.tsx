// @vitest-environment jsdom
/** hunt wave 3, B37: a promoter's ?code= link fills the code box on BOTH ticket screens, and is applied only by a tap. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) }, rpc } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: null, authStatus: 'signed_out' }) }));
const api = vi.hoisted(() => ({ fetchPublicTicketTypes: vi.fn() }));
vi.mock('../ticketCheckoutApi', async (orig) => ({ ...(await orig<typeof import('../ticketCheckoutApi')>()), ...api }));

import { TicketPickerB1 } from '../TicketPickerB1';
import { TicketsBlock } from '../TicketsBlock';
import type { PublicTicketType } from '../ticketCheckoutModel';

const NOW = new Date('2026-11-04T12:00:00Z');
const TYPE: PublicTicketType = { id: 'a', occurrenceId: null, name: 'Party', pricePence: 1200, status: 'on_sale', remaining: 30, salesOpenAt: null, salesCloseAt: null };

beforeEach(() => { sessionStorage.clear(); rpc.mockReset(); api.fetchPublicTicketTypes.mockResolvedValue([TYPE]); });
afterEach(cleanup);

describe.each(['live picker', 'classic block'] as const)('%s', (which) => {
  const mount = (search: string) => render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[`/event/e1${search}`]}>
        {which === 'live picker'
          ? <TicketPickerB1 seriesId="e1" occurrenceId={null} title="Coco" dateLine={null} onClose={() => {}} now={NOW} />
          : <TicketsBlock seriesId="e1" occurrenceId={null} organiserId="o1" now={NOW} origin="https://bachatacalendar.co.uk" />}
      </MemoryRouter>
    </QueryClientProvider>,
  );
  /** The picker shows the box once a ticket is picked or at once; either way it is the one Promo field. */
  const box = async () => {
    await screen.findByText('Party');
    return screen.getByRole('textbox', { name: /promo code/i }) as HTMLInputElement;
  };
  it.each([['?code=SUMMER10', 'SUMMER10'], ['?occurrenceId=n1&code=summer10', 'SUMMER10'], ['?tickets=cancelled&code=SUMMER10', 'SUMMER10'], ['', '']])('%s fills %s', async (search, want) => {
    mount(search);
    await waitFor(async () => expect((await box()).value).toBe(want));
    expect(rpc).not.toHaveBeenCalled();
  });
  it('the person can still change it', async () => {
    mount('?code=SUMMER10');
    fireEvent.change(await box(), { target: { value: 'OTHER' } });
    expect((await box()).value).toBe('OTHER');
  });
});
