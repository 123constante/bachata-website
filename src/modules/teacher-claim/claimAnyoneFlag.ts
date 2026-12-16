/**
 * Claim link for anyone (dancer, DJ, teacher): new claim screen, sign-up role pre-tick and People waiting.
 * OFF = all three behave exactly as today. Turn on with VITE_ENABLE_CLAIM_ANYONE=true (Vercel env).
 * Remove 14 days after release.
 */
export const CLAIM_ANYONE_ENABLED: boolean = import.meta.env.VITE_ENABLE_CLAIM_ANYONE === 'true';
