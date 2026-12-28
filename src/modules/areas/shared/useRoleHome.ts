// The data of the teacher and DJ home: the reads the area already had, turned into what the drawn screen shows.
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuth } from '@/hooks/useAuth';
import { AREA_PATHS } from '@/lib/areaPaths';
import { buildSignInHref } from '@/lib/authRouting';
import { flags } from '@/lib/featureFlags';
import { eventHref } from '@/lib/seo/eventHref';
import { useProfileProgress } from '@/modules/organiser/shared/profileProgress';
import { fetchWizardDancer, wizardDancerQueryKey } from '@/modules/organiser/wizard/dancerApi';
import { openJourney } from '@/modules/teacher-way-in/journeyDoor';
import { teacherPageHref } from '@/modules/teacher-way-in/paths';
import { areaStatus, isAreaShown } from '../home/areaStatus';
import { fetchMyRoles, myRoleIntentQueryKey, myRolesQueryKey } from '../home/rolesApi';
import { fetchMyLineup, fetchMyRoleDetails, lineupQueryKey, roleDetailsQueryKey } from './areaApi';
import { blockedCode, type BlockedPaths } from './BlockedState';
import { countDates, hiddenWhyOf, homeMain, homeMeasure, homeName, homeState, noName, pageLiveOf, readState, toGigs } from './homeModel';
import { groupLineup } from './LineupList';
import type { Role } from './look/words';
import type { TeacherHomeProps } from './screens/TeacherHome';
import { nextShareable, shareRolePage, shareSeries } from './teacherShare';

/** The "Do you teach / DJ?" ask: open, close, and what happens after an answer is stored. */
export function useAddRole(role: Role) {
  const uid = useAuth().user?.id;
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [asking, setAsking] = useState(false);
  const done = async (yes: boolean) => {
    setAsking(false);
    void qc.invalidateQueries({ queryKey: myRolesQueryKey(uid) });
    void qc.invalidateQueries({ queryKey: myRoleIntentQueryKey(uid) });
    void qc.invalidateQueries({ queryKey: ['my-profile-progress'] });
    // "I teach": the one journey, blanks only. null = this page, as today. Went elsewhere while it was read: not pulled back.
    const from = window.location.pathname;
    const href = yes && role === 'teacher' ? await openJourney({ uid, way: 'add', back: AREA_PATHS.areas }) : null;
    if (href && window.location.pathname === from) navigate(href);
  };
  return { asking, ask: () => setAsking(true), close: () => setAsking(false), done };
}

const publicPageHref = (role: Role, personId: string) => (role === 'dj' ? `/djs/${personId}` : teacherPageHref(personId));

export function useRoleHome(role: Role, paths: { profile: string; blocked: BlockedPaths }, onAdd: () => void): TeacherHomeProps {
  const uid = useAuth().user?.id;
  const navigate = useNavigate();
  const here = useLocation();
  const [showAll, setShowAll] = useState(false);

  const details = useQuery({ queryKey: roleDetailsQueryKey(role, uid), queryFn: () => fetchMyRoleDetails(role) });
  const lineup = useQuery({ queryKey: lineupQueryKey(role, uid), queryFn: () => fetchMyLineup(role) });
  const roles = useQuery({ queryKey: myRolesQueryKey(uid), queryFn: fetchMyRoles });
  // The same progress query Your areas reads: whether the role counts as added is areaStatus's call, not a copy of it.
  const progress = useProfileProgress(null);
  // The dancer half: photo, city and name. The same read and cache the wizard and the finish steps use.
  const dancer = useQuery({ queryKey: wizardDancerQueryKey(uid ?? ''), queryFn: fetchWizardDancer });

  const row = roles.data?.find((r) => r.role === role);
  const status = areaStatus(role, row, progress.data);
  const state = homeState({
    blocked: blockedCode(details.error, lineup.error, dancer.error),
    roles: readState(roles),
    progress: readState(progress),
    details: readState(details),
    dancer: readState(dancer),
    shown: isAreaShown(role, row, progress.data),
    declined: status.kind === 'declined',
  });

  const mine = details.data?.details;
  const dancerId = dancer.data?.profile_id;
  const personId = details.data?.personId ?? (typeof dancerId === 'string' ? dancerId : null);
  const pageLive = pageLiveOf(role, row?.active === true, personId, dancer.data);
  const measured = homeMeasure(role, flags.teacherDancer, mine, dancer.data, row?.complete === true);
  const name = homeName(role, mine, dancer.data);
  const photo = dancer.data?.avatar_url;
  const series = lineup.data ? groupLineup(lineup.data) : [];
  const gigs = toGigs(series);
  const main = homeMain({ pageLive, gigs, gigsState: readState(lineup), detailsLoaded: !!mine, liveMissing: measured.liveMissing });

  const retry = () => {
    for (const q of [roles, progress, details, dancer, lineup]) if (readState(q) === 'error') void q.refetch();
  };
  const edit = () => navigate(paths.profile);
  const tell = () => {
    const next = nextShareable(series);
    if (next) shareSeries(next);
  };
  const sharePage = () => {
    if (pageLive && personId) {
      shareRolePage({ role, name, url: `${window.location.origin}${publicPageHref(role, personId)}` });
      return;
    }
    // Not known to be live: a link that may not open is never sent.
    toast.error('Your page details did not load.');
    retry();
  };

  return {
    role,
    state,
    name: name ?? noName(role),
    photo: typeof photo === 'string' && photo !== '' ? photo : undefined,
    pageLive,
    hiddenWhy: hiddenWhyOf(role, row?.active === true, dancer.data),
    measure: measured,
    detailsFailed: !mine || !dancer.data,
    gigs,
    gigsState: readState(lineup),
    dates: countDates(gigs),
    showAll,
    main,
    onMain: main === 'tell' ? tell : main === 'page' ? sharePage : edit,
    onTell: tell,
    onEdit: edit,
    onSeePage: () => { if (personId) navigate(publicPageHref(role, personId)); },
    onShareGig: (g) => {
      const s = series.find((x) => x.seriesId === g.id);
      if (s) shareSeries(s);
    },
    onOpenGig: (g) => {
      const s = series.find((x) => x.seriesId === g.id);
      if (!s?.slug) return;
      const href = eventHref({ slug: s.slug, event_id: s.seriesId });
      if (/^https?:/.test(href)) window.location.assign(href);
      else navigate(href);
    },
    onShowAll: () => setShowAll(true),
    onRetry: retry,
    onSignIn: () => navigate(buildSignInHref(`${here.pathname}${here.search}`)),
    onFinishDancer: () => navigate(paths.blocked.dancerProfile),
    onAdd,
  };
}
