import { supabase } from '@/integrations/supabase/client';
import { INVALID_PHONE } from '@/lib/phoneRules';
import { flags } from '@/lib/featureFlags';
import { withTimeout } from '@/lib/codeStep';
import { raisedReason } from '../doors/accessWords';
import { isAuthRequired, parseClaimResult, type ClaimOutcome, type ClaimRefusal } from './claimLinkModel';
import { parseAboutYouResult, type AboutYouOutcome } from './aboutYouModel';

// redeem_organiser_claim_link_v1 is live in prod but not yet in the generated Database type
// (a bot regenerates it; never hand-edited): string-named boundary, not `as never` on the name.
type UntypedRpc = {
  rpc(fn: string, args?: Record<string, unknown>): PromiseLike<{ data: unknown; error: { message: string } | null; status?: number }>;
};
const rpc = (fn: string, args?: Record<string, unknown>) => (supabase as unknown as UntypedRpc).rpc(fn, args);

/** peek_organiser_claim_link_v1: `ask` = still unused, show "Is this you?"; `mine` = already this person's; else the redeem's own refusal. */
export type ClaimPeek = { kind: 'ask'; name: string | null } | { kind: 'mine' } | { kind: 'refused'; reason: ClaimRefusal };

const PEEK_REFUSALS: Record<string, ClaimRefusal> = {
  used: 'used', revoked: 'revoked', expired: 'expired', invalid: 'invalid', owned: 'already_owned', off: 'feature_off',
};

/** null = an answer this page does not know: it asks without the name. */
function parseClaimPeek(raw: unknown): ClaimPeek | null {
  const { state, name } = (raw && typeof raw === 'object' ? raw : {}) as { state?: unknown; name?: unknown };
  if (state === 'live') return { kind: 'ask', name: typeof name === 'string' && name.trim() ? name.trim() : null };
  if (state === 'mine') return { kind: 'mine' };
  const reason = typeof state === 'string' && Object.hasOwn(PEEK_REFUSALS, state) ? PEEK_REFUSALS[state] : null;
  return reason ? { kind: 'refused', reason } : null;
}

/** Longest the claim page waits for the look before it asks without the name. */
export const PEEK_TIMEOUT_MS = 2500;

/** What the link would answer, without using it. null = could not tell (not on the server yet, no signal, slow). Never throws. */
export const peekClaimLink = (token: string): Promise<ClaimPeek | null> => withTimeout<ClaimPeek | null>(async () => {
  const { data, error } = await rpc('peek_organiser_claim_link_v1', { p_token: token });
  return error ? null : parseClaimPeek(data);
}, null, PEEK_TIMEOUT_MS);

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
