// The raffle on ONE date: raffle_event_box_v1 (admin repo; not in the generated types yet, hence
// rpcLoose). Reply {on, past, night, pastWinners}. It decides the event page box and the festival box;
// /raffles keeps the public board. Off or failed = null-ish = no box at all.
// Also here: the entry remembered on this phone and the one "WhatsApp could not reach you" check that
// the event page box and /raffles share.
import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { rpcLoose } from '@/integrations/supabase/rpcLoose';
import { parseRaffleBoard, type RaffleNight } from '@/lib/raffleBoard';
import { clearRafflePoolJoined, markRafflePoolJoined } from '@/lib/raffleSession';

type RafflePastWinner = { firstName: string; avatarUrl: string | null; profileSlug: string | null };
export type RaffleEventBox = {
  on: boolean;
  past: boolean;
  /** Only when on and not past. */
  night: RaffleNight | null;
  /** Only when on and past: that date's own winners. */
  pastWinners: RafflePastWinner[];
};

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() !== '' ? v.trim() : null);

/** Throws on a reply that is not this function's shape: a failed read, so no box. */
export function parseRaffleEventBox(raw: unknown): RaffleEventBox {
  if (!isObj(raw) || typeof raw.on !== 'boolean') throw new Error('raffle_event_box_v1: unexpected reply');
  const past = raw.past === true;
  const night = raw.on && !past ? parseRaffleBoard({ nights: [raw.night] }).nights[0] ?? null : null;
  const pastWinners = raw.on && past && Array.isArray(raw.pastWinners)
    ? raw.pastWinners.flatMap((w) => {
        const firstName = isObj(w) ? str(w.firstName) : null;
        return isObj(w) && firstName ? [{ firstName, avatarUrl: str(w.avatarUrl), profileSlug: str(w.profileSlug) }] : [];
      })
    : [];
  return { on: raw.on, past, night, pastWinners };
}

/** Is there anything to show? A past date with no winner, or a date we could not read, has no box. */
export const raffleBoxShows = (box: RaffleEventBox | null): box is RaffleEventBox =>
  !!box && box.on && (box.past ? box.pastWinners.length > 0 : box.night !== null);

/**
 * null = loading, offline or failed. A failed background re-read keeps the last good answer, so an open
 * entry screen (and the number typed in it) stays. The key holds the date's id: another date never
 * borrows this one's answer.
 */
export function useRaffleEventBox(eventId: string | null, occurrenceId: string | null): RaffleEventBox | null {
  const { data } = useQuery({
    queryKey: ['raffle-box', eventId, occurrenceId],
    queryFn: async () => {
      const { data: raw, error } = await rpcLoose('raffle_event_box_v1', { p_event_id: eventId, p_occurrence_id: occurrenceId });
      if (error) throw new Error(error.message);
      return parseRaffleEventBox(raw);
    },
    enabled: !!eventId,
    staleTime: 0,
  });
  return data ?? null;
}

/** This phone's last entry, kept until WhatsApp's answer is known (cleared at sign-out: personScopedStorage). */
export const RAFFLE_POOL_ENTRY_KEY = 'bcal_raffle_pool_entry';
type PoolEntry = { poolId: string; sessionId: string };

function readPoolEntry(): PoolEntry | null {
  try {
    const v: unknown = JSON.parse(window.localStorage.getItem(RAFFLE_POOL_ENTRY_KEY) ?? 'null');
    const poolId = isObj(v) ? str(v.poolId) : null;
    const sessionId = isObj(v) ? str(v.sessionId) : null;
    return poolId && sessionId ? { poolId, sessionId } : null;
  } catch {
    return null;
  }
}

export function clearRafflePoolEntry(): void {
  try { window.localStorage.removeItem(RAFFLE_POOL_ENTRY_KEY); } catch { /* storage blocked: nothing was stored */ }
}

/** True when the remembered entry was made with this number. already_in names no row, so the number is the only match. */
export function rafflePoolEntryIsFor(phone: string): boolean {
  try {
    const v: unknown = JSON.parse(window.localStorage.getItem(RAFFLE_POOL_ENTRY_KEY) ?? 'null');
    return isObj(v) && str(v.phone) === phone;
  } catch {
    return false;
  }
}

export function saveRafflePoolEntry(poolId: string, sessionId: string, phone: string): void {
  // The same row entered again keeps the session that sent its WhatsApp: only that one can read the answer.
  if (readPoolEntry()?.poolId === poolId) return;
  try { window.localStorage.setItem(RAFFLE_POOL_ENTRY_KEY, JSON.stringify({ poolId, sessionId, phone })); } catch { /* no-op */ }
}

/** True when WhatsApp said, after the entry screen stopped waiting, that it cannot reach this phone's number. */
export function useRaffleUnreachable(enabled = true): boolean {
  const [unreachable, setUnreachable] = useState(false);
  useEffect(() => {
    const entry = enabled ? readPoolEntry() : null;
    if (!entry) return;
    let live = true;
    void (async () => {
      try {
        const { data, error } = await rpcLoose('get_raffle_pool_wa_status_v1', { p_pool_id: entry.poolId, p_session_id: entry.sessionId });
        // Not read, or a newer entry took its place meanwhile: say nothing, ask again next visit.
        if (!live || error || !isObj(data) || readPoolEntry()?.poolId !== entry.poolId) return;
        if (data.wa_status === 'verified' || data.wa_status === 'skipped') { markRafflePoolJoined(); clearRafflePoolEntry(); }
        else if (data.found === false) clearRafflePoolEntry();
        else if (data.wa_status === 'failed') {
          clearRafflePoolJoined();
          setUnreachable(true);
        }
      } catch { /* no signal: ask again next visit */ }
    })();
    return () => { live = false; };
  }, [enabled]);
  return unreachable;
}
