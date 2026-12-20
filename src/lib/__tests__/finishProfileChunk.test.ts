import { describe, it, expect, vi, beforeEach } from 'vitest';

const chunk = vi.hoisted(() => ({ fail: true, calls: 0 }));
vi.mock('@/pages/FinishProfile', () => {
  chunk.calls += 1;
  if (chunk.fail) throw new Error('Failed to fetch dynamically imported module');
  return { default: () => null };
});

describe('openFinishProfile', () => {
  beforeEach(() => { vi.resetModules(); chunk.calls = 0; });

  it('offline: does not navigate, returns false', async () => {
    chunk.fail = true;
    const { openFinishProfile } = await import('../finishProfileChunk');
    const navigate = vi.fn();
    expect(await openFinishProfile(navigate, '/finish-profile?returnTo=%2Fx')).toBe(false);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('online: navigates once the chunk is loaded', async () => {
    chunk.fail = false;
    const { openFinishProfile } = await import('../finishProfileChunk');
    const navigate = vi.fn();
    expect(await openFinishProfile(navigate, '/finish-profile')).toBe(true);
    expect(navigate).toHaveBeenCalledWith('/finish-profile');
  });

  it('a failed load is tried again on the next call', async () => {
    chunk.fail = true;
    const { openFinishProfile } = await import('../finishProfileChunk');
    const navigate = vi.fn();
    expect(await openFinishProfile(navigate, '/a')).toBe(false);
    chunk.fail = false;
    expect(await openFinishProfile(navigate, '/a')).toBe(true);
  });
});
