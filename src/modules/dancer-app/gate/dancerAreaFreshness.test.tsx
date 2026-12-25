// @vitest-environment jsdom
/** The dancer area answer is kept 5 minutes when allowed, 60 s when not. */
import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const h = vi.hoisted(() => ({ allowed: true, reads: 0 }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('../api/gateRpc', () => ({ fetchGateRaw: async () => { h.reads += 1; return { open: true, allowed: h.allowed }; } }));
import { useDancerArea } from './useDancerArea';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it.each([['allowed', true, 1], ['not allowed', false, 2]])('%s, 4 min later', async (_n, allowed, reads) => {
  Object.assign(h, { allowed, reads: 0 });
  const qc = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
  const first = renderHook(() => useDancerArea(), { wrapper });
  await waitFor(() => expect(first.result.current.status).toBe('ready'));
  first.unmount();
  const later = Date.now() + 4 * 60_000;
  vi.spyOn(Date, 'now').mockReturnValue(later);
  renderHook(() => useDancerArea(), { wrapper });
  await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
  expect(h.reads).toBe(reads);
});
