// The four calls of the teacher way in (admin repo, docs/handover/teacher-claim-db-pr-body.md). No React.
import { rpcLoose, type RpcResult } from '@/integrations/supabase/rpcLoose';
import type { Found } from './views/Journey';

/** DJs come next: the server refuses any other role today. */
export type ListedRole = 'teaching';
export type PageState = 'free' | 'mine' | 'taken' | 'unavailable';
/** `offline`: no answer, so trying again is safe. `signed_out`: the session is gone. */
type Refusal = { ok: false; code: string };
export type ClaimAnswer = { ok: true; claimId: string | null; code?: undefined } | Refusal;
export type ReportAnswer = { ok: true; code?: undefined } | Refusal;

const STATES: readonly PageState[] = ['free', 'mine', 'taken', 'unavailable'];
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');

/** Under 2 characters nothing is sent. */
export const canSearch = (query: string): boolean => query.trim().length >= 2;

export async function searchUnclaimedTeachers(query: string): Promise<Found[]> {
  if (!canSearch(query)) return [];
  const { data, error } = await rpcLoose('search_unclaimed_teachers_v1', { p_query: query.trim() });
  if (error) throw new Error(error.message);
  return (Array.isArray(data) ? data : []).filter(isObj)
    .map((r) => ({ id: str(r.id), name: str(r.name), city: str(r.city_name), photo: str(r.photo_url) || undefined }))
    .filter((r) => r.id && r.name);
}

export async function readPageState(profileId: string): Promise<PageState> {
  const { data, error } = await rpcLoose('teacher_page_state_v1', { p_profile_id: profileId });
  if (error) throw new Error(error.message);
  return STATES.find((s) => s === data) ?? 'unavailable';
}

/** The server's own code, or what went wrong with the call. */
const refused = ({ data, error }: RpcResult): Refusal => {
  if (!error) return { ok: false, code: (isObj(data) && str(data.code)) || 'unknown' };
  if (error.kind !== 'server') return { ok: false, code: 'offline' };
  return { ok: false, code: error.message.includes('not_signed_in') ? 'signed_out' : 'unknown' };
};

export async function claimListedPage(profileId: string, role: ListedRole): Promise<ClaimAnswer> {
  const answer = await rpcLoose('claim_listed_profile_v1', { p_profile_id: profileId, p_role: role });
  const { data, error } = answer;
  // 'claimed' or 'already_mine' (claim_id is empty when the page came another way): both are theirs.
  if (!error && isObj(data) && data.ok === true) return { ok: true, claimId: str(data.claim_id) || null };
  return refused(answer);
}

/** v2 carries the typed words. It ships in the admin repo before the flag goes on; until then this is a refusal. */
export async function reportPageTaken(profileId: string, words: string): Promise<ReportAnswer> {
  const answer = await rpcLoose('report_teacher_page_taken_v2', { p_profile_id: profileId, p_words: words.trim() });
  return !answer.error && isObj(answer.data) && answer.data.ok === true ? { ok: true } : refused(answer);
}

/** "Not me". `unchanged` (already undone) is a success too. */
export async function unclaimMyClaim(claimId: string): Promise<ReportAnswer> {
  const answer = await rpcLoose('unclaim_my_claim_v1', { p_claim_id: claimId });
  return !answer.error && isObj(answer.data) && answer.data.ok === true ? { ok: true } : refused(answer);
}

/** Adds Teacher to the roles the account picked, so the dashboard switch shows it. Throws when it did not save. */
export async function addTeacherIntent(): Promise<void> {
  const read = await rpcLoose('my_role_intent_v1');
  if (read.error) throw new Error(read.error.message);
  const kept = isObj(read.data) && Array.isArray(read.data.roles) ? read.data.roles.filter((r): r is string => typeof r === 'string') : [];
  if (kept.includes('teacher')) return;
  const { error } = await rpcLoose('set_my_role_intent_v1', { p_roles: kept.length ? [...kept, 'teacher'] : ['dancer', 'teacher'] });
  if (error) throw new Error(error.message);
}

export type RoleStatus = 'created' | 'exists' | 'possible_duplicate' | 'incomplete';
const ROLE_STATUSES: readonly RoleStatus[] = ['created', 'exists', 'possible_duplicate', 'incomplete'];
/** A new teacher's own page. notMe: they said the listed page with their name is somebody else. */
export async function ensureTeachingRole(notMe: boolean): Promise<RoleStatus> {
  const { data, error } = await rpcLoose('ensure_my_teaching_role_v2', { p_not_me: notMe });
  if (error) throw new Error(error.message);
  const status = ROLE_STATUSES.find((s) => isObj(data) && data.status === s);
  if (!status) throw new Error('unknown_answer');
  return status;
}

export type AdminClaim = { state: 'claimed' | 'undone'; email: string; teacherName: string } | { state: 'denied' | 'missing' };
const isDenied = (message: string) => /admin_only|permission denied/.test(message);

/** What the owner's email link shows. Reads only; throws when there was no answer. */
export async function readAdminClaim(claimId: string): Promise<AdminClaim> {
  const { data, error } = await rpcLoose('admin_teacher_claim_v1', { p_claim_id: claimId });
  // A cut-off link is not a claim id: the server refuses it as text.
  if (error && /invalid input syntax/.test(error.message)) return { state: 'missing' };
  if (error && isDenied(error.message)) return { state: 'denied' };
  if (error) throw new Error(error.message);
  if (isObj(data) && data.code === 'not_found') return { state: 'missing' };
  if (!isObj(data) || data.ok !== true) throw new Error('unknown_answer');
  return { state: data.state === 'claimed' ? 'claimed' : 'undone', email: str(data.email), teacherName: str(data.teacher_name) };
}

export async function adminUndoClaim(claimId: string): Promise<'done' | 'already' | 'denied' | 'missing'> {
  const { data, error } = await rpcLoose('admin_undo_teacher_claim_v1', { p_claim_id: claimId });
  if (error && isDenied(error.message)) return 'denied';
  if (error) throw new Error(error.message);
  if (isObj(data) && data.code === 'not_found') return 'missing';
  if (!isObj(data) || data.ok !== true) throw new Error('unknown_answer');
  return data.status === 'unchanged' ? 'already' : 'done';
}
