// Prototype only. Made-up data; nothing is sent anywhere.
// vite.config.ts hands this file to every import of the real client, of Home's two data hooks and of the
// event page's two going hooks; and, for the app frame's copy only, to "who is signed in" and its profile read.
import { useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { MyDancerEdit } from '@/modules/dancer-app/api/types';
// The file itself, never the '@/modules/going' barrel: the barrel hands its two hook files back to this one.
import { goingStateFor } from '@/modules/going/goingState';

export type Mode = 'one' | 'loading' | 'error' | 'slow' | 'signedout' | 'refused' | 'offline' | 'ended' | 'closed' | 'zero';

/** Which case the bar picked. main.tsx sets it before each draw. */
export const state: { mode: Mode; saved: boolean; intent: boolean } = { mode: 'one', saved: false, intent: false };

/** How long the "slow phone" case waits before Home knows its answer. */
export const SLOW_MS = 2500;

/** A made-up dancer with only the photo and three small things missing: Home says "55%, 4 things left". */
export const dancer: MyDancerEdit = {
  profile_id: 'made-up-profile',
  user_id: 'made-up-user',
  display_name: 'Maya',
  first_name: 'Maya',
  surname: 'Reyes',
  hide_surname_publicly: true,
  based_city_id: 'made-up-city',
  city_name: 'London',
  dance_role: 'Follower',
  nationality: null,
  languages: [],
  bio: null,
  instagram: null,
  facebook: null,
  website_url: null,
  whatsapp: null,
  show_whatsapp_publicly: false,
  avatar_url: null,
  dance_started_year: null,
  favorite_styles: [],
  favorite_songs: [],
  achievements: [],
  achievements_dated: [],
  other_roles: [],
  buyer_roles: [],
  is_active: true,
  erase_requested_at: null,
  linked_from_admin: false,
  complete: false,
  strength: { pct: 55, next_step: 'photo', missing: ['photo', 'started_year', 'styles', 'bio_social'] },
};

/** Maya as she is now: with her photo once the photo screen has saved it. */
export const me = (): MyDancerEdit => state.saved
  ? { ...dancer, complete: true, avatar_url: 'made-up.jpg', strength: { pct: 70, next_step: 'started_year', missing: ['started_year', 'styles', 'bio_social'] } }
  : dancer;

/** True while the picked case has no answer yet: for ever on "Still waiting", SLOW_MS on "Slow phone". */
const useWaiting = (): boolean => {
  const [waiting, setWaiting] = useState(state.mode === 'loading' || state.mode === 'slow');
  useEffect(() => {
    if (state.mode !== 'slow') return undefined;
    const t = setTimeout(() => setWaiting(false), SLOW_MS);
    return () => clearTimeout(t);
  }, []);
  return waiting;
};

/** Stands in for "who is signed in", for the app frame only (vite.config.ts): a signed-in dancer. */
export const useAuth = () => ({ user: { id: 'made-up-user' } });

/**
 * Stands in for the app frame's read of the dancer's own profile (vite.config.ts, that file only): Maya; after the
 * wait on "Slow phone"; never on "Still waiting"; a failed read on the error case.
 */
export const fetchMyDancerEdit = (): Promise<MyDancerEdit> => {
  if (state.mode === 'loading') return new Promise(() => {});
  if (state.mode === 'error') return Promise.reject(new Error('made-up: the profile did not load'));
  if (state.mode === 'slow') return new Promise((ok) => { setTimeout(() => ok(me()), SLOW_MS); });
  return Promise.resolve(me());
};

/** Stands in for the real ticket read: no ticket; "loading" while the case says so. */
export function useTicketCard(): { view: { kind: 'loading' } | { kind: 'none' }; retry: () => void } {
  const waiting = useWaiting();
  return { view: waiting ? { kind: 'loading' } : { kind: 'none' }, retry: () => {} };
}

// One object per answer, so the event page's hooks see the same viewer on every draw.
const SIGNED_OUT = { kind: 'signed_out' } as const;
const NOT_KNOWN_YET = { kind: 'loading' } as const;
const PHOTO_MISSING = { kind: 'unfinished', missing: ['avatar_url'] } as const;
const FINISHED = { kind: 'finished' } as const;

/** Stands in for the photo screen's read of the profile. */
export const useMyDancerEdit = () => {
  const waiting = useWaiting();
  return { data: waiting ? undefined : me(), isLoading: waiting, isError: false, refetch: nothingToDo };
};
/** Stands in for its write into the cache. */
export const usePutMyDancerEdit = () => {
  const client = useQueryClient();
  return (): void => { state.saved = true; void client.invalidateQueries(); };
};

/** Stands in for the event page's "who is looking": signed in, every required answer given except the photo. */
export const useGoingViewer = () => {
  const waiting = useWaiting();
  if (state.mode === 'signedout') return SIGNED_OUT;
  if (waiting) return NOT_KNOWN_YET;
  return state.saved ? FINISHED : PHOTO_MISSING;
};

/** Stands in for the real way-back read (the real useNightGoing uses it; nothing here does). */
export const useGoingReturnTo = (): string => '/event';

const NO_FACES: never[] = [];
const nothingToDo = (): void => {};

/**
 * Stands in for the event page's going read and save: nobody is going yet, so the box says "1st / will it be you?"
 * with no faces (no door into the who's-going list), and a tap saves nothing.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- prototype only: the real argument types live in the hook this replaces
export const useNightGoing = (args: { viewer: any; night: any }) => {
  const view = useMemo(
    () => goingStateFor({ viewer: args.viewer, night: args.night, going: state.saved && state.intent, count: state.saved && state.intent ? 1 : 0, returnTo: null }),
    [args.viewer, args.night],
  );
  return {
    view,
    count: state.saved && state.intent ? 1 : 0,
    countKnown: true,
    peopleCount: state.saved && state.intent ? 1 : 0,
    faces: NO_FACES,
    peopleLoading: false,
    peopleError: false,
    refetchPeople: nothingToDo,
    mineError: false,
    retryMine: nothingToDo,
    tap: nothingToDo,
  };
};

// The real going file's other names. Screens this mockup never opens import them (the who's-going list, the
// organiser's going totals), so they only have to exist.
export const goingKeys = new Proxy({}, { get: () => () => ['made-up'] });
export const invalidateGoing = async (): Promise<void> => {};
export const useNightsGoingFaces = () => ({ data: undefined, isLoading: false, isError: false, refetch: nothingToDo });
export const useMyGoing = () => ({ data: undefined, isLoading: false, isError: false, refetch: nothingToDo });

/** Stands in for the real going list: a dancer who has not been out yet. */
export const useMyNights = () => ({
  on: true,
  isLoading: false,
  isError: false,
  retry: () => {},
  todayKey: '2026-12-23',
  nights: { past: [], upcoming: [] },
  goingCount: 0,
});

const nothing = async () => ({ data: null, error: null });
export const supabase: any = {
  rpc: nothing,
  functions: { invoke: nothing },
  auth: {
    getSession: async () => ({ data: { session: null }, error: null }),
    getUser: async () => ({ data: { user: null }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
  },
};
export const getSupabase = async () => supabase;
