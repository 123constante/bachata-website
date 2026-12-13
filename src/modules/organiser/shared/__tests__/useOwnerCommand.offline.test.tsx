// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const net = vi.hoisted(() => ({ series: vi.fn() }));
vi.mock('../selfServeApi', async (orig) => ({ ...((await orig()) as object), runSeriesCommand: (e: unknown) => net.series(e), runOccurrenceCommand: vi.fn() }));
vi.mock('../publicCache', () => ({ invalidatePublicEventCaches: () => undefined }));
import { useOwnerCommand } from '../useOwnerCommand';

afterEach(() => { cleanup(); onlineManager.setOnline(true); net.series.mockReset(); });

describe('useOwnerCommand offline', () => {
  it('a write made offline is never replayed when the phone is back online', async () => {
    const qc = new QueryClient();
    const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
    net.series.mockRejectedValue(new TypeError('Failed to fetch'));
    onlineManager.setOnline(false);
    const { result } = renderHook(() => useOwnerCommand('s1'), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ targetId: 's1', version: 1, command: { kind: 'series.set_lifecycle', payload: { to: 'live' } } as never }).catch(() => undefined);
    });
    await waitFor(() => expect(result.current.isError).toBe(true));
    const sent = net.series.mock.calls.length;
    expect(sent).toBeLessThanOrEqual(1);
    await act(async () => { onlineManager.setOnline(true); await new Promise((r) => setTimeout(r, 50)); });
    expect(net.series.mock.calls.length).toBe(sent);
  });
});
