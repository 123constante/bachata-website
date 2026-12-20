import { describe, it, expect, vi, beforeEach } from 'vitest';

const failing = () => { throw new Error('Failed to fetch dynamically imported module'); };

describe('openFinishProfile', () => {
  beforeEach(() => { vi.resetModules(); vi.doUnmock('@/pages/FinishProfile'); });

  it('offline: does not navigate, returns false', async () => {
    vi.doMock('@/pages/FinishProfile', failing);
    const { openFinishProfile } = await import('../finishProfileChunk');
    const navigate = vi.fn();
    expect(await openFinishProfile(navigate, '/finish-profile?returnTo=%2Fx')).toBe(false);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('online: navigates once the chunk is loaded', async () => {
    vi.doMock('@/pages/FinishProfile', () => ({ default: () => null }));
    const { openFinishProfile } = await import('../finishProfileChunk');
    const navigate = vi.fn();
    expect(await openFinishProfile(navigate, '/finish-profile')).toBe(true);
    expect(navigate).toHaveBeenCalledWith('/finish-profile');
  });
});
