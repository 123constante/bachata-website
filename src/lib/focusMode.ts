import { useEffect, useSyncExternalStore } from 'react';

// A LEAF module on purpose: AppChrome (every route's first load) reads it, so an
// import here is one more first-load request on every page (perf-budget ratchet).

/**
 * Sign-up FOCUS MODE (owner decision, 2026-10-16). From "Create account" through
 * email -> code -> first dancer-profile setup, the site shows only the logo and
 * a small "Not now" link: no header links, no section row, no footer, no tabs.
 *
 * This is the ONE mapping every chrome component reads (site AppChrome here, the
 * dancer-app shell in modules/dancer-app). Sign-in of an existing account is
 * NOT focus mode.
 *
 * /auth with no mode (or any mode but signup) renders SIGN-IN (L1, Auth.tsx), so
 * it does not count; only an explicit `mode=signup` does. The
 * code step and the terms card render on the same /auth URL, and the code hand-
 * over lands on /auth/callback?mode=signup, so both are covered by the mode test.
 * The setup screens count only while the profile is not complete.
 */
export const FOCUS_NOT_NOW_LABEL = 'Not now';

const SETUP_PATH = '/app/welcome';
const SETUP_PHOTO_PATH = '/app/me/photo';

const trimSlash = (p: string) => (p.length > 1 && p.endsWith('/') ? p.slice(0, -1) : p);

/**
 * The ONE rule for which /auth tab a URL opens (L1): only an exact `mode=signup`
 * is sign-up; absent, empty, junk, other-case or repeated-after-the-first values
 * are sign-in. Auth.tsx (what to draw) and the chrome below (focus mode) both read it.
 */
export function authModeFromSearch(search: string | URLSearchParams): 'signin' | 'signup' {
  const params = typeof search === 'string' ? new URLSearchParams(search) : search;
  return params.get('mode') === 'signup' ? 'signup' : 'signin';
}

export function isSignupFocusPath(pathname: string, search: string, profileComplete: boolean, poster = false): boolean {
  // Case-folded, as the router matches.
  const path = trimSlash(pathname.toLowerCase());
  const params = new URLSearchParams(search);
  if (path === '/auth' || path === '/auth/callback') {
    // L1: a bare /auth opens sign-in, so only an explicit mode=signup is focus mode.
    // flags.dancerSignupPoster: every /auth screen (sign-in too) is a full-screen focus screen.
    return poster || authModeFromSearch(params) === 'signup';
  }
  // Poster: the setup screens are focus whether or not the profile is complete.
  if (profileComplete && !poster) return false;
  if (path === SETUP_PATH) return true;
  // The photo hand-off can carry an onward destination inside its own return
  // (/app/me/photo?return=%2Fapp%2Fwelcome%3FreturnTo%3D...): compare the path only.
  const back = (params.get('return') ?? '').split('?')[0];
  return path === SETUP_PHOTO_PATH && trimSlash(back.toLowerCase()) === SETUP_PATH;
}

// --- Setup screens that depend on profile state (not on the URL) ---------------
// A screen calls useSetupScreen(true) while it is a setup screen; AppChrome reads
// useIsSetupScreen(). A counter, so two screens mounting/unmounting cannot clear each other.
let setupCount = 0;
const setupListeners = new Set<() => void>();
const setupSubscribe = (fn: () => void) => {
  setupListeners.add(fn);
  return () => {
    setupListeners.delete(fn);
  };
};
const setupSnapshot = () => setupCount > 0;

/** Say "I am a setup screen" while mounted and `active`. */
export function useSetupScreen(active: boolean = true): void {
  useEffect(() => {
    if (!active) return undefined;
    setupCount += 1;
    setupListeners.forEach((fn) => fn());
    return () => {
      setupCount -= 1;
      setupListeners.forEach((fn) => fn());
    };
  }, [active]);
}

/** True while any mounted screen has called useSetupScreen(true). */
export function useIsSetupScreen(): boolean {
  return useSyncExternalStore(setupSubscribe, setupSnapshot, () => false);
}

/** /finish-profile: case-folded, trailing slash allowed. Not part of isSignupFocusPath. */
export function isFinishProfilePath(pathname: string): boolean {
  return trimSlash(pathname.toLowerCase()) === '/finish-profile';
}
