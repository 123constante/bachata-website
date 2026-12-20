import type { NavigateFunction } from 'react-router-dom';
import { attemptChunkReloadOnce, isStaleChunkError } from '@/lib/staleChunk';

// The one import factory for the /finish-profile chunk. AnimatedRoutes lazy-loads it
// and the "Set up my profile" taps preload it, so both ask for the same module.
export const loadFinishProfile = () => import('@/pages/FinishProfile');

export const OFFLINE_LINE = "You're offline. Connect and try again.";

// Load the chunk first, then navigate. A failed load while offline returns false and
// leaves the caller on its screen, so nothing blank and nothing typed is lost.
// A stale chunk while online keeps the app's one-reload heal (lazyWithRetry's rule).
export async function openFinishProfile(navigate: NavigateFunction, href: string): Promise<boolean> {
  try {
    await loadFinishProfile();
  } catch (err) {
    const online = typeof navigator === 'undefined' || navigator.onLine !== false;
    if (online && isStaleChunkError(err) && attemptChunkReloadOnce()) return true;
    return false;
  }
  navigate(href);
  return true;
}
