// The data of the teacher and DJ home: the reads the area already had, turned into what the drawn screen shows.
import { useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuth } from '@/hooks/useAuth';
import { AREA_PATHS, type DetailRow } from '@/lib/areaPaths';
import { buildSignInHref } from '@/lib/authRouting';
import { flags } from '@/lib/featureFlags';
import { eventHref } from '@/lib/seo/eventHref';
import { useProfileProgress } from '@/modules/organiser/shared/profileProgress';
import { fetchWizardDancer, wizardDancerQueryKey } from '@/modules/organiser/wizard/dancerApi';
import { openJourney } from '@/modules/teacher-way-in/journeyDoor';
import { dancerMessageUsUrl } from '@/lib/contactLinks';
import { teacherPageHref } from '@/modules/teacher-way-in/paths';
import { areaStatus, isAreaShown } from '../home/areaStatus';
import { answerDoYou, fetchMyRoles, myRoleIntentQueryKey, myRolesQueryKey, REAL_ROLE_WRITERS, type RoleWriters } from '../home/rolesApi';
import { roleErrorMessage } from './errorCopy';
import { fetchMyLineup, fetchMyRoleDetails, lineupQueryKey, roleDetailsQueryKey } from './areaApi';
import { blockedCode, type BlockedPaths } from './BlockedState';
import { countDates, hiddenWhyOf, homeMain, homeMeasure, homeName, homeState, noName, pageLiveOf, readState, toGigs } from './homeModel';
import { HELP_MESSAGE } from './detailsRows';
import { groupLineup } from './LineupList';
import type { Role } from './look/words';
import type { MyClassesScreenProps } from './screens/MyClassesScreen';
import type { SharePageScreenProps } from './screens/SharePageScreen';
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

export function useRoleHome(
  role: Role,
  paths: { profile: string; blocked: BlockedPaths },
  onAdd: () => void,
  writers: RoleWriters = REAL_ROLE_WRITERS,
): { home: TeacherHomeProps; classes: MyClassesScreenProps; share: SharePageScreenProps } {
  const uid = useAuth().user?.id;
  const navigate = useNavigate();
  const here = useLocation();
  const [showAll, setShowAll] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const [skipping, setSkipping] = useState(false);
  // A second tap before the button greys out must not save twice.
  const skipBusy = useRef(false);
  const qc = useQueryClient();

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
  const address = personId ? `${window.location.origin}${publicPageHref(role, personId)}` : '';
  const main = homeMain({ pageLive, gigs, gigsState: readState(lineup), detailsLoaded: !!mine, liveMissing: measured.liveMissing });

  const retry = () => {
    for (const q of [roles, progress, details, dancer, lineup]) if (readState(q) === 'error') void q.refetch();
  };
  const edit = () => navigate(paths.profile);
  /** Straight to one row of Edit details: Back and Save both come back here. */
  const editRow = (to: DetailRow) => navigate(`${paths.profile}/${to}`, { state: { opened: true, fromHome: true } });
  const area = AREA_PATHS[role];
  const skip = async () => {
    if (skipBusy.current) return;
    skipBusy.current = true;
    setSkipping(true);
    try {
      await answerDoYou(role, false, writers);
      await Promise.all([myRolesQueryKey(uid), myRoleIntentQueryKey(uid), ['my-profile-progress']].map((queryKey) => qc.invalidateQueries({ queryKey })));
    } catch (e) {
      toast.error(roleErrorMessage(e));
    } finally {
      skipBusy.current = false;
      setSkipping(false);
    }
  };
  const tell = () => {
    const next = nextShareable(series);
    if (next) shareSeries(next);
  };
  const sharePage = () => {
    if (pageLive && personId) {
      setCopyFailed(false);
      shareRolePage({ role, name, url: address }, () => setCopyFailed(true));
      return;
    }
    // Not known to be live: a link that may not open is never sent.
    toast.error('Your page details did not load.');
    retry();
  };

  const openGig = (id: string) => {
    const s = series.find((x) => x.seriesId === id);
    if (!s?.slug) return;
    const href = eventHref({ slug: s.slug, event_id: s.seriesId });
    if (/^https?:/.test(href)) window.location.assign(href);
    else navigate(href);
  };
  const shownName = name ?? noName(role);
  const shownPhoto = typeof photo === 'string' && photo !== '' ? photo : undefined;
  const hiddenWhy = hiddenWhyOf(role, row?.active === true, dancer.data);
  const gigsState = readState(lineup);

  return {
    home: {
      role,
      state,
      name: shownName,
      photo: shownPhoto,
      pageLive,
      hiddenWhy,
      measure: measured,
      detailsFailed: !mine || !dancer.data,
      djNamed: typeof mine?.dj_name === 'string' && mine.dj_name.trim() !== '',
      gigs,
      gigsState,
      dates: countDates(gigs),
      main,
      onTell: tell,
      onDetails: edit,
      onRow: editRow,
      onShare: () => navigate(`${area}/share`),
      onClasses: () => navigate(`${area}/classes`),
      onOpenGig: (g) => openGig(g.id),
      onRetry: retry,
      onSignIn: () => navigate(buildSignInHref(`${here.pathname}${here.search}`)),
      onFinishDancer: () => navigate(paths.blocked.dancerProfile),
      onMessage: () => window.open(dancerMessageUsUrl(HELP_MESSAGE[role]), '_blank', 'noopener,noreferrer'),
      onAdd,
      onSkip: () => void skip(),
      skipping,
    },
    classes: {
      role,
      gigs,
      gigsState,
      showAll,
      onOpenGig: (g) => openGig(g.id),
      onShareGig: (g) => {
        const s = series.find((x) => x.seriesId === g.id);
        if (s) shareSeries(s);
      },
      onShowAll: () => setShowAll(true),
      onRetry: retry,
    },
    share: {
      role,
      name: shownName,
      photo: shownPhoto,
      pageLive: dancer.data && mine ? pageLive : null,
      hiddenWhy,
      hasPhoto: !!dancer.data?.avatar_url,
      hasCity: !!dancer.data?.based_city_id,
      address: address.replace(/^https?:\/\//, ''),
      copyFailed,
      onShare: sharePage,
      onSeePage: () => { if (personId) navigate(publicPageHref(role, personId)); },
      onDetails: edit,
      onRow: editRow,
      onRetry: retry,
      loading: readState(details) === 'loading' || readState(dancer) === 'loading',
    },
  };
}
