// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { NavigateFunction } from 'react-router-dom';

const heal = vi.hoisted(() => ({ reloads: 0, allow: true }));
vi.mock('@/lib/staleChunk', () => ({
  isStaleChunkError: () => true,
  attemptChunkReloadOnce: () => { heal.reloads += 1; return heal.allow; },
}));

const failing = () => { throw new Error('Failed to fetch dynamically imported module'); };
const setOnline = (v: boolean) => { Object.defineProperty(window.navigator, 'onLine', { value: v, configurable: true }); };

describe('openFinishProfile', () => {
  beforeEach(() => { vi.resetModules(); vi.doUnmock('@/pages/FinishProfile'); heal.reloads = 0; heal.allow = true; });
  afterEach(() => setOnline(true));

  it('offline: does not navigate, does not reload, returns false', async () => {
    setOnline(false);
    vi.doMock('@/pages/FinishProfile', failing);
    const { openFinishProfile } = await import('../finishProfileChunk');
    const navigate = vi.fn() as unknown as NavigateFunction;
    expect(await openFinishProfile(navigate, '/finish-profile?returnTo=%2Fx')).toBe(false);
    expect(navigate).not.toHaveBeenCalled();
    expect(heal.reloads).toBe(0);
  });

  it('online stale chunk: the one reload heal runs', async () => {
    setOnline(true);
    vi.doMock('@/pages/FinishProfile', failing);
    const { openFinishProfile } = await import('../finishProfileChunk');
    const navigate = vi.fn() as unknown as NavigateFunction;
    expect(await openFinishProfile(navigate, '/x')).toBe(true);
    expect(heal.reloads).toBe(1);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('online, reload already used: stays put, returns false', async () => {
    setOnline(true);
    heal.allow = false;
    vi.doMock('@/pages/FinishProfile', failing);
    const { openFinishProfile } = await import('../finishProfileChunk');
    expect(await openFinishProfile(vi.fn() as unknown as NavigateFunction, '/x')).toBe(false);
  });

  it('online: navigates once the chunk is loaded', async () => {
    vi.doMock('@/pages/FinishProfile', () => ({ default: () => null }));
    const { openFinishProfile } = await import('../finishProfileChunk');
    const navigate = vi.fn() as unknown as NavigateFunction;
    expect(await openFinishProfile(navigate, '/finish-profile')).toBe(true);
    expect(navigate).toHaveBeenCalledWith('/finish-profile');
  });
});
