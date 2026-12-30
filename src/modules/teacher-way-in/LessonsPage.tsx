// Private lessons in the teacher area (/account/t/lessons, flags.teacherDancer): the same picker as the sign-up journey
// (LessonStep). Every screen saves when it is left; a failed save keeps everything typed, also after a reload.
import { useLayoutEffect, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { TEACHER_LISTING_MESSAGE } from '@/lib/contactLinks';
import { fetchMyRoleDetails, roleDetailsQueryKey, type RoleDetails } from '@/modules/areas/shared/areaApi';
import { DEFAULT_AREA_PATHS } from '@/modules/areas/shared/paths';
import type { MyDancerEdit } from '@/modules/dancer-app/api/types';
import { myDancerEditKey, useMyDancerEdit, usePutMyDancerEdit } from '@/modules/dancer-app/api/useMyDancerEdit';
import { finishSaveError, saveProfileFinish } from '@/modules/setup-profile/profileFinishApi';
import { LessonStep, type LessonScreen } from './LessonStep';
import type { JourneyAnswers } from './draft';
import { lessonPatch, lessonsAnswer } from './journeyState';
import { afterSave, contactToSave } from './lessonSave';
import { hasLessonPicker, readLessonsDraft, writeLessonsDraft } from './lessonsDraft';
import { teacherPageKey } from './FinishedTeacherPage';
import { Loading, NoAnswer, Quiet, faultOf, messageUs, type Fault } from './questionsParts';
import { saveTeacherLessons } from './teacherDancerApi';
import '@/modules/dancer-app/theme/dancer-color.css';
import '@/modules/dancer-app/theme/gigPoster.css';
import './teachWayIn.css';

const SCREENS: readonly LessonScreen[] = ['private', 'p1', 'p2', 'p3'];
const PART: Record<LessonScreen, string | undefined> = { private: undefined, p1: '1 of 3', p2: '2 of 3', p3: '3 of 3' };
const DETAILS = DEFAULT_AREA_PATHS.teacher.profile;
const ROLE_OFF = /no_teacher_role|whatsapp_not_allowed/;
const ROLE_OFF_LINE = 'Your teacher page is switched off, so this was not saved. Message us and we will help.';

export default function LessonsPage() {
  const uid = useAuth().user?.id;
  return uid ? <div className="teach-way"><Picker key={uid} uid={uid} /></div> : null;
}

function Picker({ uid }: { uid: string }) {
  const navigate = useNavigate();
  const { pathname, search, state } = useLocation();
  /** How many history entries this visit added since the details page. Absent = opened from a link or an old tab. */
  const depth = (state as { depth?: number } | null)?.depth ?? 0;
  const qc = useQueryClient();
  const own = useMyDancerEdit({ retry: false });
  const put = usePutMyDancerEdit();
  const role = useQuery({ queryKey: roleDetailsQueryKey('teacher', uid), queryFn: () => fetchMyRoleDetails('teacher'), retry: false, networkMode: 'always' });

  const [j, setJ] = useState<JourneyAnswers>(() => readLessonsDraft(uid));
  const live = useRef(j);
  const [fault, setFault] = useState<(Fault & { on: LessonScreen; off?: boolean }) | null>(null);
  const [busy, setBusy] = useState(false);
  const acting = useRef(false);
  // The phone's Back is not blocked while a save runs: an answer that lands late never moves the person again.
  const at = useRef<string | null>(null);
  // Layout effect (P864): a quick tap must never meet the step before this one and be dropped.
  useLayoutEffect(() => { at.current = pathname + search; return () => { at.current = null; }; }, [pathname, search]);
  const left = () => at.current !== pathname + search;

  const details = role.data?.details;
  const profile = own.data;
  if (!details || !profile) {
    if (!own.isError && !role.isError) return <Loading />;
    return <NoAnswer text={faultOf(role.error ?? own.error).text} busy={own.isFetching || role.isFetching} onRetry={() => { void own.refetch(); void role.refetch(); }} />;
  }
  // The database does not have the new answers yet: the details page asks the questions of today.
  if (!hasLessonPicker(details)) return <Navigate to={DETAILS} replace />;

  const open: readonly LessonScreen[] = lessonsAnswer(j, details) === 'yes' ? SCREENS : ['private'];
  const step = open.find((s) => s === new URLSearchParams(search).get('step')) ?? 'private';
  const shown = fault?.on === step ? fault : null;

  const change = (p: Partial<JourneyAnswers>) => {
    live.current = { ...live.current, ...p };
    writeLessonsDraft(uid, live.current);
    setJ(live.current);
    setFault(null);
  };
  const leave = () => {
    writeLessonsDraft(uid, null);
    if (depth > 0) navigate(-depth);
    else navigate(DETAILS, { replace: true });
  };
  const back = () => {
    if (acting.current) return;
    if (depth > 0) return navigate(-1);
    const before = SCREENS[SCREENS.indexOf(step) - 1];
    navigate(before ? `${pathname}?step=${before}` : DETAILS, { replace: true });
  };

  const save = async () => {
    if (acting.current) return;
    acting.current = true;
    setBusy(true);
    setFault(null);
    const detailsNow = () => qc.getQueryData<RoleDetails>(roleDetailsQueryKey('teacher', uid))?.details ?? details;
    try {
      if (step === 'p3') {
        const mine = qc.getQueryData<MyDancerEdit>(myDancerEditKey(uid)) ?? profile;
        const typed = contactToSave(live.current, detailsNow(), mine);
        if (typed) {
          await saveProfileFinish(typed);
          put({ ...mine, ...typed });
        }
      }
      const patch = lessonPatch(step, live.current, detailsNow());
      if (Object.keys(patch).length > 0) {
        await saveTeacherLessons(patch);
        const next = afterSave(detailsNow(), patch);
        qc.setQueryData<RoleDetails>(roleDetailsQueryKey('teacher', uid), (r) => (r ? { ...r, details: next } : r));
      }
      void qc.invalidateQueries({ queryKey: teacherPageKey(profile.profile_id) });
      if (left()) return;
      const to = lessonsAnswer(live.current, detailsNow()) === 'yes' ? SCREENS[SCREENS.indexOf(step) + 1] : undefined;
      if (to) navigate(`${pathname}?step=${to}`, { state: { depth: depth > 0 ? depth + 1 : 0 }, replace: depth === 0 });
      else leave();
    } catch (e) {
      const message = e instanceof Error ? e.message : '';
      if (ROLE_OFF.test(message)) setFault({ on: step, plain: true, off: true, text: ROLE_OFF_LINE });
      else if (/invalid_(whatsapp|instagram)/.test(message)) setFault({ on: step, plain: true, text: finishSaveError(e) });
      else setFault({ ...faultOf(e), on: step });
    } finally {
      acting.current = false;
      setBusy(false);
    }
  };

  return (
    <>
      <LessonStep
        step={step}
        n={PART[step]}
        j={j}
        details={details}
        contacts={profile}
        busy={busy}
        fault={shown}
        onChange={change}
        onRefuse={(text) => setFault({ on: step, plain: true, text })}
        onSave={() => void save()}
        onSkip={leave}
        onBack={back}
      />
      {shown?.off ? <div className="dancer-app" data-look="poster" style={{ flex: 'none', minHeight: 0 }}><div className="poster-signup" style={{ minHeight: 0 }}><Quiet onClick={() => messageUs(TEACHER_LISTING_MESSAGE)}>Message us</Quiet></div></div> : null}
    </>
  );
}
