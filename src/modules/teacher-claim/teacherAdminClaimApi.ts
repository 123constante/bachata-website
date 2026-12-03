// Admin-made teacher claim link: the four database calls and their typed answers. No React.
import { rpcLoose } from '@/integrations/supabase/rpcLoose';

export type LinkStatus = 'none' | 'open' | 'expired';
export type UnclaimedTeacher = {
  profileId: string; displayName: string; cityName: string | null; hasPhoto: boolean;
  upcomingClasses: number; linkStatus: LinkStatus;
};
export type PeekStatus = 'open' | 'used' | 'revoked' | 'expired' | 'invalid';
export type RedeemStatus = 'redeemed' | 'already_linked' | 'used' | 'revoked' | 'expired' | 'invalid' | 'email_unproven' | 'taken' | 'rate_limited';

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() !== '' ? v.trim() : null);
const PEEK: PeekStatus[] = ['open', 'used', 'revoked', 'expired', 'invalid'];
const REDEEM: RedeemStatus[] = ['redeemed', 'already_linked', 'used', 'revoked', 'expired', 'invalid', 'email_unproven', 'taken', 'rate_limited'];

export const isPairName = (name: string): boolean => / (&|and) /i.test(name);
export const linkUrl = (origin: string, token: string): string => `${origin}/claim/teacher-link/${token}`;
export const claimMessage = (name: string, url: string): string =>
  `Hi ${name.split(/\s+/)[0] || 'there'}, your teacher profile is on Bachata Calendar. Tap to make it yours: ${url}`;
export const teacherLinkReturnTo = (token: string): string => `/claim/teacher-link/${token}`;

export async function fetchUnclaimedTeachers(search: string): Promise<UnclaimedTeacher[]> {
  const { data, error } = await rpcLoose('admin_unclaimed_teachers_v1', { p_search: search });
  if (error) throw new Error(error.message);
  if (!Array.isArray(data)) throw new Error('malformed_answer');
  return data.filter(isObj).map((r) => ({
    profileId: String(r.profile_id ?? ''),
    displayName: str(r.display_name) ?? 'Unnamed teacher',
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

export async function peekTeacherAdminClaim(token: string): Promise<{ status: PeekStatus; displayName: string | null }> {
  const { data, error } = await rpcLoose('peek_teacher_admin_claim_link_v1', { p_token: token });
  if (error) throw new Error(error.message);
  if (!isObj(data)) throw new Error('malformed_answer');
  const s = PEEK.find((x) => x === data.status) ?? 'invalid';
  return { status: s === 'open' && data.valid === false ? 'invalid' : s, displayName: str(data.display_name) };
}

export async function redeemTeacherAdminClaim(token: string): Promise<RedeemStatus> {
  const { data, error } = await rpcLoose('redeem_teacher_admin_claim_link_v1', { p_token: token });
  if (error) throw new Error(error.message);
  if (!isObj(data)) throw new Error('malformed_answer');
  return REDEEM.find((x) => x === data.status) ?? 'invalid';
}
