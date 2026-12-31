// @vitest-environment jsdom
// Cities S2: one test per build fact of the city picker brief.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, MemoryRouter, RouterProvider } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const h = vi.hoisted(() => ({ rows: [] as unknown[], fail: false, real: true }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({
  rpcLoose: async (fn: string) => (fn === 'is_valid_city_slug' ? { data: h.real, error: null } : { data: null, error: null }),
}));
vi.mock('@/integrations/supabase/getSupabase', () => ({
  getSupabase: async () => ({
    rpc: () => ({ range: async (a: number, b: number) => (h.fail ? { data: null, error: { message: 'missing' } } : { data: h.rows.slice(a, b + 1), error: null }) }),
  }),
}));
vi.mock('@/hooks/useMapEvents', () => ({ useMapEvents: () => ({ data: undefined, isError: false, fetchStatus: 'fetching', refetch: () => {} }) }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: (p: { children: unknown }) => <>{p.children as never}</> }));
vi.mock('@/modules/city-switch/CityZoom', () => ({
  CityZoom: (p: { current: string; onPick: (s: string) => void }) => (
    <div role="dialog">
      <button onClick={() => p.onPick('bristol-gb')}>pick bristol</button>
      <button onClick={() => p.onPick(p.current)}>pick same</button>
    </div>
  ),
}));

import { CityProvider, useCity } from '@/contexts/CityContext';
import { useChosenCity } from '../useChosenCity';
import { cityDisplayFromSlug } from '@/lib/cityDisplayName';
import { resolvePageCity } from '@/lib/pageCity';
import { cityPlace, fetchCityList, resetCityList, savedCityOrLondon } from '../cityList';
import { matchCities } from '../matchCities';
import { CityButton } from '../CityButton';
import { renderToString } from 'react-dom/server';
import { NonceProvider } from '../../../../app/nonce';
import { OpenSavedCity, SCRIPT } from '../openSavedCity';
import CityMap from '@/pages/CityMap';

const row = (slug: string, name: string, extra: Record<string, unknown> = {}) => ({
  slug, name, country_name: 'United Kingdom', country_code: 'gb', lat: 51, lng: -2, events_next_7d: 0, aliases: [], ...extra,
});
const ROWS = [row('london-gb', 'London'), row('bristol-gb', 'Bristol', { aliases: ['Brizzle'] }), row('sao-paulo-br', 'S\u00e3o Paulo', { country_name: 'Brazil', country_code: 'br' })];

beforeEach(() => { h.rows = ROWS; h.fail = false; h.real = true; localStorage.clear(); resetCityList(); });
afterEach(cleanup);

