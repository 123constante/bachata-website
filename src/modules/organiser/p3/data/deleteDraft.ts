import type { QueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { ORGANISER_HOME_KEY } from '../../shared/selfServeApi';
import { SESSION_ENDED } from '../../shared/selfServeErrors';
import { isSessionEndedError } from './sessionEnded';

/**
 * S2.5a: organiser_delete_draft_v1(p_series_id) (admin S1.5, applied on prod). Owner only, draft
 * only; it archives the event (home_v1 drops archived). Not in the generated types yet, so one
 * narrow caller like scopeAsk.ts. Errors are P0001 with a prefixed message ("not_a_draft: ...").
 */
type Rpc = (fn: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: { message?: string; code?: string } | null }>;
const call: Rpc = (fn, args) => (supabase.rpc as unknown as Rpc)(fn, args);

export const FAILED = 'Could not delete. Your event is still there. Try again.';

/** Prefix -> exact words. `refresh` re-reads the list; `retry` keeps the main button (as "Try again"). */
const ERRORS: Array<{ code: string; message: string; refresh: boolean; retry: boolean }> = [
  { code: 'not_a_draft', message: 'This event is no longer a draft.', refresh: true, retry: false },
  { code: 'permission_denied', message: 'Only the owner can delete a draft.', refresh: true, retry: false },
  { code: 'series_not_found', message: 'That event is already gone.', refresh: true, retry: false },
  { code: 'not_signed_in', message: SESSION_ENDED, refresh: false, retry: false },
];

/** ok, or the words to show; one flat shape (this tsconfig does not narrow a union on `ok`). */
export interface DeleteDraftResult { ok: boolean; message: string; refresh: boolean; retry: boolean }
const OK: DeleteDraftResult = { ok: true, message: '', refresh: true, retry: false };

export function deleteDraftErrorOf(error: unknown): DeleteDraftResult {
  const text = error && typeof error === 'object' ? String((error as { message?: unknown }).message ?? '').trim() : '';
  // The RPC archives, so a second phone deleting the same draft gets 'not_a_draft: ... (this event is archived)'.
  const gone = /^not_a_draft:.*\barchived\b/.test(text);
  // Signed out reaches Postgres as 42501 / PGRST301 / JWT expired, never the RPC's own not_signed_in.
  if (isSessionEndedError(error)) return { ok: false, message: SESSION_ENDED, refresh: false, retry: false };
  const hit = gone ? ERRORS.find((e) => e.code === 'series_not_found') : ERRORS.find((e) => text === e.code || text.startsWith(`${e.code}:`));
  return hit ? { ok: false, message: hit.message, refresh: hit.refresh, retry: hit.retry } : { ok: false, message: FAILED, refresh: false, retry: true };
}

/** One call. Success and every refresh error invalidate the organiser home (the My events list). */
export async function deleteDraft(qc: QueryClient, seriesId: string): Promise<DeleteDraftResult> {
  let out: DeleteDraftResult;
  try {
    const { error } = await call('organiser_delete_draft_v1', { p_series_id: seriesId });
    out = error ? deleteDraftErrorOf(error) : OK;
  } catch (e) {
    out = deleteDraftErrorOf(e);
  }
  if (out.refresh) void qc.invalidateQueries({ queryKey: ORGANISER_HOME_KEY });
  return out;
}
