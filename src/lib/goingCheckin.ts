/**
 * ONE switch for every public "I'm going" surface (Going P2).
 *
 * Off = nothing renders and no going RPC runs. Two ways ON, nothing else:
 *
 * 1. PRODUCTION: the build is a Vercel PRODUCTION build (VERCEL_ENV ===
 *    'production', exposed to the client by vite.config.ts `define` as
 *    import.meta.env.VITE_VERCEL_ENV) AND VITE_ENABLE_GOING is exactly 'true'.
 *    Unset, 'false' or 'TRUE' stay OFF. Setting that env value is the owner's
 *    call, not a PR's.
 * 2. PREVIEW walks: a Vercel PREVIEW build (VERCEL_ENV === 'preview') AND the
 *    per-build flag VITE_ENABLE_GOING_PREVIEW is exactly 'true' (the preview
 *    tool passes VITE_ENABLE_*=true|false per build).
 *
 * Each flag only counts in its own environment. Development, a local build and
 * a missing env are OFF whatever either flag says (tests/client/goingSwitch.test.ts; tests/client/goingSwitchFold.test.ts runs a
 * real Vite build to prove the fold).
 */
export type GoingSwitchEnv = {
  vercelEnv?: string | null;
  goingPreview?: string | null;
  going?: string | null;
};

/** The pure decision. */
export const goingSwitchOn = (env: GoingSwitchEnv): boolean =>
  (env.vercelEnv === 'production' && env.going === 'true') ||
  (env.vercelEnv === 'preview' && env.goingPreview === 'true');

// All three keys are `define`d in vite.config.ts, so a build replaces each access with
// a string literal (no env object is inlined) and this folds to a constant.
// import.meta.env is absent outside Vite (Playwright imports this file in Node): off.
const readSwitch = (): boolean => {
  try {
    return goingSwitchOn({
      vercelEnv: import.meta.env.VITE_VERCEL_ENV,
      goingPreview: import.meta.env.VITE_ENABLE_GOING_PREVIEW,
      going: import.meta.env.VITE_ENABLE_GOING,
    });
  } catch {
    return false;
  }
};

export const GOING_CHECKIN_ENABLED: boolean = readSwitch();
