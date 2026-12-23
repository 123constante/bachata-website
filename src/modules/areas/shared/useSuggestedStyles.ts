/**
 * DATA file for the teacher styles tick list: the signed-in person's dancer
 * styles as teaching style names. Signed out, still loading, no dancer profile,
 * area closed or any other failed read = nothing to suggest, and no error.
 */
import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { fetchWizardDancer, wizardDancerQueryKey } from '@/modules/organiser/wizard/dancerApi';
import { stylesFromDancer } from './teachingStyles';

const NONE: readonly string[] = [];

export function useSuggestedStyles(): readonly string[] {
  const uid = useAuth().user?.id;
  const dancer = useQuery({ queryKey: wizardDancerQueryKey(uid ?? ''), queryFn: fetchWizardDancer, enabled: !!uid, retry: false });
  // A failed first read has no data; a failed refetch keeps the styles already on screen.
  const favourites = uid ? dancer.data?.favorite_styles : undefined;
  return useMemo(() => (Array.isArray(favourites) ? stylesFromDancer(favourites) : NONE), [favourites]);
}
