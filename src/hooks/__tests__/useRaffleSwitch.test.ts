// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, renderHook, waitFor } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';

const h = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: h.rpc }));

import { useRaffleSwitch } from '../useRaffleSwitch';

afterEach(() => { cleanup(); h.rpc.mockReset(); onlineManager.setOnline(true); });

const mount = (occurrenceId: string | null = 'occ-1') => {
  const client = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => createElement(QueryClientProvider, { client }, children);
  return { client, ...renderHook(() => useRaffleSwitch('e1', occurrenceId), { wrapper }) };
};

describe('useRaffleSwitch', () => {
  it.each([
    [{ data: true, error: null }, 'on'],
    [{ data: false, error: null }, 'off'],
    [{ data: null, error: { message: 'function does not exist' } }, 'error'],
    [{ data: null, error: null }, 'error'],
  ])('%j gives %s', async (answer, expected) => {
    h.rpc.mockResolvedValue(answer);
    const { result } = mount();
    expect(result.current).toBe('loading');
    await waitFor(() => expect(result.current).toBe(expected));
  });

  it('sends both ids', async () => {
    h.rpc.mockResolvedValue({ data: true, error: null });
    mount('occ-9');
    await waitFor(() => expect(h.rpc).toHaveBeenCalledWith('raffle_event_is_on_v1', { p_event_id: 'e1', p_occurrence_id: 'occ-9' }));
  });

  it('offline still calls and reaches error', async () => {
    onlineManager.setOnline(false);
    h.rpc.mockRejectedValue(new Error('Failed to fetch'));
    const { result } = mount();
    await waitFor(() => expect(result.current).toBe('error'));
  });

  it('stays error while a failed read is made again', async () => {
    h.rpc.mockResolvedValueOnce({ data: null, error: { message: 'x' } });
    const { result, client } = mount();
    await waitFor(() => expect(result.current).toBe('error'));
    h.rpc.mockReturnValue(new Promise(() => {}));
    void client.refetchQueries({ queryKey: ['raffle-switch'] });
    await waitFor(() => expect(h.rpc).toHaveBeenCalledTimes(2));
    expect(result.current).toBe('error');
  });
});
