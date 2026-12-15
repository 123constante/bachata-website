// Admin-made teacher claim link: the four database calls and their typed answers. No React.
import { rpcLoose } from '@/integrations/supabase/rpcLoose';

type LinkStatus = 'none' | 'open' | 'expired';
export type UnclaimedTeacher = {
  profileId: string; displayName: string; firstName: string | null; lastName: string | null; cityName: string | null; hasPhoto: boolean;
  upcomingClasses: number; linkStatus: LinkStatus;
};
export type PeekStatus = 'open' | 'used' | 'revoked' | 'expired' | 'invalid';
/** city: added to the peek answer by a later admin PR; missing or empty reads as null. */
export type PeekAnswer = { status: PeekStatus; displayName: string | null; city: string | null };
export type RedeemStatus = 'redeemed' | 'already_linked' | 'used' | 'revoked' | 'expired' | 'invalid' | 'email_unproven' | 'taken' | 'rate_limited';

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() !== '' ? v.trim() : null);
const PEEK: PeekStatus[] = ['open', 'used', 'revoked', 'expired', 'invalid'];
const REDEEM: RedeemStatus[] = ['redeemed', 'already_linked', 'used', 'revoked', 'expired', 'invalid', 'email_unproven', 'taken', 'rate_limited'];

// Same rule as the database (_teacher_admin_claim_is_pair_p5): '&', 'and', 'y' as whole words,
// checked over display name, first name and surname. The list call returns the names it has.
const PAIR_RE = /(?:^|\s)(?:&|and|y)(?:\s|$)/i;
export const isPairName = (...names: Array<string | null | undefined>): boolean => names.some((n) => !!n && PAIR_RE.test(n));
export const linkUrl = (origin: string, token: string): string => `${origin}/claim/teacher-link/${token}`;
const UNNAMED = 'Unnamed teacher';
export const claimMessage = (name: string, url: string): string => {
  const first = name === UNNAMED ? '' : name.trim().split(/\s+/)[0];
  return `${first ? `Hi ${first}` : 'Hi'}, your teacher profile is on Bachata Calendar. Tap to make it yours: ${url}`;
};
export const teacherLinkReturnTo = (token: string): string => `/claim/teacher-link/${token}`;

export async function fetchUnclaimedTeachers(search: string): Promise<UnclaimedTeacher[]> {
  const { data, error } = await rpcLoose('admin_unclaimed_teachers_v1', { p_search: search });
  if (error) throw new Error(error.message);
  if (!Array.isArray(data)) throw new Error('malformed_answer');
  return data.filter(isObj).map((r) => ({
    profileId: String(r.profile_id ?? ''),
    displayName: str(r.display_name) ?? UNNAMED,
    firstName: str(r.first_name),
    lastName: str(r.last_name ?? r.surname),
    cityName: str(r.city_name),
    hasPhoto: r.has_photo === true,
    upcomingClasses: typeof r.upcoming_classes === 'number' ? r.upcoming_classes : 0,
    linkStatus: r.link_status === 'open' || r.link_status === 'expired' ? r.link_status : 'none',
  }));
}

export async function issueTeacherClaimLink(profileId: string): Promise<{ token: string; displayName: string | null }> {
  const { data, error } = await rpcLoose('admin_issue_teacher_claim_link_v1', { p_profile_id: profileId });
  if (error) throw new Error(error.message);
  if (!isObj(data) || data.ok !== true || !str(data.token)) throw new Error('malformed_answer');
  return { token: String(data.token), displayName: str(data.display_name) };
}

export async function peekTeacherAdminClaim(token: string): Promise<PeekAnswer> {
  const { data, error } = await rpcLoose('peek_teacher_admin_claim_link_v1', { p_token: token });
  if (error) throw new Error(error.message);
  if (!isObj(data)) throw new Error('malformed_answer');
  const s = PEEK.find((x) => x === data.status) ?? 'invalid';
  return { status: s === 'open' && data.valid === false ? 'invalid' : s, displayName: str(data.display_name), city: str(data.city) };
}

export async function redeemTeacherAdminClaim(token: string): Promise<{ status: RedeemStatus; ok: boolean; profileId: string | null }> {
  const { data, error } = await rpcLoose('redeem_teacher_admin_claim_link_v1', { p_token: token });
  if (error) throw new Error(error.message);
  if (!isObj(data)) throw new Error('malformed_answer');
  return { status: REDEEM.find((x) => x === data.status) ?? 'invalid', ok: data.ok === true, profileId: str(data.profile_id) };
}
