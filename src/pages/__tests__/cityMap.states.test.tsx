// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import CityMap from '../CityMap';

const q = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
vi.mock('@/hooks/useMapEvents', () => ({ useMapEvents: () => q.value }));
vi.mock('@/contexts/CityContext', () => ({ useCity: () => ({ citySlug: null }) }));
vi.mock('@/components/layout/GlobalLayout', () => ({
  default: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock('@/lib/seo', () => ({ useSeo: () => {}, buildSeoForRoute: () => ({}) }));
vi.mock('@/lib/lazyWithRetry', () => ({ lazyWithRetry: () => () => null }));

const row = (id: string, instance_date: string, extra: Record<string, unknown> = {}) => ({
  occurrence_id: id,
  event_id: `e-${id}`,
  name: `Night ${id}`,
  venue_name: 'Studio',
  city_slug: 'london-gb',
  lat: 51.5,
  lng: -0.1,
  instance_date,
  start_time: `${instance_date} 20:00:00+00`,
  end_time: null,
  cover_image_url: 'https://example.com/f.jpg',
  has_party: true,
  has_class: false,
  is_cancelled: false,
  ...extra,
});

const seen = { search: '' };
const Where = () => {
  Object.assign(seen, useLocation());
  return null;
};
const open = (url = '/city/london-gb/map') =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route path="/city/:slug/map" element={<CityMap />} />
        </Routes>
        <Where />
      </MemoryRouter>
    </QueryClientProvider>,
  );
const data = (rows: unknown[]) => ({ data: rows, isError: false, fetchStatus: 'idle', refetch: vi.fn() });
const venue = encodeURIComponent('Studio|51.5000,-0.1000');

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-25T12:00:00Z'));
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('CityMap page states', () => {
  it('loading: no day buttons and nothing claims to be empty', () => {
    q.value = { data: undefined, isError: false, fetchStatus: 'fetching' };
    open();
    expect(screen.getByRole('status', { name: 'Loading' })).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/listed|Today/);
  });

  it('error: keeps the picked day and offers Try again', () => {
    const refetch = vi.fn();
    q.value = { data: undefined, isError: true, fetchStatus: 'idle', refetch };
    open('/city/london-gb/map?day=2026-12-28');
    fireEvent.click(screen.getByRole('button', { name: /Try again/ }));
    expect(refetch).toHaveBeenCalled();
    expect(seen.search).toBe('?day=2026-12-28');
  });

  it('offline with no data: No signal', () => {
    q.value = { data: undefined, isError: false, fetchStatus: 'paused', refetch: vi.fn() };
    open();
    expect(screen.getByText('No signal')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Try again/ })).toBeTruthy();
  });

  it('?day and ?venue restore the day and the card', () => {
    q.value = data([row('a', '2026-12-26'), row('b', '2026-12-28')]);
    open(`/city/london-gb/map?day=2026-12-28&venue=${venue}`);
    expect(screen.getByText('1 place on Mon 28 Dec.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'See event' }).getAttribute('href')).toBe(
      '/event/e-b?occurrenceId=b',
    );
  });

  it('a past day and old params fall back to the opening day', () => {
    q.value = data([row('a', '2026-12-26')]);
    open('/city/london-gb/map?day=2020-01-01&venue=old-id&type=parties&q=x');
    expect(screen.getByText('Nothing on today. 1 place on Sat 26 Dec.')).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'See event' })).toBeNull();
  });

  it('picking an empty day says so once and writes it to the URL', () => {
    q.value = data([row('a', '2026-12-26')]);
    open();
    fireEvent.click(screen.getByRole('button', { name: /27 Dec/ }));
    expect(screen.getByText('Nothing listed on Sun 27 Dec. Pick another day.')).toBeTruthy();
    expect(seen.search).toBe('?day=2026-12-27');
  });

  it('a broken flyer hides its box', () => {
    q.value = data([row('a', '2026-12-25')]);
    open(`/city/london-gb/map?venue=${venue}`);
    const img = document.querySelector('img') as HTMLImageElement;
    fireEvent.error(img);
    expect(img.closest('a')?.hasAttribute('hidden')).toBe(true);
  });

  it('empty town, later town, and empty London each offer a way on', () => {
    q.value = data([]);
    open('/city/leeds-gb/map');
    expect(screen.getByRole('link', { name: 'See London' })).toBeTruthy();
    cleanup();
    open();
    expect(screen.getByRole('link', { name: 'See all events' }).getAttribute('href')).toBe('/');
    cleanup();
    q.value = data([row('z', '2027-02-26')]);
    open();
    expect(screen.getByText('Next bachata in London: Fri 26 Feb.')).toBeTruthy();
  });
});
