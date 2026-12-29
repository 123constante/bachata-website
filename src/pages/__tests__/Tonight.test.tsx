// @vitest-environment jsdom
/** The Tonight page: cards open, the city named is the city asked for, and
 *  "No events tonight" is only said when the server said so. */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  get: vi.fn(),
  city: null as string | null,
  coords: null as { lat: number; lng: number } | null,
}));

vi.mock('@/integrations/supabase/eventRpcs', () => ({ getCalendarEvents: h.get }));
vi.mock('@/contexts/CityContext', () => ({ useCity: () => ({ citySlug: h.city }) }));
vi.mock('@/hooks/useGeolocation', () => ({
  useGeolocation: () => ({
    status: h.coords ? 'granted' : 'idle', reason: null, coords: h.coords, request: vi.fn(), clear: vi.fn(),
  }),
}));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
vi.mock('@/components/seo/LiveEventsSection', () => ({ default: () => null }));
vi.mock('@/components/listing/EmptyCityNote', () => ({ default: () => <div>empty city note</div> }));
vi.mock('@/lib/listImpressions', () => ({ useListImpressions: () => () => undefined }));
vi.mock('@/lib/seo', () => ({ useSeo: () => undefined, buildSeoForRoute: () => ({}) }));

import Tonight from '@/pages/Tonight';

// 21:00 in London on 2027-01-15 (GMT).
const NOW = new Date('2027-01-15T21:00:00Z');

const row = (o: Record<string, unknown> = {}) => ({
  event_id: 'e1', occurrence_id: 'o1', slug: 'mambo', name: 'Mambo Night', location: 'Studio',
  instance_date: '2027-01-15', city_slug: 'london-gb', city_timezone: 'Europe/London',
  format: 'recurring', type: 'standard', is_cancelled: false,
  occurrence_starts_at: '2027-01-15 20:00:00+00', occurrence_ends_at: '2027-01-15 23:30:00+00',
  key_times: { party: { start: '20:00', end: '23:30' } }, meta_data: null, photo_url: [],
  venue_lat: 51.5, venue_lng: -0.1, ...o,
});

const show = (path = '/tonight') =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/tonight" element={<Tonight />} />
          <Route path="/city/:slug/tonight" element={<Tonight />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

const emptyText = () => screen.queryByText('No events tonight');

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  h.get.mockReset().mockResolvedValue([row()]);
  h.city = 'london-gb';
  h.coords = null;
});
afterEach(() => {
  cleanup();
  onlineManager.setOnline(true);
  vi.useRealTimers();
});

describe('B1: every card is a real link', () => {
  it.each(['/tonight', '/city/london-gb/tonight'])('%s', async (path) => {
    h.get.mockResolvedValue([
      row({ name: 'Clean', slug: 'mambo', occurrence_id: 'o1', event_id: 'e1' }),
      row({ name: 'Dirty', slug: 'mambo-night', occurrence_id: 'o2', event_id: 'e2' }),
      row({ name: 'Bare', slug: null, occurrence_id: 'o3', event_id: 'e3' }),
    ]);
    show(path);
    const link = (name: string) => screen.findByRole('link', { name: `Open ${name}` });
    expect((await link('Clean')).getAttribute('href')).toBe('https://mambo.bachatacalendar.co.uk/?occurrenceId=o1');
    expect((await link('Dirty')).getAttribute('href')).toBe('/event/mambo-night?occurrenceId=o2');
    expect((await link('Bare')).getAttribute('href')).toBe('/event/e3?occurrenceId=o3');
  });
});

describe('B2: the city named is the city asked for (reload / Back included)', () => {
  it.each([
    { label: 'URL city', path: '/city/bristol-gb/tonight', stored: null, sent: 'bristol-gb', name: 'Bristol' },
    { label: 'stored city', path: '/tonight', stored: 'bristol-gb', sent: 'bristol-gb', name: 'Bristol' },
    { label: 'neither', path: '/tonight', stored: null, sent: 'london-gb', name: 'London' },
    { label: 'URL differs from stored', path: '/city/bristol-gb/tonight', stored: 'london-gb', sent: 'bristol-gb', name: 'Bristol' },
  ])('$label', async ({ path, stored, sent, name }) => {
    h.city = stored;
    h.get.mockResolvedValue([]);
    show(path);
    await waitFor(() => expect(h.get).toHaveBeenCalled());
    expect(h.get.mock.calls[0][0].city_slug_param).toBe(sent);
    expect(screen.getByText(new RegExp(`dancers in ${name} tonight`))).toBeTruthy();
  });
});

