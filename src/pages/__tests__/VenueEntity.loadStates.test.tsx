// @vitest-environment jsdom
// Real fetchPublicVenue on purpose: only supabase.rpc is faked, so a swallowed
// error in the service shows up here.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { renderToString } from 'react-dom/server';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

type Reply = { data: unknown; error: unknown };
const h = vi.hoisted(() => ({
  venue: (async () => ({ data: null, error: null })) as () => Promise<Reply>,
  events: (async () => ({ data: [], error: null })) as () => Promise<Reply>,
}));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock('@/lib/seo', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/seo')>()),
  useSeo: () => {},
  useEntitySlugOrId: (raw: string) => ({ id: raw, slug: null, arrivedViaUuid: false }),
  useCanonicalReplaceState: () => {},
}));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc: vi.fn((fn: string) => (fn === 'get_public_venue_by_venues_id' ? h.venue() : h.events())) },
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: null }) }));

import VenueEntity from '@/pages/VenueEntity';

const VENUE = {
  id: 'v1', slug: 'v1', name: 'Salle Test', address: '12 Rue X', postcode: null, city_name: 'Paris', country: 'France',
  opening_hours: { monday: { open: '18:00', close: '23:00' } },
};
const ok = (data: unknown) => async (): Promise<Reply> => ({ data, error: null });
const boom = async (): Promise<Reply> => ({ data: null, error: { message: 'boom' } });
const ONE_OFF = '11111111-2222-3333-4444-555555555555';
const night = (i: number) => ({
  event_id: i === 0 ? ONE_OFF : 'weekly', occurrence_id: `o${i}`,
  instance_start: '2026-11-01T20:00:00Z', name: `Night ${i}`, poster_url: null, type: null,
});
const nights = (n: number) => Array.from({ length: n }, (_, i) => night(i));
const SENTENCE = /No upcoming events listed/;
const retry = () => screen.getByRole('button', { name: 'Try again' });

const client = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const tree = (qc: QueryClient, search = '') => (
  <QueryClientProvider client={qc}>
    <MemoryRouter initialEntries={['/venue-entity/v1' + search]}>
      <Routes><Route path="/venue-entity/:id" element={<VenueEntity />} /></Routes>
    </MemoryRouter>
  </QueryClientProvider>
);
const show = (search = '', qc = client()) => { render(tree(qc, search)); return qc; };

beforeEach(() => { h.venue = ok(VENUE); h.events = ok([]); });
afterEach(cleanup);

describe('venue read', () => {
  it('failed: Try again, not "not found"; the tap loads the venue', async () => {
    h.venue = boom;
    show();
    await screen.findByRole('button', { name: 'Try again' });
    expect(screen.queryByText('Venue not found')).toBeNull();
    h.venue = ok(VENUE);
    fireEvent.click(retry());
    await screen.findByRole('heading', { level: 1, name: /Salle Test/ });
  });

  it('a successful null still says not found', async () => {
    h.venue = ok(null);
    show();
    await screen.findByText('Venue not found');
  });

  it('a failed refetch keeps the venue already held', async () => {
    const qc = show();
    await screen.findByRole('heading', { level: 1, name: /Salle Test/ });
    h.venue = boom;
    await qc.refetchQueries({ queryKey: ['public-venue', 'v1'] });
    expect(qc.getQueryState(['public-venue', 'v1'])?.status).toBe('error');
    await waitFor(() => expect(screen.getByRole('heading', { level: 1, name: /Salle Test/ })).toBeTruthy());
    expect(screen.queryByText('Venue not found')).toBeNull();
  });
});

describe('report problem link', () => {
  const link = () => screen.queryByTestId('report-problem');

  it('found venue: shows it, pointing at WhatsApp with the page address', async () => {
    show();
    await screen.findByRole('heading', { level: 1, name: /Salle Test/ });
    const href = link()?.getAttribute('href') ?? '';
    expect(href).toContain('https://wa.me/');
    expect(decodeURIComponent(href)).toContain(window.location.href);
  });

  it('not found: no link', async () => {
    h.venue = ok(null);
    show();
    await screen.findByText('Venue not found');
    expect(link()).toBeNull();
  });

  it('loading: no link', () => {
    h.venue = () => new Promise<Reply>(() => {});
    show();
    expect(link()).toBeNull();
  });
});

describe('events read', () => {
  it('failed: no false sentence, Try again; the tap loads the rows', async () => {
    h.events = boom;
    show();
    await screen.findByText(/Couldn.t load what.s on/);
    expect(screen.queryByText(SENTENCE)).toBeNull();
    h.events = ok(nights(2));
    fireEvent.click(retry());
    await screen.findByText('Night 1');
  });

  it('pending: no sentence', async () => {
    h.events = () => new Promise<Reply>(() => {});
    show();
    await screen.findByRole('heading', { level: 1, name: /Salle Test/ });
    expect(screen.queryByText(SENTENCE)).toBeNull();
    expect(screen.getByTestId('whats-on-loading')).toBeTruthy();
  });

  it('server render: skeleton, no sentence', () => {
    const qc = client();
    qc.setQueryData(['public-venue', 'v1'], VENUE);
    const html = renderToString(tree(qc));
    expect(html).toContain('Salle Test');
    expect(html).not.toMatch(SENTENCE);
    expect(html).toContain('whats-on-loading');
  });

  it('loaded with 0 rows: the sentence shows', async () => {
    show();
    await screen.findByText(SENTENCE);
  });

  it('?from= the only event: no sentence', async () => {
    h.events = ok([night(0)]);
    const qc = show(`?from=event:${ONE_OFF}`);
    await waitFor(() => expect(qc.getQueriesData({ queryKey: ['venue-upcoming-events'] }).some(([, d]) => d)).toBe(true));
    await act(() => new Promise((r) => setTimeout(r, 30))); // let the data render
    expect(screen.queryByTestId('whats-on-loading')).toBeNull();
    expect(screen.queryByText(SENTENCE)).toBeNull();
  });

  it.each([13, 40])('%i dates: See all shows every one', async (n) => {
    h.events = ok(nights(n));
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'See all events at Salle Test' }));
    expect(screen.getAllByRole('link', { name: /Night/ })).toHaveLength(n);
  });
});
