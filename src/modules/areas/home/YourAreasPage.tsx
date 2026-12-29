// /account/areas -- "Your areas": one row per area (areaRows, the one mapping) with its status words and ONE
// action. The screen is shared/screens/YourAreas; this file holds the reads and where each tap goes. The page draws
// its own area bar (no site header): the dancer's cream bar, or the pale bar of the area the person came from.
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { useProfileSides } from '@/components/account/profiles/useProfileSides';
import { APP_ME_PATH, ORGANISER_AREA_HOME_PATH } from '@/lib/accountRouting';
import { AREA_PATHS } from '@/lib/areaPaths';
import { useProfileProgress } from '@/modules/organiser/shared/profileProgress';
import { blockedCode } from '../shared/BlockedState';
import { RoleAreaFrame } from '../shared/RoleAreaFrame';
import { AREAS, type Area } from '../shared/look/areas';
import { YourAreas } from '../shared/screens/YourAreas';
import { DANCER_PROFILE_PATH, SIGN_IN_PATH } from '../shared/paths';
import { pageRows } from './areaRows';
import { useAddArea } from './useAddArea';
import { useDancerForAreas } from './useDancerForAreas';
import { useDjName } from './useDjName';
import { REAL_ROLE_WRITERS, fetchMyRoles, myRolesQueryKey, type RoleWriters } from './rolesApi';

const BACK_TO: Record<Area, string> = { dancer: APP_ME_PATH, organiser: ORGANISER_AREA_HOME_PATH, teacher: AREA_PATHS.teacher, dj: AREA_PATHS.dj };

/** The area the person came from: the Switch sheet's "See all your areas" hands it over. */
const fromState = (state: unknown): Area | null => {
  const from = (state as { from?: unknown } | null)?.from;
  return from === 'dancer' || from === 'organiser' || from === 'teacher' || from === 'dj' ? from : null;
};

export interface YourAreasPageProps { writers?: RoleWriters }

export default function YourAreasPage({ writers = REAL_ROLE_WRITERS }: YourAreasPageProps) {
  const { user, signOut } = useAuth();
  const uid = user?.id;
  const navigate = useNavigate();
  const from = fromState(useLocation().state);
  const roles = useQuery({ queryKey: myRolesQueryKey(uid), queryFn: fetchMyRoles });
  // The same progress query the wizard and Home read: the step counts and the No answers.
  const progress = useProfileProgress(null);
  // Switch on: the dancer row states the same "things left" as Me (the server strength), from Me's own cache entry.
  const dancer = useDancerForAreas();
  const { state: sides } = useProfileSides();
  const { ask, sheet } = useAddArea(writers);
  const djName = useDjName(roles.data);
  const blocked = blockedCode(roles.error);

  const state = blocked === 'no_profile' ? 'noProfile' : blocked ? 'signedOut' : roles.data !== undefined ? 'ready' : roles.status === 'error' || roles.fetchStatus === 'paused' ? 'error' : 'loading';
  const rows = state === 'ready'
    ? pageRows({ sides: sides.status === 'ready' ? sides.sides : [], roles: roles.data, progress: progress.data, dancer: dancer.data, dancerPending: dancer.isPending, djName })
    : [];

  return (
    <RoleAreaFrame role={from ?? 'dancer'} testId="your-areas">
      <YourAreas
        state={state}
        from={from}
        rows={rows}
        back={from && from !== 'dancer' ? AREAS[from].word : 'Back to Me'}
        onBack={() => navigate(BACK_TO[from ?? 'dancer'])}
        onOpen={(r) => r.to && navigate(r.to)}
        onAdd={(r) => (r.to ? navigate(r.to) : ask(r.role as 'teacher' | 'dj'))}
        onRetry={() => void roles.refetch()}
        // The session ended under us: signed out first (AuthGuard then asks to sign in and brings them back here).
        onSignIn={() => void signOut().then((o) => { if (o === 'failed') navigate(SIGN_IN_PATH); })}
        onFinishDancer={() => navigate(DANCER_PROFILE_PATH)}
      />
      {sheet}
    </RoleAreaFrame>
  );
}
