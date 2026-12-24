import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { rpcLoose } from '@/integrations/supabase/rpcLoose';
import { batchLoader } from '@/lib/batchRpc';
import { useAuth } from '@/hooks/useAuth';
import { stashPendingLevelRating } from '@/lib/pendingLevelRating';

export const LEVEL_OPTIONS = [
  { value: 'mostly_beginners', label: 'Mostly beginners', emoji: '\u{1F331}' },
  { value: 'mixed', label: 'Mixed', emoji: '\u{1F91D}' },
  { value: 'strong', label: 'Strong', emoji: '\u{1F525}' },
] as const;

export type SeriesLevel = (typeof LEVEL_OPTIONS)[number]['value'];

export type SeriesLevelSummary = {
  series_id: string;
  vote_count: number;
  threshold: number;
  counts: Partial<Record<SeriesLevel, number>> | null;
  derived_level: SeriesLevel | null;
  my_level: SeriesLevel | null;
};

const seriesLevelQueryKey = (seriesId: string | null | undefined, userId?: string) =>
  ['series-level-summary', seriesId, userId ?? null] as const;

const fetchOne = async (seriesId: string): Promise<unknown> => {
  const { data, error } = await supabase.rpc('series_level_summary_p5_v1', {
    p_series_id: seriesId,
  });
  if (error) throw error;
  return data;
};

/** Every summary asked for in the same tick (a list of rows) is one call. One alone uses the single function. */
const loadSummary = batchLoader<string>(200, (ids) =>
  ids.length === 1
    ? fetchOne(ids[0]).then((data) => ({ data: [{ ok: true, data }], error: null }))
    : supabase.rpc('series_level_summaries_batch_v1', { p_series_ids: ids }));

/** The batch function is for signed-in people only; signed out, each id is read alone as before. */
const fetchSummary = async (seriesId: string, signedIn: boolean): Promise<SeriesLevelSummary | null> =>
  ((await (signedIn ? loadSummary(seriesId) : fetchOne(seriesId))) as SeriesLevelSummary | null) ?? null;

/** My own level per series (series_my_levels_p5_v1). A save of a rating drops this key too. */
export const MY_LEVELS_KEY = ['series-my-levels'] as const;

const MY_LEVELS_MAX = 200;

/** Series id -> my level (null = not rated). A series that is not public is left out. */
const fetchMyLevels = async (ids: readonly string[]): Promise<Record<string, unknown>> => {
  const out: Record<string, unknown> = {};
  for (let i = 0; i < ids.length; i += MY_LEVELS_MAX) {
    const { data, error } = await rpcLoose('series_my_levels_p5_v1', { p_series_ids: ids.slice(i, i + MY_LEVELS_MAX) });
    if (error) throw error;
    const body = data as { ok?: boolean; levels?: Record<string, unknown> } | null;
    if (body?.ok !== true || !body.levels) throw new Error('levels_failed');
    Object.assign(out, body.levels);
  }
  return out;
};

/**
 * The first of `seriesIds` this person can rate and has not: one read for all of them. null when there is none, when
 * they cannot rate (signed out, guest) and when the read failed.
 */
export const useFirstUnrated = (seriesIds: readonly (string | null | undefined)[]): { seriesId: string | null; isLoading: boolean } => {
  const { user } = useAuth();
  const canRate = Boolean(user?.id) && !user?.is_anonymous;
  const joined = [...new Set(seriesIds.filter((id): id is string => Boolean(id)))].join(',');
  const ids = useMemo(() => (joined ? joined.split(',') : []), [joined]);
  const query = useQuery({
    queryKey: [...MY_LEVELS_KEY, user?.id ?? null, joined],
    queryFn: () => fetchMyLevels(ids),
    enabled: canRate && ids.length > 0,
    staleTime: 60_000,
  });
  const levels = query.data;
  return { seriesId: (canRate && levels && ids.find((id) => id in levels && !levels[id])) || null, isLoading: query.isLoading };
};

/**
 * The message `rate_series_level_p5_v1` RAISEs when the caller's persona is not
 * complete (admin migration, same day as this). Matched as a substring: PostgREST
 * may wrap it. The server is the authority; the UI gate (ProfileGateContext) is
 * the fast path and can be stale.
 */
export const PROFILE_INCOMPLETE_ERROR = 'profile_incomplete';

export const isProfileIncompleteError = (error: unknown): boolean => {
  const message =
    error instanceof Error ? error.message : String((error as { message?: unknown } | null)?.message ?? '');
  return message.includes(PROFILE_INCOMPLETE_ERROR);
};

/** `saved`: the vote is in. `held`: the server refused it for an incomplete profile; it is stashed. */
export type RateOutcome = 'saved' | 'held';

/**
 * Dancer-rated series level. Only a signed-in, non-anonymous user can rate;
 * the RPC enforces that (and bars the series' own organisers), so `canRate`
 * only decides whether to offer the control, not whether a write is allowed.
 */
export const useSeriesLevelRating = (seriesId: string | null | undefined) => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const key = seriesLevelQueryKey(seriesId, user?.id);

  const query = useQuery({
    queryKey: key,
    queryFn: () => fetchSummary(seriesId as string, Boolean(user?.id)),
    enabled: Boolean(seriesId),
    staleTime: 60_000,
    // The key carries the user id: keep the card on screen while auth resolves
    // (signed-out -> signed-in, same series only). Never carry a signed-in
    // summary over to a signed-out or different-series key.
    placeholderData: (prev, prevQuery) =>
      prevQuery && prevQuery.queryKey[1] === seriesId && prevQuery.queryKey[2] === null ? prev : undefined,
  });

  // The server refused a vote for an incomplete profile (see PROFILE_INCOMPLETE_ERROR).
  // The card shows the SAME disabled-with-reason gate the UI gate shows.
  const [heldForProfile, setHeldForProfile] = useState(false);

  const mutation = useMutation({
    // Offline the default networkMode would hold the vote in silence and send it later (P509).
    networkMode: 'always',
    mutationFn: async (level: SeriesLevel) => {
      const { error } = await supabase.rpc('rate_series_level_p5_v1', {
        p_series_id: seriesId as string,
        p_level: level,
      });
      if (error) throw error;
      return level;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: MY_LEVELS_KEY, refetchType: 'all' });
      // Returned so mutateAsync settles after the fresh summary is in, not before.
      return queryClient.invalidateQueries({ queryKey: ['series-level-summary', seriesId] });
    },
  });

  /**
   * Resolves `saved`, or `held` when the server says the profile is incomplete:
   * the vote is then stashed (pendingLevelRating, sent once the profile is
   * finished), the completion cache is dropped so the UI gate catches up, and
   * nothing raw reaches the screen. Any other error rejects exactly as before.
   */
  const rate = async (level: SeriesLevel): Promise<RateOutcome> => {
    try {
      await mutation.mutateAsync(level);
      setHeldForProfile(false);
      return 'saved';
    } catch (error) {
      if (!isProfileIncompleteError(error) || !seriesId) throw error;
      stashPendingLevelRating({ seriesId, level });
      setHeldForProfile(true);
      void queryClient.invalidateQueries({ queryKey: ['profile-completion'] });
      return 'held';
    }
  };

  return {
    summary: query.data ?? null,
    isLoading: query.isLoading,
    canRate: Boolean(user?.id) && !user?.is_anonymous,
    rate,
    isRating: mutation.isPending,
    rateError: heldForProfile ? null : mutation.error,
    /** The server refused the last vote for an incomplete profile. */
    profileIncomplete: heldForProfile,
  };
};