describe('B3: pending, offline, failed and empty are four states', () => {
  it('pending shows the skeleton, not the empty state', () => {
    h.get.mockReturnValue(new Promise(() => {}));
    show();
    expect(screen.getByRole('status', { name: 'Loading' })).toBeTruthy();
    expect(emptyText()).toBeNull();
  });
  it('no signal shows No signal with Try again', async () => {
    onlineManager.setOnline(false);
    show();
    expect(await screen.findByText('No signal')).toBeTruthy();
    expect(screen.getByRole('button', { name: /try again/i })).toBeTruthy();
    expect(emptyText()).toBeNull();
  });
  it('a failed read shows Try again, which refetches', async () => {
    h.get.mockRejectedValueOnce(new Error('boom'));
    show();
    fireEvent.click(await screen.findByRole('button', { name: /try again/i }));
    expect(await screen.findByRole('link', { name: 'Open Mambo Night' })).toBeTruthy();
    expect(h.get).toHaveBeenCalledTimes(2);
    expect(emptyText()).toBeNull();
  });
  it('a successful empty reply shows the empty state', async () => {
    h.get.mockResolvedValue([]);
    show();
    expect(await screen.findByText('No events tonight')).toBeTruthy();
  });
  it('a failed refetch keeps the rows', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter><Tonight /></MemoryRouter>
      </QueryClientProvider>,
    );
    await screen.findByRole('link', { name: 'Open Mambo Night' });
    h.get.mockRejectedValue(new Error('boom'));
    await client.refetchQueries();
    expect(h.get).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('link', { name: 'Open Mambo Night' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /try again/i })).toBeNull();
  });
});

describe('B6: festivals in another city are left off', () => {
  it('keeps a local party and a London festival, drops a Birmingham one', async () => {
    h.get.mockResolvedValue([
      row({ name: 'Local party', occurrence_id: 'a' }),
      row({ name: 'London fest', occurrence_id: 'b', format: 'festival', type: 'festival' }),
      row({ name: 'Brum fest', occurrence_id: 'c', format: 'festival', type: 'festival', city_slug: 'birmingham-gb' }),
    ]);
    show();
    expect(await screen.findByRole('link', { name: 'Open Local party' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Open London fest' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Open Brum fest' })).toBeNull();
  });
});

describe('B8: the night that started yesterday', () => {
  it('asks for yesterday and today, and lists a party still running', async () => {
    vi.setSystemTime(new Date('2027-01-16T00:30:00Z'));
    h.get.mockResolvedValue([row({
      name: 'Late one', instance_date: '2027-01-15',
      occurrence_starts_at: '2027-01-15 21:00:00+00', occurrence_ends_at: '2027-01-16 03:00:00+00',
    })]);
    show();
    expect(await screen.findByRole('link', { name: 'Open Late one' })).toBeTruthy();
    expect(h.get.mock.calls[0][0]).toMatchObject({
      range_start: '2027-01-15T00:00:00.000Z', range_end: '2027-01-17T00:00:00.000Z',
    });
    expect(screen.getByText('On now')).toBeTruthy();
  });
});

describe('B11: Nearest tonight skips what you cannot go to', () => {
  const rows = (second: boolean) => [
    row({ name: 'Close but off', occurrence_id: 'a', is_cancelled: true, venue_lat: 51.5, venue_lng: -0.1 }),
    row({ name: 'Next one', occurrence_id: 'b', event_id: 'e2', is_cancelled: second, venue_lat: 51.6, venue_lng: -0.1 }),
  ];
  it('names the next night', async () => {
    h.coords = { lat: 51.5, lng: -0.1 };
    h.get.mockResolvedValue(rows(false));
    show();
    expect(await screen.findByTestId('tonight-nearest-summary')).toBeTruthy();
    expect(screen.getByTestId('tonight-nearest-summary').textContent).toContain('Next one');
  });
  it('shows no line when all are cancelled', async () => {
    h.coords = { lat: 51.5, lng: -0.1 };
    h.get.mockResolvedValue(rows(true));
    show();
    await screen.findByRole('link', { name: 'Open Next one' });
    expect(screen.queryByTestId('tonight-nearest-summary')).toBeNull();
  });
});

describe('Tonight course lines', () => {
  it('shows them on a course row and nowhere else', async () => {
    h.get.mockResolvedValue([
      row({ meta_data: { course: { class_no: 3, class_count: 6, first_date: '2027-01-01', join_state: 'open' } } }),
      row({ event_id: 'e2', occurrence_id: 'o2', name: 'Plain Party', meta_data: {} }),
    ]);
    show();
    await waitFor(() => expect(screen.getByText('Plain Party')).toBeTruthy());
    expect(screen.getByText('Course \u00b7 class 3 of 6')).toBeTruthy();
    expect(screen.getByText('You can still join')).toBeTruthy();
    expect(document.querySelectorAll('[data-rowlines]')).toHaveLength(1);
  });
});