const Probe = () => {
  const { citySlug, savedCitySlug } = useCity();
  return <p data-testid="probe">{`${citySlug}|${savedCitySlug}|${useChosenCity()}`}</p>;
};
const app = (path: string) => {
  const router = createMemoryRouter([{ path: '*', element: <CityProvider><Probe /><CityButton slug={path.split('/')[2] ?? 'london-gb'} /></CityProvider> }], { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
};
const probe = () => screen.getByTestId('probe').textContent;

describe('list', () => {
  it('maps a row and keeps 0 events as 0', async () => {
    const [c] = await fetchCityList();
    expect(c).toEqual({ slug: 'london-gb', name: 'London', country: 'United Kingdom', code: 'gb', lat: 51, lng: -2, week: 0, aliases: [] });
  });
  it('takes every city past the 100-row cap', async () => {
    h.rows = Array.from({ length: 230 }, (_, i) => row(`c${i}-gb`, `C${i}`));
    expect(await fetchCityList()).toHaveLength(230);
  });
  it('search matches aliases, accents and UK', async () => {
    const all = await fetchCityList();
    expect(matchCities(all, 'brizz').map((c) => c.slug)).toEqual(['bristol-gb']);
    expect(matchCities(all, 'sao').map((c) => c.slug)).toEqual(['sao-paulo-br']);
    expect(matchCities(all, 'UK').map((c) => c.slug)).toEqual(['london-gb', 'bristol-gb']);
  });
  it('page titles use the list name', async () => {
    h.rows = [row('cordoba-ar', 'C\u00f3rdoba')];
    expect(resolvePageCity('cordoba-ar').name).toBe('Cordoba');
    await fetchCityList();
    expect(cityDisplayFromSlug('cordoba-ar')).toBe('C\u00f3rdoba');
    expect(resolvePageCity('cordoba-ar').name).toBe('C\u00f3rdoba');
  });
  it('another London is not london-gb', () => {
    expect(resolvePageCity('london-ca')).toMatchObject({ querySlug: 'london-ca', isLondon: false });
  });
  it('map centre comes from the list, never London under another name', async () => {
    const all = await fetchCityList();
    expect(cityPlace('sao-paulo-br', 'ready', all)?.centre).toEqual([51, -2]);
    expect(cityPlace('nowhere-xx', 'ready', all)).toBeNull();
    expect(cityPlace('nowhere-xx', 'loading', [])).toBeNull();
    expect(cityPlace('london-gb', 'error', [])?.bounds).toEqual([[51.25, -0.55], [51.72, 0.34]]);
  });
});

describe('saved and viewed', () => {
  it('a shared link does not save, and the links stay on the viewed city', async () => {
    localStorage.setItem('activeCitySlug', 'bristol-gb');
    app('/city/sao-paulo-br');
    await waitFor(() => expect(probe()).toBe('sao-paulo-br|bristol-gb|bristol-gb'));
    expect(localStorage.getItem('activeCitySlug')).toBe('bristol-gb');
  });
  it('a saved city that left the list falls back to London', async () => {
    localStorage.setItem('activeCitySlug', 'gone-gb');
    app('/parties');
    await waitFor(() => expect(probe()).toBe('london-gb|london-gb|london-gb'));
    expect(await savedCityOrLondon()).toBe('london-gb');
  });
  it('with the list down a real saved city still opens', async () => {
    h.fail = true;
    localStorage.setItem('activeCitySlug', 'bristol-gb');
    expect(await savedCityOrLondon()).toBe('bristol-gb');
    h.real = false;
    expect(await savedCityOrLondon()).toBe('london-gb');
  });
});

describe('button', () => {
  it('shows the name from the slug while loading and on error', () => {
    h.fail = true;
    app('/city/bristol-gb');
    expect(screen.getByTestId('city-chip').textContent).toContain('Bristol');
  });
  it('picking saves and opens that city; Back closes the picker only', async () => {
    const router = app('/city/london-gb');
    fireEvent.click(screen.getByTestId('city-chip'));
    await screen.findByRole('dialog');
    await act(async () => { await router.navigate(-1); });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(router.state.location.pathname).toBe('/city/london-gb');
    fireEvent.click(screen.getByTestId('city-chip'));
    fireEvent.click(await screen.findByText('pick bristol'));
    await waitFor(() => expect(router.state.location.pathname).toBe('/city/bristol-gb'));
    expect(localStorage.getItem('activeCitySlug')).toBe('bristol-gb');
  });
  it('picking the same city saves it and stays put', async () => {
    const router = app('/city/london-gb');
    fireEvent.click(screen.getByTestId('city-chip'));
    fireEvent.click(await screen.findByText('pick same'));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(router.state.location.pathname).toBe('/city/london-gb');
    expect(localStorage.getItem('activeCitySlug')).toBe('london-gb');
  });
});

describe('a new visit to /', () => {
  const visit = () => { const go = vi.fn(); render(<MemoryRouter><OpenSavedCity go={go} /></MemoryRouter>); return go; };
  afterEach(() => document.documentElement.removeAttribute('data-city-wait'));
  it('the server HTML gives the script the CSP nonce', () => {
    const html = renderToString(<MemoryRouter><NonceProvider value="abc"><OpenSavedCity /></NonceProvider></MemoryRouter>);
    expect(html).toContain('<script nonce="abc">');
  });
  it('the script hides the page only for a saved city that is not London', () => {
    const hidden = () => document.documentElement.hasAttribute('data-city-wait');
    vi.useFakeTimers();
    new Function(SCRIPT)();
    expect(hidden()).toBe(false);
    localStorage.setItem('activeCitySlug', 'london-gb');
    new Function(SCRIPT)();
    expect(hidden()).toBe(false);
    localStorage.setItem('activeCitySlug', 'bristol-gb');
    new Function(SCRIPT)();
    expect(hidden()).toBe(true);
    vi.advanceTimersByTime(8000);
    expect(hidden()).toBe(false);
    vi.useRealTimers();
  });
  it('leaves for the saved city, the page still hidden', async () => {
    localStorage.setItem('activeCitySlug', 'bristol-gb');
    document.documentElement.setAttribute('data-city-wait', '');
    const go = visit();
    await waitFor(() => expect(go).toHaveBeenCalledWith('/city/bristol-gb'));
    expect(document.documentElement.hasAttribute('data-city-wait')).toBe(true);
  });
  it('a list that answers after the page was shown does not pull it away', async () => {
    localStorage.setItem('activeCitySlug', 'bristol-gb');
    document.documentElement.setAttribute('data-city-wait', '');
    const go = visit();
    document.documentElement.removeAttribute('data-city-wait');
    await fetchCityList();
    await new Promise((r) => setTimeout(r, 0));
    expect(go).not.toHaveBeenCalled();
  });
  it('shows London when the saved city is gone', async () => {
    localStorage.setItem('activeCitySlug', 'gone-gb');
    document.documentElement.setAttribute('data-city-wait', '');
    const go = visit();
    await waitFor(() => expect(document.documentElement.hasAttribute('data-city-wait')).toBe(false));
    expect(go).not.toHaveBeenCalled();
  });
});

it('the map page keeps the city button while loading', () => {
  const router = createMemoryRouter([{ path: '/city/:slug/map', element: <QueryClientProvider client={new QueryClient()}><CityProvider><CityMap /></CityProvider></QueryClientProvider> }], { initialEntries: ['/city/bristol-gb/map'] });
  render(<RouterProvider router={router} />);
  expect(screen.getByTestId('city-chip').textContent).toContain('Bristol');
});
