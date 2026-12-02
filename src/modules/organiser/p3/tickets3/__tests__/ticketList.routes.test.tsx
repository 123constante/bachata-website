// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom';
import type { ReactNode } from 'react';

const h = vi.hoisted(() => ({ rpc: vi.fn(), fl: {} as Record<string, boolean> }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const actual = await orig<{ flags: Record<string, unknown> }>();
  return { ...actual, flags: new Proxy(actual.flags, { get: (t, k: string) => (k in h.fl ? h.fl[k] : t[k]) }) };
});
const q: Record<string, unknown> = {};
Object.assign(q, {
  select: () => q, eq: () => q, order: () => q, range: async () => ({
    data: [{ id: 't1', event_series_id: 's1', occurrence_id: null, name: 'General', price_pence: 3000, capacity: 50, reserved: 0, sales_open_at: null, sales_close_at: null, status: 'on_sale', manual_sold_out: false },
    { id: 't9', event_series_id: 's1', occurrence_id: null, name: 'Removed one', price_pence: 1000, capacity: 10, reserved: 0, sales_open_at: null, sales_close_at: null, status: 'closed', manual_sold_out: false }],
    error: null,
  }),
});
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: (...a: unknown[]) => h.rpc(...a), from: () => q, auth: {} } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'me', email: 'me@x.example' }, signOut: vi.fn() }) }));
vi.mock('@/components/auth/AuthGuard', () => ({ AuthGuard: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock('@/hooks/useNoindexMeta', () => ({ useNoindexMeta: () => undefined }));
vi.mock('../../r4/R4Shell', () => ({ R4Shell: () => <Outlet /> }));
const ws = { series: { id: 's1', name: 'Ritmo Fridays', lifecycle_status: 'live', version: 1, default_ticket_url: null }, dates: [], organiserIds: ['org-1'] };
vi.mock('../../screens/EventPage', async (orig) => ({
  ...(await orig<object>()),
  WorkspaceGate: ({ children }: { children: (w: unknown, p: string | null) => ReactNode }) => <>{children(ws, null)}</>,
}));

import P3Routes from '../../shell/P3Routes';
import { P3_BASE } from '../../shell/paths';

function at(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[path]}><Routes><Route path={`${P3_BASE}/*`} element={<P3Routes />} /></Routes></MemoryRouter></QueryClientProvider>);
}
const PATH = `${P3_BASE}/events/s1/tickets`;

beforeEach(() => {
  h.fl = { organiserP3: true, organiserSelfServe: true, organiserEditorV2: true, ticketEditorV3: false };
  // the sales summary a manager would get: counts only, no pence
  h.rpc.mockReset().mockImplementation(async (fn: string) => {
    if (fn === 'ticket_sales_summary_v2') return { data: { ok: true, money_visible: false, ticket_types: [{ id: 't1', event_series_id: 's1', name: 'General', status: 'on_sale', price_pence: 3000, capacity: 50, reserved_count: 7, tickets_sold: 7, orders_paid: 3, gross_pence: 21000 }] }, error: null };
    return { data: null, error: null };
  });
});
afterEach(cleanup);

describe('tickets route and the ticketEditorV3 switch', () => {
  it('switch off: the route is TicketsV2 (its title), not the new list', async () => {
    at(PATH);
    expect((await screen.findByTestId('tk-title')).textContent).toBe('Tickets');
    expect(screen.queryByTestId('tix3-page')).toBeNull();
  });
  it('switch on, manager: the new list shows counts, no money', async () => {
    h.fl.ticketEditorV3 = true;
    at(PATH);
    expect(await screen.findByTestId('tix3-page')).toBeTruthy();
    await waitFor(() => expect(screen.getByTestId('tix3-line-t1')).toBeTruthy());
    expect(screen.queryByTestId('tk-title')).toBeNull();
    expect(screen.getByTestId('tix3-line-t1').textContent).toContain('7 of 50 sold');
    expect(document.body.textContent).not.toMatch(/revenue|earned|gross/i);
    const asked = h.rpc.mock.calls.filter((c) => c[0] === 'ticket_sales_summary_v2').length;
    expect(asked).toBeGreaterThan(0);
  });
  it('switch on: a closed (removed) ticket is not listed', async () => {
    h.fl.ticketEditorV3 = true;
    at(PATH);
    await waitFor(() => expect(screen.getByTestId('tix3-card-t1')).toBeTruthy());
    expect(screen.queryByTestId('tix3-card-t9')).toBeNull();
  });
  it('switch on: tickets/new renders the editor, not Coming soon', async () => {
    h.fl.ticketEditorV3 = true;
    at(`${PATH}/new`);
    expect(await screen.findByTestId('tix3-editor')).toBeTruthy();
    expect((await screen.findByTestId('tix3-title')).textContent).toBe('New ticket');
    expect(screen.queryByTestId('tix3-soon')).toBeNull();
  });
  it('switch on: an unknown ticket id says it no longer exists', async () => {
    h.fl.ticketEditorV3 = true;
    at(`${PATH}/nope`);
    expect((await screen.findByTestId('tix3-missing')).textContent).toMatch(/no longer exists/);
  });
});
