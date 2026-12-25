import { useEffect, useReducer, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { fetchProfileCompletion, profileCompletionQueryKey } from '@/hooks/useProfileCompletion';
import { getSupabase } from '@/integrations/supabase/getSupabase';
import { rpcLoose } from '@/integrations/supabase/rpcLoose';
import { GOING_RPC } from './goingRpc';
import type { GoingNightStatus, GoingStateKind, GoingView, GoingViewer } from './goingState';

/**
 * "I'm going" remembered across sign-in (owner clicked 2026-12-17): the tap on
 * "Sign in to say you're going" stores THIS night on the device; back on that
 * night's page, signed in, with a complete profile (asked fresh), the existing
 * save (useNightGoing -> set_my_going_v1) runs once. Never read from a URL.
 *
 * Rules (brief job C): 2 hours (time to make an account and a profile) until a
 * fresh check finds the signed-in account complete, then 30 minutes from the tap
 * (a new account cannot be told apart before its profile exists, and AuthCallback
 * may send it through the questions first); tied to the first account; cleared on sign-out,
 * "Continue browsing", success or a refusal the box shows. Storage blocked = no intent.
 */
export const GOING_INTENT_KEY = 'going_intent_v1';
export const GOING_INTENT_TTL_MS = 30 * 60 * 1000;
export const GOING_INTENT_NEW_ACCOUNT_TTL_MS = 2 * 60 * 60 * 1000;

export type GoingIntent = {
  eventId: string | null;
  occurrenceId: string;
  /** When the dancer tapped (ms). */
  at: number;
  /** The first account that signed in after the tap. */
  userId: string | null;
  /**
   * The first fresh check: 'complete' = the 30-minute window; 'unfinished' (a new
   * account) keeps 2 hours for good, also once the profile is finished.
   */
  profile: 'complete' | 'unfinished' | null;
};

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
const local = (): Store | null => {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
};

const save = (i: GoingIntent, s: Store | null): boolean => {
  try {
    if (!s) return false;
    s.setItem(GOING_INTENT_KEY, JSON.stringify(i));
    return true;
  } catch {
    return false;
  }
};

export const clearGoingIntent = (s: Store | null = local()): void => {
  try {
    s?.removeItem(GOING_INTENT_KEY);
  } catch {
    /* nothing to clear */
  }
};

/** The ONE writer: the tap on the signed-out Going button. `unfinishedUserId`: a signed-in dancer who leaves only to
 *  add a photo -- tied to that account at once, and stored as an unfinished account's tap, so it keeps the 2 hours. */
export const writeGoingIntent = (night: { eventId: string | null; occurrenceId: string; unfinishedUserId?: string | null }, s: Store | null = local(), now = Date.now()): boolean =>
  save({ eventId: night.eventId, occurrenceId: night.occurrenceId, at: now, userId: night.unfinishedUserId ?? null, profile: night.unfinishedUserId ? 'unfinished' : null }, s);

/** The stored intent, or null; a malformed or expired one is removed. */
export const readGoingIntent = (s: Store | null = local(), now = Date.now()): GoingIntent | null => {
  let raw: string | null = null;
  try {
    raw = s?.getItem(GOING_INTENT_KEY) ?? null;
  } catch {
    return null;
  }
  if (!raw) return null;
  let p: Partial<GoingIntent> | null = null;
  try {
    p = JSON.parse(raw) as Partial<GoingIntent> | null;
  } catch {
    /* dropped below */
  }
  const ok =
    p && typeof p.occurrenceId === 'string' && p.occurrenceId && typeof p.at === 'number' &&
    (p.eventId === null || typeof p.eventId === 'string') && (p.userId === null || typeof p.userId === 'string') &&
    (p.profile === null || p.profile === 'complete' || p.profile === 'unfinished');
  const ttl = p?.profile === 'complete' ? GOING_INTENT_TTL_MS : GOING_INTENT_NEW_ACCOUNT_TTL_MS;
  if (!ok || now - (p!.at as number) > ttl || now < (p!.at as number)) {
    clearGoingIntent(s);
    return null;
  }
  return p as GoingIntent;
};

/** Tie the intent to the first account that signs in; another account drops it. */
const bindGoingIntent = (userId: string, s: Store | null = local(), now = Date.now()): GoingIntent | null => {
  const i = readGoingIntent(s, now);
  if (!i) return null;
  if (i.userId && i.userId !== userId) {
    clearGoingIntent(s);
    return null;
  }
  if (!i.userId) save({ ...i, userId }, s);
  return { ...i, userId };
};

/** What the fresh check found; complete = the 30-minute window (may expire it at once). */
const setGoingIntentProfile = (complete: boolean, s: Store | null = local(), now = Date.now()): GoingIntent | null => {
  const i = readGoingIntent(s, now);
  if (!i) return null;
  if (i.profile === null || (!complete && i.profile === 'complete')) save({ ...i, profile: complete ? 'complete' : 'unfinished' }, s);
  return readGoingIntent(s, now);
};

/** The must-answer questions are saved and only optional ones follow: the remembered tap happens now, not after them.
 *  A refusal or no signal keeps it, and the night's page tries again. */
export const sendGoingIntentNow = async (userId: string | undefined): Promise<void> => {
  const i = userId ? bindGoingIntent(userId) : null;
  if (!i) return;
  try {
    const { error } = await rpcLoose(GOING_RPC.set, { p_occurrence_id: i.occurrenceId, p_going: true });
    if (!error) clearGoingIntent();
  } catch {
    /* kept for the night's page */
  }
};

// Its own auth listener: sign-out clears, sign-in binds the first account.
let listening = false;
const listenForGoingIntentAuth = (): void => {
  if (listening || typeof window === 'undefined') return;
  listening = true;
  getSupabase()
    .then((sb) =>
      sb.auth.onAuthStateChange((event, session) => {
        if (event === 'SIGNED_OUT') clearGoingIntent();
        else if (session?.user && !session.user.is_anonymous) bindGoingIntent(session.user.id);
      }),
    )
    .catch(() => {
      listening = false;
    });
};

type GoingIntentPhase = 'idle' | 'checking' | 'complete' | 'incomplete' | 'sent' | 'done';
type GoingIntentStep = 'none' | 'clear' | 'check' | 'save' | 'success' | 'refused' | 'refused_keep';

type GoingIntentFacts = {
  intent: GoingIntent | null;
  occurrenceId: string | null;
  /** A signed-in, non-guest account; null otherwise. */
  userId: string | null;
  viewerKind: GoingViewer['kind'];
  night: GoingNightStatus;
  state: GoingStateKind;
  going: boolean;
  busy: boolean;
  mineError: boolean;
  phase: GoingIntentPhase;
};

/** What to do with the stored intent now. Pure. */
const goingIntentStep = (f: GoingIntentFacts): GoingIntentStep => {
  if (!f.intent || !f.occurrenceId || f.intent.occurrenceId !== f.occurrenceId) return 'none';
  if (!f.userId || f.viewerKind === 'loading' || f.viewerKind === 'signed_out' || f.viewerKind === 'anonymous') return 'none';
  if (f.intent.userId && f.intent.userId !== f.userId) return 'clear';
  // A save in flight (optimistic "going"): nothing is decided until it settles.
  if (f.busy) return 'none';
  if (f.phase === 'sent') {
    if (f.going) return 'success';
    // The server said the profile is unfinished: keep it for when it is.
    return f.state === 'profile_unfinished' ? 'refused_keep' : 'refused';
  }
  if (f.phase === 'checking' || f.phase === 'done') return 'none';
  if (f.night !== 'live') return 'clear';
  if (f.mineError || f.state === 'loading') return 'none';
  if (f.going) return 'clear';
  if (f.phase === 'idle') return 'check';
  if (f.phase === 'complete') return f.state === 'can_tap' ? 'save' : 'none';
  return 'none';
};

// One check or save in flight per device tab, whatever mounts.
let inFlight = false;
// Mounted pages: one that skipped its check (another was in flight) looks again when that one ends.
const waiting = new Set<() => void>();

/** Runs the stored intent through the page's own going hook (one tap, never a second path). */
export const useGoingIntentAutoSave = (a: {
  occurrenceId: string | null;
  night: GoingNightStatus;
  viewer: GoingViewer;
  view: GoingView;
  mineError: boolean;
  tap: () => void;
}): void => {
  const { user } = useAuth();
  const qc = useQueryClient();
  const userId = user && !user.is_anonymous ? user.id : null;
  const [phase, setPhase] = useReducer((_: GoingIntentPhase, next: GoingIntentPhase) => next, 'idle');
  const live = useRef(true);
  const [turn, lookAgain] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    live.current = true;
    waiting.add(lookAgain);
    listenForGoingIntentAuth();
    return () => {
      live.current = false;
      waiting.delete(lookAgain);
    };
  }, []);
  // A profile finished while this page stayed open: ask again.
  useEffect(() => {
    if (phase === 'incomplete' && a.viewer.kind === 'finished') setPhase('idle');
  }, [phase, a.viewer.kind]);

  const intent = readGoingIntent();
  const step = goingIntentStep({
    intent, occurrenceId: a.occurrenceId, userId, viewerKind: a.viewer.kind, night: a.night,
    state: a.view.state, going: a.view.going, busy: a.view.control.busy, mineError: a.mineError, phase,
  });
  const { tap } = a;
  useEffect(() => {
    const end = (p: GoingIntentPhase) => {
      inFlight = false;
      if (live.current) setPhase(p);
      waiting.forEach((wake) => wake());
    };
    if (step === 'clear') clearGoingIntent();
    else if (step === 'success' || step === 'refused') {
      clearGoingIntent();
      end('done');
    } else if (step === 'refused_keep') {
      setGoingIntentProfile(false);
      end('incomplete');
    } else if (step === 'save') {
      setPhase('sent');
      tap();
    } else if (step === 'check' && userId && !inFlight) {
      inFlight = true;
      setPhase('checking');
      if (!bindGoingIntent(userId)) return end('done');
      // FRESH: never the cached gate.
      qc.fetchQuery({ queryKey: profileCompletionQueryKey(userId), queryFn: () => fetchProfileCompletion(), staleTime: 0 })
        .then((c) => {
          const complete = c.status === 'complete';
          if (!setGoingIntentProfile(complete)) return end('done');
          end(complete ? 'complete' : 'incomplete');
        })
        .catch(() => end('done'));
    }
  }, [step, userId, qc, tap, turn]);
};
