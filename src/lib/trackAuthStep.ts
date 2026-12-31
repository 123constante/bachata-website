import { supabase } from '@/integrations/supabase/client';

/**
 * Auth funnel counter (admin `record_auth_funnel_step_v1`, PR #820). The lists below are the SQL
 * allowlists; tests/fixtures/auth-funnel-contract.sql pins them and trackAuthStep.contract.test.ts
 * fails if either side drifts. The call carries only (step, outcome): no e-mail, no id.
 */
export const AUTH_FUNNEL_STEPS = [
  'auth_view',
  'code_sent',
  'code_ok',
  'code_fail',
  'callback',
  'landing',
  'onboarding_end',
  'invite_redeem',
  'claim',
  'join_redeem',
  'ticket_role',
  // The organiser front door (modules/organiser/doors): one per set-up step, in order.
  'org_email',
  'org_code',
  'org_name',
  'org_photo',
  'org_event',
  'org_venue',
  'org_flyer',
  'org_pay',
  'org_live',
  'photo_reached',
  'photo_picked',
  'photo_refused',
  'photo_saved',
  // One per profile question screen (modules/setup-profile/MoreQuestionsFlow): shown, ok or skipped.
  'q_nationality',
  'q_year',
  'q_partner',
  'q_whatsapp',
  'q_languages',
  'q_styles',
  'q_bio',
  'q_instagram',
  'q_surname',
  'q_phone',
  'q_display',
  'q_songs',
  'q_achievements',
  'q_facebook',
  'q_website',
  // The signed-out join card (components/JoinAsk), one per page type: shown, then ok on tap.
  'join_home',
  'join_classes',
  'join_parties',
  'join_weekday',
  'join_tonight',
  // One per sign-up poster question (OnboardingV3): shown, then ok or skipped.
  'v3_name',
  'v3_city',
  'v3_lead',
  'v3_roles',
  'v3_styles',
  'v3_years',
  'v3_partner',
  'v3_photo',
  'v3_bio',
  // The delete-account view (pages/AccountSettings): each at most once per visit, always 'ok'.
  'delete_view',
  'delete_blocked',
  'delete_hide_instead',
  'delete_tap',
  'delete_done',
  'delete_unknown',
  // Why they are leaving: 'delete_why_' + the reason id (components/account/DeleteSteps REASONS). At most one per visit.
  'delete_why_messages',
  'delete_why_stopped',
  'delete_why_privacy',
  'delete_why_broken',
  'delete_why_other',
] as const;
export const AUTH_FUNNEL_OUTCOMES = ['ok', 'wrong', 'expired', 'timeout', 'fallback', 'refused', 'error', 'shown', 'skipped'] as const;
/** A landing state id, only valid with step 'landing'. */
export const AUTH_FUNNEL_STATE_ID = /^S-[A-Z0-9-]{1,20}$/;

type AuthFunnelStep = (typeof AUTH_FUNNEL_STEPS)[number];
export type AuthFunnelOutcome = (typeof AUTH_FUNNEL_OUTCOMES)[number];
type AuthFunnelStateId = `S-${string}`;

export type AuthFunnelCall =
  | { step: Exclude<AuthFunnelStep, 'landing'>; outcome: AuthFunnelOutcome }
  | { step: 'landing'; outcome: AuthFunnelOutcome | AuthFunnelStateId };

/**
 * Fire-and-forget. Never throws and never returns a promise the caller must wait for: a missing RPC
 * (not on prod until #820 is applied), a rejection or an error result is swallowed.
 */
export function trackAuthStep(call: AuthFunnelCall): void {
  try {
    // Automation (Playwright build specs, Puppeteer) must not write to the live counter. Real phones never set this.
    if (typeof navigator !== 'undefined' && navigator.webdriver === true) return;
    if (call.step !== 'landing' && !(AUTH_FUNNEL_OUTCOMES as readonly string[]).includes(call.outcome)) return;
    const rpc = supabase.rpc as unknown as (fn: string, args: Record<string, string>) => PromiseLike<unknown>;
    void Promise.resolve(rpc.call(supabase, 'record_auth_funnel_step_v1', { p_step: call.step, p_outcome: call.outcome })).then(
      () => undefined,
      () => undefined,
    );
  } catch {
    /* the counter must never break sign-in */
  }
}
