// =============================================================================
// useEventRaffleConfig — fetch raffle config for a public event page.
// Calls public get_event_raffle(event_id, session_id) which is gated on
// event.lifecycle_status='published'. Auto-refreshes entry count on tick.
//
// 2026-04-29 — surfaced cutoff_at + cutoff_offset_minutes (canonical raffle
// cutoff is the event END; the 2h-before-start offset only applies when the
// night has no end time). Type also extended
// with my_status + config_source so existing callers (RaffleBlock) typecheck.
// =============================================================================

import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';

export interface RaffleWinnerDisplay {
  first_name: string;
  drawn_at: string;
}

export interface RaffleAlternateEvent {
  event_id: string;
  name: string | null;
  slug: string | null;
  start_at: string | null;
  prize_text: string | null;
}

export type RaffleMyStatusCode =
  | 'none'
  | 'eligible'
  | 'admin_excluded'
  | 'already_won';

export interface RaffleMyStatus {
  entered: boolean;
  status: RaffleMyStatusCode;
  alternate_event: RaffleAlternateEvent | null;
}

export interface RaffleConfig {
  enabled: boolean;
  config_source?: 'preset' | 'custom' | 'none';
  entry_count: number;
  /** Site-wide, event-independent: total winners across every raffle ever
   *  run on the platform. Same value regardless of which event this config
   *  was fetched for -- an all-time "join the crowd" figure for the public
   *  card, not a per-event stat. */
  total_winners: number;
  prize_text: string | null;
  draw_date: string | null;
  /** ISO timestamp (timezone-aware) when entries close. Source of truth for
   *  countdowns. Computed server-side as event_start - cutoff_offset_minutes. */
  cutoff_at: string | null;
  /** How many minutes before event start the raffle closes. Default 120 (2h). */
  cutoff_offset_minutes: number | null;
  /** Wall-clock close time in event timezone, e.g. "19:00". Back-compat only —
   *  prefer cutoff_at for any time math. */
  cutoff_time: string | null;
  cutoff_passed: boolean;
  consent_version: string | null;
  winner_display: RaffleWinnerDisplay | null;
  my_status: RaffleMyStatus | null;
}

export interface UseEventRaffleConfigResult {
  config: RaffleConfig | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

const POLL_INTERVAL_MS = 60_000;

export function useEventRaffleConfig(
  eventId: string | null | undefined,
  sessionId?: string | null,
): UseEventRaffleConfigResult {
  const [config, setConfig] = useState<RaffleConfig | null>(null);
  const [loading, setLoading] = useState<boolean>(Boolean(eventId));
  const [error, setError] = useState<string | null>(null);
  const inflight = useRef(false);
  const lastIdRef = useRef<string | null>(null);

  const refresh = useCallback(async () => {
    if (!eventId) return;
    if (inflight.current) return;
    inflight.current = true;
    const { data, error: rpcErr } = await supabase.rpc('get_event_raffle', {
      p_event_id: eventId,
      p_session_id: sessionId ?? null,
    });
    if (lastIdRef.current !== eventId) {
      inflight.current = false;
      return;
    }
    if (rpcErr) {
      setError(rpcErr.message || 'Failed to load raffle info');
    } else {
      setConfig((data as unknown as RaffleConfig) ?? null);
      setError(null);
    }
    setLoading(false);
    inflight.current = false;
  }, [eventId, sessionId]);

  useEffect(() => {
    lastIdRef.current = eventId ?? null;
    if (!eventId) {
      setConfig(null);
      setLoading(false);
      setError(null);
      return;
    }
    setLoading(true);
    setConfig(null);
    void refresh();
    // Egress: no poll while the tab is hidden (background tabs were the bulk of
    // get_event_raffle calls); catch up once when the tab is visible again.
    const id = window.setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      void refresh();
    }, POLL_INTERVAL_MS);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [eventId, refresh]);

  return { config, loading, error, refresh };
}
