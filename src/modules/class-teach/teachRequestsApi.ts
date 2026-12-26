import { supabase } from '@/integrations/supabase/client';

type Rpc = (fn: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>;
const rpc: Rpc = (fn, args) => (supabase.rpc as unknown as Rpc)(fn, args);

export interface MyTeachRequest {
  request_id: string;
  program_item_id: string | null;
  added_session_id: string | null;
  status: 'pending' | 'declined';
}
export type RequestTeachResult = { status: 'pending'; request_id: string } | { status: 'already_teaching' };

export const myTeachRequestsKey = (occurrenceId: string, userId: string | null | undefined) => ['my-teach-requests', occurrenceId, userId ?? null] as const;

/** The error code after "permission_denied: " (e.g. no_teacher_profile), or the raw message. */
export const codeOf = (e: unknown): string => {
  const m = e instanceof Error ? e.message : String(e ?? '');
  const i = m.indexOf('permission_denied:');
  return (i >= 0 ? m.slice(i + 'permission_denied:'.length) : m).trim();
};

/** A failed read throws: it is never "no requests". */
async function readRows<T>(fn: string, args: Record<string, unknown>): Promise<T[]> {
  const r = await rpc(fn, args);
  if (r.error) throw new Error(r.error.message);
  if (!Array.isArray(r.data)) throw new Error(`${fn}: unexpected reply`);
  return r.data as T[];
}

export const myTeachRequests = (occurrenceId: string) =>
  readRows<MyTeachRequest>('my_teach_requests_v1', { p_occurrence_id: occurrenceId });

export async function requestTeach(a: { occurrenceId: string; itemId: string | null; addedId: string | null }): Promise<RequestTeachResult> {
  const r = await rpc('request_teach_class_v1', {
    p_occurrence_id: a.occurrenceId, p_program_item_id: a.itemId, p_added_session_id: a.addedId,
  });
  if (r.error) throw new Error(r.error.message);
  return r.data as RequestTeachResult;
}

export interface OrganiserTeachRequest {
  request_id: string;
  occurrence_id: string;
  night_date: string;
  event_name: string;
  class_title: string;
  teacher_profile_id: string;
  teacher_name: string;
  teacher_photo_url: string | null;
  created_at: string;
}
export const organiserTeachRequestsKey = (organiserId: string) => ['organiser-teach-requests', organiserId] as const;

export const organiserTeachRequests = (organiserId: string) =>
  readRows<OrganiserTeachRequest>('organiser_teach_requests_v1', { p_organiser_id: organiserId });

/** decide_teach_request_v1: throws on error (message carries permission_denied: class_closed etc.). */
export async function decideTeachRequest(requestId: string, accept: boolean): Promise<{ request_id: string; status: string; attached: boolean }> {
  const r = await rpc('decide_teach_request_v1', { p_request_id: requestId, p_accept: accept });
  if (r.error) throw new Error(r.error.message);
  return r.data as { request_id: string; status: string; attached: boolean };
}

export async function withdrawTeach(requestId: string): Promise<void> {
  const r = await rpc('withdraw_teach_request_v1', { p_request_id: requestId });
  if (r.error) throw new Error(r.error.message);
}
