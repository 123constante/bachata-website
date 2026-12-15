/**
 * Create account on the admin teacher claim link (brief teacher-claim-signup-web). OFF = the claim
 * page renders exactly as today. Turn on with VITE_ENABLE_TEACHER_CLAIM_SIGNUP=true (Vercel env).
 * Remove by 2026-12-29.
 */
export const TEACHER_CLAIM_SIGNUP_ENABLED: boolean = import.meta.env.VITE_ENABLE_TEACHER_CLAIM_SIGNUP === 'true';
