import { useEffect, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import type { SeriesLevel } from '@/hooks/useSeriesLevelRating';
import { fetchMyDancerEdit } from '../../api/rpc';
import { myDancerEditKey } from '../../api/useMyDancerEdit';
import { useViewOnly } from '../../gate/viewOnly';

/** Switch for "keep ratings until the profile is finished" and the welcome redirect. Read at call time. */
export const DANCER_RATE_ENABLED = (): boolean => import.meta.env.VITE_ENABLE_DANCER_RATE_AND_GROUP === 'true';

/** One question at a time, in one blue panel, instead of the full list. Off unless the build says so. */
export const RATE_PANEL_ENABLED = import.meta.env.VITE_ENABLE_RATE_PANEL === 'true';

export const HELD_RATINGS_KEY = 'dancer_app_held_ratings';
const HELD_RATING_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export type HeldRating = { userId: string; seriesId: string; level: SeriesLevel; at: number };

// Listed here (not read from the hook module) so the shell's first load does not import it.
const LEVELS = ['mostly_beginners', 'mixed', 'strong'] as const satisfies readonly SeriesLevel[];

const isEntry = (e: unknown): e is HeldRating => {
  const p = e as Partial<HeldRating> | null;
  return (
    !!p &&
    typeof p.userId === 'string' &&
    typeof p.seriesId === 'string' &&
    typeof p.level === 'string' &&
    (LEVELS as readonly string[]).includes(p.level) &&
    typeof p.at === 'number' &&
    Number.isFinite(p.at)
  );
};

/** Live entries only: malformed and older-than-7-days entries are dropped. Never throws. */
const readAll = (): HeldRating[] => {
  try {
    const raw = localStorage.getItem(HELD_RATINGS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const now = Date.now();
    return parsed.filter((e): e is HeldRating => isEntry(e) && now - e.at <= HELD_RATING_TTL_MS);
  } catch {
    return [];
  }
};

const writeAll = (entries: HeldRating[]) => {
  try {
    if (entries.length === 0) localStorage.removeItem(HELD_RATINGS_KEY);
    else localStorage.setItem(HELD_RATINGS_KEY, JSON.stringify(entries));
  } catch {
    /* storage blocked: the dancer just taps again */
  }
};

/** One entry per person + series: a newer tap replaces the level and the time. */
export const holdRating = (userId: string, seriesId: string, level: SeriesLevel): void => {
  const rest = readAll().filter((e) => !(e.userId === userId && e.seriesId === seriesId));
  writeAll([...rest, { userId, seriesId, level, at: Date.now() }]);
};

/** This person's live held ratings. */
export const heldRatingsFor = (userId: string): HeldRating[] => readAll().filter((e) => e.userId === userId);

/** Removes only the exact entry that was sent (same `at`), so a newer tap made during the send survives. */
const removeExact = (sent: HeldRating) =>
  writeAll(readAll().filter((e) => !(e.userId === sent.userId && e.seriesId === sent.seriesId && e.at === sent.at)));

/** True while this exact entry (same person, series and `at`) is still in storage. */
const stillStored = (e: HeldRating): boolean =>
  readAll().some((x) => x.userId === e.userId && x.seriesId === e.seriesId && x.at === e.at);

/** Server said no for good (bad series or level, or a refusal that is not "finish your profile"). */
const refusedForGood = (error: { code?: string; message?: string }): boolean =>
  error.code === '22023' ||
  error.code === 'P0002' ||
  (error.code === '42501' && !(error.message ?? '').includes('profile_incomplete'));

/**
 * Sends held ratings once the profile is complete (also when it becomes complete during this visit).
 * Silent. One run at a time. A failure other than a permanent refusal keeps the entry for the next app open.
 */
export const useSendHeldRatings = (): void => {
  const { user } = useAuth();
  const viewOnly = useViewOnly();
  const qc = useQueryClient();
  // The run in flight, with who it is for. A run for another person is stopped, never waited for.
  const running = useRef<{ userId: string; stopped: boolean } | null>(null);
  const latestUserId = useRef<string | null>(null);
  const userId = !user || user.is_anonymous ? null : user.id;
  const on = DANCER_RATE_ENABLED() && userId !== null && !viewOnly;
  const hasHeld = on && heldRatingsFor(userId).length > 0;
  const profile = useQuery({
    queryKey: myDancerEditKey(user?.id),
    queryFn: fetchMyDancerEdit,
    enabled: hasHeld,
  });
  latestUserId.current = userId;
  const complete = profile.data?.complete === true;

  useEffect(() => {
    if (!on || !userId || !complete) return;
    // Same person already sending (StrictMode, re-render): leave that run alone.
    if (running.current && running.current.userId === userId && !running.current.stopped) return;
    const entries = heldRatingsFor(userId);
    if (entries.length === 0) return;
    if (running.current) running.current.stopped = true;
    const run = { userId, stopped: false };
    running.current = run;
    void (async () => {
      try {
        for (const entry of entries) {
          if (entry.userId !== userId) continue;
          // Signed out or another account: send nothing more from this snapshot. Unsent entries stay stored.
          if (run.stopped || latestUserId.current !== userId) break;
          // Before EVERY send: the live client session is this run's person, and this exact entry is still stored.
          let liveId: string | undefined;
          try {
            const { data: live, error: sessionError } = await supabase.auth.getSession();
            if (sessionError) break;
            liveId = live.session?.user?.id;
          } catch {
            break;
          }
          if (liveId !== userId || run.stopped) break;
          if (!stillStored(entry)) continue;
          try {
            const { error } = await supabase.rpc('rate_series_level_p5_v1', { p_series_id: entry.seriesId, p_level: entry.level });
            if (!error) {
              removeExact(entry);
              void qc.invalidateQueries({ queryKey: ['series-level-summary', entry.seriesId] });
            } else if (refusedForGood(error)) removeExact(entry);
          } catch {
            /* network: keep it for the next app open */
          }
        }
      } finally {
        if (running.current === run) running.current = null;
      }
    })();
  }, [on, userId, complete, qc]);
};
