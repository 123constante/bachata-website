// Claim link for anyone: typed answers for peek, redeem and the list. No React.
// Issuing a link, the link address and the pair rule stay in teacherAdminClaimApi.
import { rpcLoose } from '@/integrations/supabase/rpcLoose';
import type { PeekAnswer, RedeemStatus } from './teacherAdminClaimApi';

export type ClaimRole = 'teaching' | 'djing' | 'dancing';
export type ClaimPeek = PeekAnswer & { roles: ClaimRole[]; photoUrl: string | null; djName: string | null };
export type UnclaimedPerson = {
  profileId: string; displayName: string | null; djName: string | null; cityName: string | null; hasPhoto: boolean;
  roles: ClaimRole[]; isPair: boolean; upcomingClasses: number; linkStatus: 'none' | 'open' | 'expired';
};

const ROLES: ClaimRole[] = ['teaching', 'djing', 'dancing'];
const PEEK: PeekAnswer['status'][] = ['open', 'used', 'revoked', 'expired', 'invalid'];
const REDEEM: RedeemStatus[] = ['redeemed', 'already_linked', 'used', 'revoked', 'expired', 'invalid', 'email_unproven', 'taken', 'rate_limited'];

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() !== '' ? v.trim() : null);
const roleList = (v: unknown): ClaimRole[] => (Array.isArray(v) ? ROLES.filter((r) => v.includes(r)) : []);

/** Where a claimed person lands: teaching first, then DJ, else dancer. */
export const areaForRoles = (roles: ClaimRole[]): string =>
  roles.includes('teaching') ? '/account/t' : roles.includes('djing') ? '/account/dj' : '/account/dancer';

export const claimAnyoneMessage = (name: string | null, url: string): string => {
  const first = name?.trim().split(/\s+/)[0];
  return `${first ? `Hi ${first}` : 'Hi'}, your profile is on Bachata Calendar. Tap to make it yours: ${url}`;
};

async function call(fn: string, args: Record<string, unknown>): Promise<Record<string, unknown>> {
  const { data, error } = await rpcLoose(fn, args);
  if (error) throw new Error(error.message);
  if (!isObj(data)) throw new Error('malformed_answer');
  return data;
}

export async function peekClaimLink(token: string): Promise<ClaimPeek> {
  const d = await call('peek_teacher_admin_claim_link_v1', { p_token: token });
  const s = PEEK.find((x) => x === d.status) ?? 'invalid';
  return {
    status: s === 'open' && d.valid === false ? 'invalid' : s,
    displayName: str(d.display_name), city: str(d.city),
    roles: roleList(d.roles), photoUrl: str(d.photo_url), djName: str(d.dj_name),
  };
}

export async function redeemClaimLink(token: string): Promise<{ status: RedeemStatus; ok: boolean; roles: ClaimRole[] }> {
  const d = await call('redeem_teacher_admin_claim_link_v1', { p_token: token });
  const status = REDEEM.find((x) => x === d.status);
  if (!status) return { status: 'invalid', ok: false, roles: [] };
  return { status, ok: d.ok === true, roles: roleList(d.roles) };
}

export async function fetchUnclaimedPeople(search: string): Promise<{ total: number; people: UnclaimedPerson[] }> {
  const d = await call('admin_unclaimed_people_v1', { p_search: search });
  if (!Array.isArray(d.people)) throw new Error('malformed_answer');
  const people = d.people.filter(isObj).map((r): UnclaimedPerson => ({
    profileId: String(r.profile_id ?? ''),
    displayName: str(r.display_name),
    djName: str(r.dj_name),
    cityName: str(r.city_name),
    hasPhoto: r.has_photo === true,
    roles: roleList(r.roles),
    isPair: r.is_pair === true,
    upcomingClasses: typeof r.upcoming_classes === 'number' ? r.upcoming_classes : 0,
    linkStatus: r.link_status === 'open' || r.link_status === 'expired' ? r.link_status : 'none',
  }));
  return { total: typeof d.total === 'number' ? d.total : people.length, people };
}
