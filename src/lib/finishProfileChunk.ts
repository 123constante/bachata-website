import type { NavigateFunction } from 'react-router-dom';

// The one import factory for the /finish-profile chunk. AnimatedRoutes lazy-loads it
// and the "Set up my profile" taps preload it, so both ask for the same module.
export const loadFinishProfile = () => import('@/pages/FinishProfile');

export const OFFLINE_LINE = "You're offline. Connect and try again.";

// Load the chunk first, then navigate. A failed load (offline) returns false and
// leaves the caller on its screen, so nothing blank and nothing typed is lost.
export async function openFinishProfile(navigate: NavigateFunction, href: string): Promise<boolean> {
  try {
    await loadFinishProfile();
  } catch {
    return false;
  }
  navigate(href);
  return true;
}
