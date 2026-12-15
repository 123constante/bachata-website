// Teacher role at sign-up (S3b): asks the database to give the new sign-up their public teaching role.
// Never throws; any error or unknown answer is 'error'.
import { supabase } from '@/integrations/supabase/client';

export type TeachingRoleStatus = 'created' | 'exists' | 'not_teacher' | 'possible_duplicate' | 'incomplete' | 'error';
const KNOWN: readonly string[] = ['created', 'exists', 'not_teacher', 'possible_duplicate', 'incomplete'];
type UntypedRpc = { rpc(fn: string): PromiseLike<{ data: unknown; error: unknown }> };

const callOnce = async (): Promise<TeachingRoleStatus> => {
  try {
    const { data, error } = await (supabase as unknown as UntypedRpc).rpc('ensure_my_teaching_role_v1');
    if (error || !data || typeof data !== 'object') return 'error';
    const status = (data as { status?: unknown }).status;
    return typeof status === 'string' && KNOWN.includes(status) ? (status as TeachingRoleStatus) : 'error';
  } catch {
    return 'error';
  }
};

const RETRY_WAIT_MS = 1500;

// One automatic retry after an 'error' (the call is idempotent on the server). At most 2 calls; never throws.
export const ensureMyTeachingRole = async (): Promise<TeachingRoleStatus> => {
  const first = await callOnce();
  if (first !== 'error') return first;
  await new Promise<void>((resolve) => setTimeout(resolve, RETRY_WAIT_MS));
  return callOnce();
};
