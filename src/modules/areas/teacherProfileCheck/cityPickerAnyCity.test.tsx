// @vitest-environment jsdom
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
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

const open = (anyCity?: boolean) => {
  const r = render(
    <QueryClientProvider client={new QueryClient()}>
      <CityPicker onChange={() => undefined} anyCity={anyCity} />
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
});
