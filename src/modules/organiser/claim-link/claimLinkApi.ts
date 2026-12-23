import { supabase } from '@/integrations/supabase/client';
import { INVALID_PHONE } from '@/lib/phoneRules';
import { flags } from '@/lib/featureFlags';
import { raisedReason } from '../doors/accessWords';
import { isAuthRequired, parseClaimResult, type ClaimOutcome } from './claimLinkModel';
import { parseAboutYouResult, type AboutYouOutcome } from './aboutYouModel';

// redeem_organiser_claim_link_v1 is live in prod but not yet in the generated Database type
// (a bot regenerates it; never hand-edited): string-named boundary, not `as never` on the name.
type UntypedRpc = {
  rpc(fn: string, args?: Record<string, unknown>): PromiseLike<{ data: unknown; error: { message: string } | null; status?: number }>;
};
const rpc = (fn: string, args?: Record<string, unknown>) => (supabase as unknown as UntypedRpc).rpc(fn, args);

export async function redeemClaimLink(token: string): Promise<ClaimOutcome> {
  try {
    const { data, error, status } = await rpc('redeem_organiser_claim_link_v1', { p_token: token });
    if (flags.organiserDoor && error) {
      const reason = raisedReason({ ...error, message: error.message, status });
      return { kind: reason === 'signed_out' ? 'signed_out' : reason === 'signin_doorway_read_only' ? 'second_email' : 'failed' };
    }
    if (error) return isAuthRequired(error.message) ? { kind: 'signed_out' } : { kind: 'failed' };
    return parseClaimResult(data);
  } catch {
    return { kind: 'failed' };
  }
}

export async function saveAboutYou(args: Record<string, unknown>): Promise<AboutYouOutcome> {
  try {
    const { data, error } = await rpc('save_my_about_you_v1', args);
    // The contact rule trigger raises rather than answering with a reason.
    if (error?.message.includes(INVALID_PHONE)) return { kind: 'refused', reason: INVALID_PHONE };
    if (error) return isAuthRequired(error.message) ? { kind: 'signed_out' } : { kind: 'failed' };
    return parseAboutYouResult(data);
  } catch {
    return { kind: 'failed' };
  }
}
