// @vitest-environment jsdom
/** B50: a dropped chunk download is retried instead of leaving the style list empty for good. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { useLazy } from '../useLazy';

const MOD = { list: ['a'] };
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const goOnline = () => act(async () => { window.dispatchEvent(new Event('online')); await vi.advanceTimersByTimeAsync(0); });
const failing = () => vi.fn<[], Promise<typeof MOD>>().mockRejectedValue(new Error('dropped'));

describe('useLazy', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { cleanup(); vi.useRealTimers(); });

  it('rejects once, then succeeds on the timed retry', async () => {
    const load = failing().mockRejectedValueOnce(new Error('dropped')).mockResolvedValue(MOD);
    const { result } = renderHook(() => useLazy(load));
    await wait(0);
    expect(result.current).toBeNull();
    await wait(1000);
    expect(result.current).toBe(MOD);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('stops the timers after three retries, and tries again when back online', async () => {
    const load = failing();
    const { result } = renderHook(() => useLazy(load));
    await wait(60_000);
    expect(load).toHaveBeenCalledTimes(4);
    load.mockResolvedValue(MOD);
    await goOnline();
    expect(result.current).toBe(MOD);
    await goOnline();
    expect(load).toHaveBeenCalledTimes(5);
  });

  it('back online while a load is in flight: that load failing starts one more', async () => {
    let drop: (e: Error) => void = () => {};
    const load = vi.fn<[], Promise<typeof MOD>>().mockReturnValueOnce(new Promise((_r, j) => { drop = j; })).mockResolvedValue(MOD);
    const { result } = renderHook(() => useLazy(load));
    await goOnline();
    await act(async () => { drop(new Error('dropped')); await vi.advanceTimersByTimeAsync(0); });
    expect(result.current).toBe(MOD);
  });

  it('unmount clears the timer and the listener', async () => {
    const load = failing();
    const { unmount } = renderHook(() => useLazy(load));
    await wait(0);
    unmount();
    await goOnline();
    await wait(60_000);
    expect(load).toHaveBeenCalledTimes(1);
  });
});
