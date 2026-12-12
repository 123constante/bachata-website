// @vitest-environment jsdom
import { createElement, type ReactNode } from 'react';
import { cleanup, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useP3Home } from '../useP3Data';

const read = vi.fn(() => Promise.reject(new Error('boom')));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('../../../shared/selfServeApi', () => ({
  fetchOrganiserHome: () => read(),
  organiserHomeQueryKey: (id?: string) => ['organiser-home', id ?? null],
}));

afterEach(cleanup);

describe('useP3Home after a failed read', () => {
  it('does not read again when a second screen part mounts', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }) => createElement(QueryClientProvider, { client }, children);
    const first = renderHook(() => useP3Home(), { wrapper });
    await waitFor(() => expect(first.result.current.isError).toBe(true));
    const second = renderHook(() => useP3Home(), { wrapper });
    expect(second.result.current.isPending).toBe(false);
    expect(second.result.current.isError).toBe(true);
    expect(read).toHaveBeenCalledTimes(1);
  });
});
