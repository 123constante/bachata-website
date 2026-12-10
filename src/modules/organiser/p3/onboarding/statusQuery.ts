// organiser_onboarding_status_v1() for every page the person is on, read ONCE: Home's grace banner and the You
// tab share this key, so the "things left" both show comes from the same answer.
import { supabase } from '@/integrations/supabase/client';

type UntypedRpc = { rpc(fn: string, args?: Record<string, unknown>): PromiseLike<{ data: unknown; error: { message: string } | null }> };
const rpc = (fn: string, args?: Record<string, unknown>) => (supabase as unknown as UntypedRpc).rpc(fn, args);

export const onboardingStatusKey = (userId: string | undefined) => ['p3-ob-status', 'all', userId] as const;

/**
 * THE status read, for every caller (all pages here, one page in pageApi's `status`): the status RPC and the
 * server switch `organiser_new_rules` (organiser_new_rules_on_v1), asked once per read. The answer rides on the
 * status object as `new_rules`, which graceStatusFrom and reviewStatusFrom read. Either call failing, or the switch
 * answering anything but a boolean, fails the whole read: the switch is never guessed OFF or ON.
 */
export async function readOnboardingStatus(args: Record<string, unknown>): Promise<unknown> {
  const [status, rules] = await Promise.all([rpc('organiser_onboarding_status_v1', args), rpc('organiser_new_rules_on_v1')]);
  if (status.error) throw new Error(status.error.message);
  if (rules.error) throw new Error(rules.error.message);
  if (typeof rules.data !== 'boolean') throw new Error('organiser_new_rules_unknown');
  const data = status.data;
  return data && typeof data === 'object' && !Array.isArray(data) ? { ...(data as Record<string, unknown>), new_rules: rules.data } : data;
}

export const fetchOnboardingStatus = (): Promise<unknown> => readOnboardingStatus({});
