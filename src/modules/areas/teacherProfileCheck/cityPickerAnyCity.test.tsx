// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc: (...a: unknown[]) => rpc(...a), from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) }) },
}));
class RO { observe() {} unobserve() {} disconnect() {} }
(globalThis as unknown as { ResizeObserver: typeof RO }).ResizeObserver = RO;
Element.prototype.scrollIntoView = () => {};
import { CityPicker } from '@/components/ui/city-picker';

const open = (anyCity?: boolean, notFoundSlot?: React.ReactNode) => {
  const r = render(
    <QueryClientProvider client={new QueryClient()}>
      <CityPicker onChange={() => undefined} anyCity={anyCity} notFoundSlot={notFoundSlot} />
    </QueryClientProvider>,
  );
  fireEvent.click(r.getByRole('combobox'));
};
afterEach(() => { cleanup(); rpc.mockReset(); });

describe('CityPicker anyCity', () => {
  it('without anyCity it still calls search_cities with the same args', async () => {
    rpc.mockResolvedValue({ data: [], error: null });
    open();
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('search_cities', { p_query: '', p_limit: 20 }));
    expect(rpc).not.toHaveBeenCalledWith('search_cities_any_v1', expect.anything());
  });
  it('with anyCity it calls search_cities_any_v1', async () => {
    rpc.mockResolvedValue({ data: [], error: null });
    open(true);
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('search_cities_any_v1', { p_query: '', p_limit: 20 }));
  });
  it('default not-found: the Request / unavailable prompt shows', async () => {
    rpc.mockResolvedValue({ data: [], error: null });
    open();
    await waitFor(() => expect(screen.getByText('No city found.')).toBeTruthy());
    expect(screen.queryByText(/Request to add|City requests are temporarily unavailable/)).toBeTruthy();
  });
  it('with notFoundSlot: only the slot shows, no Request / unavailable prompt', async () => {
    rpc.mockResolvedValue({ data: [], error: null });
    open(true, <a href="#x">Cannot find your city? Message us</a>);
    await waitFor(() => expect(screen.getByText('No city found.')).toBeTruthy());
    expect(screen.getByText('Cannot find your city? Message us')).toBeTruthy();
    expect(screen.queryByText(/Request to add|City requests are temporarily unavailable/)).toBeNull();
  });
});
