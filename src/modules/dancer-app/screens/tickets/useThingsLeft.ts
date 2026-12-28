import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { photoOnly } from '@/lib/authRouting';
import { missingProfileFields } from '@/lib/profileCompletion';
import { orderedQuestions, thingsLeft } from '@/modules/setup-profile/questionOrder';
import { readCapped } from '@/modules/setup-profile/useMoreQuestions';
import { DancerApiError } from '../../api/errors';
import { fetchMyDancerEdit } from '../../api/rpc';
import { myDancerEditKey } from '../../api/useMyDancerEdit';

/** What the box under a ticket says. `photo`: only the photo is left, so the "Add your photo" card shows instead. */
export type ThingsLeft = { kind: 'photo' } | { kind: 'box'; left: number; next: string };

/**
 * The basics and musts this person has not answered. Null = no box: nothing left, a read that failed, or `enabled` false
 * (signed out, view-only). Undefined = still reading: no box yet. The basics come from the shared profile read, so a tap on lead or follow
 * counts at once; the musts are the server's list, read again on each visit.
 */
export const useThingsLeft = (enabled: boolean): ThingsLeft | null | undefined => {
  const { user } = useAuth();
  const on = enabled && Boolean(user?.id);
  const profile = useQuery({ queryKey: myDancerEditKey(user?.id), queryFn: fetchMyDancerEdit, enabled: on, retry: false });
  const more = useQuery({ queryKey: ['profile-things-left', user?.id ?? null], queryFn: readCapped, enabled: on, retry: false, networkMode: 'always', refetchOnWindowFocus: false, gcTime: 0 });
  const noProfile = profile.error instanceof DancerApiError && profile.error.code === 'no_profile';
  if (!on) return null;
  // A failed list read says nothing until the profile read settles: null there would send an unfinished buyer to Home.
  if (profile.isPending) return undefined;
  if (more.isError || (profile.isError && !profile.data && !noProfile)) return null;
  if (!more.data || !(profile.data || noProfile)) return undefined;
  const asked = orderedQuestions({ basics: missingProfileFields(profile.data), musts: more.data.more, extras: [] }, []);
  if (asked.musts.length === 0 && photoOnly(asked.basics)) return { kind: 'photo' };
  const box = thingsLeft(asked);
  return box && { kind: 'box', ...box };
};
