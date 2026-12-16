// @vitest-environment jsdom
/** Checkout guest note x signinHint flag x bc_hint cookie x host x auth. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: vi.fn(), auth: { getSession: vi.fn() } } }));
const auth = vi.hoisted(() => ({ user: null as { id: string } | null }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: auth.user, authStatus: 'ready', retryAuth: () => {} }) }));
vi.mock('@/lib/seo', () => ({ useSeo: () => undefined }));
const fl = vi.hoisted(() => ({ signinHint: false }));
vi.mock('@/lib/featureFlags', async (orig) => ({ ...(await orig<Record<string, unknown>>()), flags: { ...(await orig<{ flags: object }>()).flags, ...fl, get signinHint() { return fl.signinHint; } } }));
const api = vi.hoisted(() => ({ fetchPublicTicketTypes: vi.fn(), postTicketCheckout: vi.fn() }));
vi.mock('../ticketCheckoutApi', async (orig) => ({ ...(await orig<typeof import('../ticketCheckoutApi')>()), ...api }));

import { buildSignInHref } from '@/lib/authRouting';
import { TicketsBlock } from '../TicketsBlock';

const OLD = 'You are not signed in, so your tickets come by email only. Sign in first to keep them in My tickets.';
const NEW = "Tickets bought here come by email and won't show in My tickets yet.";
const SUB = 'bachataluxlounge.bachatacalendar.co.uk';
const WWW = 'www.bachatacalendar.co.uk';
const type = { id: 't1', occurrenceId: null, name: 'GA', pricePence: 1200, status: 'on_sale', remaining: 30, salesOpenAt: null, salesCloseAt: null };

afterEach(() => {
  cleanup(); vi.unstubAllGlobals(); auth.user = null; fl.signinHint = false;
  document.cookie = 'bc_hint=; Path=/; Max-Age=0';
});

async function mount() {
  api.fetchPublicTicketTypes.mockResolvedValue([type]);
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/event/e1']}>
        <TicketsBlock seriesId="e1" occurrenceId="n1" organiserId="org1" now={new Date('2026-10-27T12:00:00Z')} origin="https://x.test" />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await screen.findByLabelText(/Email/);
}

const table = [
  { flag: true, hint: true, host: SUB, user: false, note: NEW, link: false },
  { flag: true, hint: false, host: SUB, user: false, note: OLD, link: true },
  { flag: false, hint: true, host: SUB, user: false, note: OLD, link: true },
  { flag: true, hint: true, host: WWW, user: false, note: OLD, link: true },
  { flag: true, hint: true, host: SUB, user: true, note: null, link: false },
] as const;

describe('tickets guest note x signinHint', () => {
  it.each(table)('flag=$flag hint=$hint host=$host user=$user', async (c) => {
    fl.signinHint = c.flag;
    auth.user = c.user ? { id: 'u1' } : null;
    vi.stubGlobal('location', { ...window.location, hostname: c.host, protocol: 'https:', pathname: '/', search: '' });
    if (c.hint) document.cookie = 'bc_hint=1';
    await mount();
    const note = screen.queryByTestId('tickets-guest-note');
    if (c.note === null) { expect(note).toBeNull(); return; }
    await vi.waitFor(() => expect(screen.getByTestId('tickets-guest-note').textContent).toContain(c.note.slice(0, 30)));
    expect(screen.getByTestId('tickets-guest-note').textContent).toContain(c.note);
    expect(!!screen.queryByRole('link', { name: 'Sign in' })).toBe(c.link);
  });
  it('subdomain sign-in link returns to the event', async () => {
    fl.signinHint = true;
    vi.stubGlobal('location', { ...window.location, hostname: SUB, protocol: 'https:', pathname: '/', search: '' });
    await mount();
    const href = screen.getByRole('link', { name: 'Sign in' }).getAttribute('href') ?? '';
    const q = new URLSearchParams(href.split('?')[1]);
    expect(href.startsWith('/auth?')).toBe(true);
    expect(q.get('returnTo')).toBe(`https://${SUB}/event/e1`);
  });
  it('flag off: sign-in link is today\'s buildSignInHref value', async () => {
    fl.signinHint = false;
    vi.stubGlobal('location', { ...window.location, hostname: SUB, protocol: 'https:', pathname: '/', search: '' });
    await mount();
    expect(screen.getByRole('link', { name: 'Sign in' }).getAttribute('href')).toBe(buildSignInHref('/event/e1'));
  });
});
