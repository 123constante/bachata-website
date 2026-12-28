// @vitest-environment jsdom
// Audit B4: the old /city/london link goes home, and a stored old city slug never ends on a 404.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';

const h = vi.hoisted(() => ({ isReal: vi.fn() }));
vi.mock('@/lib/cityValidity', () => ({ isRealCitySlug: h.isReal }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: {}, rpc: vi.fn(async () => ({ data: null, error: null })), from: vi.fn() } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: null, isLoading: false, authStatus: 'ready', retryAuth: vi.fn() }) }));

import { AnimatedRoutes } from '@/components/AnimatedRoutes';
import { matchRedirect } from '../../../workers/redirects';

const Where = () => <i data-testid="where">{useLocation().pathname}</i>;
const landsOn = async (stored: string | null, path: string) => {
  if (stored) localStorage.setItem('activeCitySlug', stored);
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={['/']}><AnimatedRoutes /><Where /></MemoryRouter></QueryClientProvider>);
  await waitFor(() => expect(screen.getByTestId('where').textContent).toBe(path), { timeout: 15_000 });
};

beforeEach(() => { localStorage.clear(); h.isReal.mockReset(); });
afterEach(cleanup);

describe('old city links', () => {
  it('/city/london answers 301 to the home page', () => {
    expect(matchRedirect('/city/london', '')).toEqual({ status: 301, location: '/' });
  });
  it('a stored slug that is no longer a city goes to London', async () => {
    h.isReal.mockResolvedValue(false);
    await landsOn('london', '/city/london-gb');
  }, 20_000);
  it('a stored real city is kept', async () => {
    h.isReal.mockResolvedValue(true);
    await landsOn('leeds-gb', '/city/leeds-gb');
  }, 20_000);
  it('a failed check keeps the stored city', async () => {
    h.isReal.mockRejectedValue(new Error('offline'));
    await landsOn('leeds-gb', '/city/leeds-gb');
  }, 20_000);
});
