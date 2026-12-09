// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';

const reload = vi.hoisted(() => vi.fn());
const hang = vi.hoisted(() => ({ on: false, calls: 0 }));
vi.mock('@/lib/staleChunk', async () => {
  const actual = await vi.importActual<typeof import('@/lib/staleChunk')>('@/lib/staleChunk');
  return {
    ...actual,
    attemptChunkReloadOnce: reload,
    withOptionalAssetLoad: (fn: () => Promise<unknown>) => {
      if (!hang.on) return actual.withOptionalAssetLoad(fn);
      hang.calls++;
      return new Promise(() => {});
    },
  };
});

import { isOptionalAssetPreloadError } from '@/lib/staleChunk';
import { cutOutPerson } from '../cutout';

describe('cutoutNoReload', () => {
  it('a failed cut-out library load resolves null and is treated as optional', async () => {
    // Mirrors main.tsx: reload unless the error is an optional-asset one.
    const onPreloadError = (ev: Event) => {
      if (!isOptionalAssetPreloadError(ev)) reload();
    };
    window.addEventListener('vite:preloadError', onPreloadError);
    const file = new File([new Uint8Array([1, 2, 3])], 'a.jpg', { type: 'image/jpeg' });
    const p = cutOutPerson(file);
    // load() is in flight: a preload error now must be classed optional.
    const ev = new Event('vite:preloadError');
    expect(isOptionalAssetPreloadError(ev)).toBe(true);
    window.dispatchEvent(ev);
    await expect(p).resolves.toBeNull();
    window.removeEventListener('vite:preloadError', onPreloadError);
    expect(reload).not.toHaveBeenCalled();
    // loading reset: a second call also resolves null (retries, does not hang).
    await expect(cutOutPerson(file)).resolves.toBeNull();
  });
  it('cutout.ts loads every model same-origin (prod CSP blocks off-origin hosts)', async () => {
    const { readFileSync } = await import('node:fs');
    const src = readFileSync('src/modules/raffle-win/profile/cutout.ts', 'utf8');
    expect(src).not.toContain('storage.googleapis.com');
    expect(src).not.toMatch(/https?:\/\//);
  });
  it('a hung library load times out at 8s, resolves null and resets loading', async () => {
    vi.useFakeTimers();
    hang.on = true;
    hang.calls = 0;
    try {
      const file = new File([new Uint8Array([1, 2, 3])], 'a.jpg', { type: 'image/jpeg' });
      const p = cutOutPerson(file);
      await vi.advanceTimersByTimeAsync(8000);
      await expect(p).resolves.toBeNull();
      expect(hang.calls).toBe(1);
      // loading was reset: the next call starts a fresh load.
      const p2 = cutOutPerson(file);
      await vi.advanceTimersByTimeAsync(8000);
      await expect(p2).resolves.toBeNull();
      expect(hang.calls).toBe(2);
    } finally {
      hang.on = false;
      vi.useRealTimers();
    }
  });
});
