import { supabase } from '@/integrations/supabase/client';
import { readBatchSave } from '@/lib/batchRpc';
import type { Json } from '@/integrations/supabase/types';
import { isServerRefusal } from '../shared/selfServeErrors';
import { setNightPrice, setTicketStatus, writeResult, type WriteResult } from './ticketsApi';

/**
 * The same ticket write on many ticket types in one call. One type uses the single function. Never throws: a call that
 * failed marks each of its items not ok with the `error`, so a caller always knows what is in and what is not.
 */
interface TicketWrite {
  id: string;
  ok: boolean;
  /** Only true when the server kept it (an item can be fine and still be rolled back with the rest). */
  saved: boolean;
  /** No answer came back: it may or may not be in. */
  lost: boolean;
  reason: string | null;
  error: unknown;
}

/** Both functions' limit per call. */
const PER_CALL = 50;

const failed = (id: string, error: unknown): TicketWrite => ({ id, ok: false, saved: false, lost: !isServerRefusal(error), reason: 'unknown', error });

type Answer = { data: unknown; error: unknown };

async function writeMany<T extends { id: string }>(
  items: readonly T[], allOrNothing: boolean, one: (item: T) => Promise<WriteResult>, many: (chunk: T[]) => PromiseLike<Answer>,
): Promise<TicketWrite[]> {
  const out: TicketWrite[] = [];
  for (let i = 0; i < items.length; i += PER_CALL) {
    const chunk = items.slice(i, i + PER_CALL);
    if (allOrNothing && out.some((o) => !o.ok)) { // an earlier call was refused: send nothing more
      out.push(...chunk.map((c): TicketWrite => ({ id: c.id, ok: false, saved: false, lost: false, reason: 'unknown', error: null })));
      continue;
    }
    try {
      if (chunk.length === 1) {
        const r = await one(chunk[0]);
        out.push({ id: chunk[0].id, ok: r.ok, saved: r.ok, lost: false, reason: r.reason, error: null });
        continue;
      }
      const { data, error } = await many(chunk);
      if (error) throw error;
      out.push(...readBatchSave(data, chunk.length).map((r, n): TicketWrite => ({
        id: chunk[n].id, ok: r.ok, saved: r.saved, lost: false, reason: r.ok ? null : r.error ? 'unknown' : writeResult(r.data).reason, error: r.error,
      })));
    } catch (e) {
      out.push(...chunk.map((c) => failed(c.id, e)));
    }
  }
  return out;
}

/** `allOrNothing` false: each type stands alone. */
export const setTicketStatuses = (ids: readonly string[], status: string, allOrNothing = true): Promise<TicketWrite[]> =>
  writeMany(ids.map((id) => ({ id })), allOrNothing, (i) => setTicketStatus(i.id, status),
    (chunk) => supabase.rpc('ticket_types_set_status_batch_v1', { p_ids: chunk.map((c) => c.id), p_status: status, p_all_or_nothing: allOrNothing }));

/** One night's prices, all or nothing. `pence` null = back to the usual price. */
export const setNightPrices = (occurrenceId: string, prices: readonly { id: string; pence: number | null }[]): Promise<TicketWrite[]> =>
  writeMany(prices, true, (p) => setNightPrice(p.id, occurrenceId, p.pence),
    (chunk) => supabase.rpc('ticket_night_prices_set_batch_v1', {
      p_occurrence_id: occurrenceId, p_prices: chunk.map((c) => ({ ticket_type_id: c.id, price_pence: c.pence })) as unknown as Json,
    }));
