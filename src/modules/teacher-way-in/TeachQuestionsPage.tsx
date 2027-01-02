// /teach/questions (flags.teacherWayIn), after /teach: the teacher questions, then the live sign-up's dancer questions with
// no saved answer, then the finished page. The step is in the address, so the phone's Back is one step. For a page made
// here nothing about teaching is saved before ensure_my_teaching_role_v2: save_my_role_v1 would make the page itself and
// so walk past the "already listed" check.
import { useEffect, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { AREA_PATHS } from '@/lib/areaPaths';
import { TEACHER_LISTING_MESSAGE, dancerMessageUsUrl } from '@/lib/contactLinks';
import { flags } from '@/lib/featureFlags';
import { personPublicName } from '@/lib/personPublicName';
import { currentPersonId } from '@/lib/personScopedStorage';
import { TEACHER_NOT_FOUND, fetchTeacherProfile } from '@/lib/teacherProfileData';
import { validStartYear } from '@/lib/yearsDancing';
import { answerDoYou } from '@/modules/areas/home/rolesApi';
import { MALFORMED, fetchMyRoleDetails, roleDetailsQueryKey, saveMyRole, type RoleDetails } from '@/modules/areas/shared/areaApi';
import { diffDelta } from '@/modules/dancer-app/api/delta';
import { saveMyBuyerRoles } from '@/modules/dancer-app/api/rpc';
import type { DancerDelta, MyDancerEdit } from '@/modules/dancer-app/api/types';
import { myDancerEditKey, useMyDancerEdit, usePutMyDancerEdit } from '@/modules/dancer-app/api/useMyDancerEdit';
import { firstNameProblem } from '@/modules/dancer-app/firstNameRule';
import { partnerDelta, partnerPosterBase, type PartnerDraftV3 } from '@/modules/dancer-app/screens/onboarding/modelV3';
import { clearPosterDraft } from '@/modules/dancer-app/screens/onboarding/posterDraft';
import { PosterLead, PosterPartner, PosterPartnerSheet, PosterYears } from '@/modules/dancer-app/screens/onboarding/PosterSteps';
import { useFaceSend } from '@/modules/dancer-app/screens/photo/useFaceSend';
import '@/modules/dancer-app/theme/dancer-color.css';
import '@/modules/dancer-app/theme/gigPoster.css';
import './teachWayIn.css';
import { ensureTeachingRole, searchUnclaimedTeachers } from './api';
import { cityDraft, NO_ANSWERS, TEACH_QUESTIONS_PATH, clearTeachDraft, readTeachDraft, writeTeachDraft, type TeachAnswers, type TeachDraft, type TeachQuestion } from './draft';
import { TEACH_PATH, teachYouHref } from './paths';
import { YEARS_PROBLEM, nameDelta, parseTeachYears, planSteps, privateOptions, savedPrivate, savedStyles, savedYears, styleOptions, teacherPatch } from './questionsState';
import { Loading, NoAnswer, Poster, Problem, faultOf, flip, type Entry, type Fault } from './questionsParts';
import { journeyDue, journeyOn, startJourney } from './journeyDoor';
import { readMissingV3 } from './teacherDancerApi';
import { TeacherDancerJourney } from './TeacherDancerJourney';
import { keepTeachState, readTeachState } from './teachState';
import { TeachCity, TeachPhoto } from './views/CityAndPhoto';
import { Finished, MessageUs, PageOff, TeachName } from './views/JoinScreens';
import { TeachList } from './views/Journey';
import { TeachYears } from './views/JoinQuestions';
import { ALSO_CALLED, styleGroups } from '@/modules/areas/shared/teachingStyles';
import { refusalLine } from './words';

const HELP_URL = dancerMessageUsUrl(TEACHER_LISTING_MESSAGE);
const HELP = <MessageUs href={HELP_URL} />;

/** "Sign in again": the answers wait in this page's memory, never on the phone, until the same person is back. */
let signingBack: (TeachDraft & { uid: string }) | null = null;

export default function TeachQuestionsPage() {
  const { user, authStatus, retryAuth } = useAuth();
  const uid = user && !user.is_anonymous ? user.id : null;
  const [stored, setStart] = useState(readTeachDraft);
  const start = stored ?? (uid && signingBack?.uid === uid ? signingBack : null);
  // Back again, or a draft written before the id was known: from here on it says whose it is.
  if (uid && start && (!stored || !start.uid)) setStart({ ...start, uid });
  useEffect(() => {
    if (!uid) return;
    // The questions below may have written a newer one already.
    if (start && !readTeachDraft()?.uid) writeTeachDraft({ ...start, uid });
    signingBack = null;
  }, [uid]); // eslint-disable-line react-hooks/exhaustive-deps
  const { search } = useLocation();
  const adding = journeyOn() && new URLSearchParams(search).has('add');
  if (authStatus === 'resolving') return <div className="teach-way"><Loading /></div>;
  if (authStatus === 'unavailable') return <div className="teach-way"><NoAnswer text={refusalLine('offline')} onRetry={retryAuth} /></div>;
  if (uid && adding) return <div className="teach-way"><AddTeaching uid={uid} onStart={() => setStart(readTeachDraft())} /></div>;
  if (!uid || !start || (start.uid && start.uid !== uid)) return <Navigate to={TEACH_PATH} replace />;
  return <div className="teach-way">{flags.teacherDancer && !start.q?.steps ? <WhichJourney uid={uid} start={start} /> : <Questions uid={uid} start={start} />}</div>;
}

/** ADD_TEACHING_HREF: a signed-in person says they teach. Nothing to ask, or no clear answer: /teach, as today. */
function AddTeaching({ uid, onStart }: { uid: string; onStart: () => void }) {
  const navigate = useNavigate();
  useEffect(() => {
    let live = true;
    void journeyDue(uid, 'add').then((due) => {
      if (!live) return;
      if (!due) return navigate(TEACH_PATH, { replace: true });
      const href = startJourney({ uid, way: 'add', back: '/teachers' }, due);
      onStart();
      navigate(href, { replace: true });
    });
    return () => { live = false; };
  }, [uid]); // eslint-disable-line react-hooks/exhaustive-deps
  return <Loading />;
}

/** The teacher + dancer journey needs the server's list. The database not there yet = today's questions, never an error screen. */
function WhichJourney({ uid, start }: { uid: string; start: TeachDraft }) {
  const known = !!start.j?.plan;
  const list = useQuery({ queryKey: ['teach-missing', uid], queryFn: readMissingV3, enabled: !known, retry: false, networkMode: 'always', refetchOnMount: 'always', refetchOnWindowFocus: false, refetchOnReconnect: false, gcTime: 0 });
  // The first answer decides: a journey never changes under the person.
  const [decided, setDecided] = useState<string[] | 'absent' | null>(null);
  if (!known && !decided && list.isFetchedAfterMount && list.data) setDecided(list.data);
  if (known) return <TeacherDancerJourney uid={uid} start={start} missing={null} />;
  if (decided === 'absent') return <Questions uid={uid} start={start} />;
  if (decided) return <TeacherDancerJourney uid={uid} start={start} missing={decided} />;
  if (list.isError) return <NoAnswer text={faultOf(list.error).text} busy={list.isFetching} onRetry={() => void list.refetch()} />;
  return <Loading />;
}

function Questions({ uid, start }: { uid: string; start: TeachDraft }) {
  const navigate = useNavigate();
  const { search, state } = useLocation();
  const entry = state as Entry;
  const qc = useQueryClient();
  const params = new URLSearchParams(search);

  // ---- the answers, kept in this tab ------------------------------------------------------
  const [draft, setDraft] = useState(start);
  const live = useRef(start);
  const q = draft.q ?? NO_ANSWERS;
  const keep = (p: Partial<TeachAnswers>) => {
    live.current = { ...live.current, uid, q: { ...(live.current.q ?? NO_ANSWERS), ...p } };
    writeTeachDraft(live.current);
    setDraft(live.current);
  };

  // ---- what is saved already --------------------------------------------------------------
  const own = useMyDancerEdit({ refetchOnMount: 'always', retry: false });
  const put = usePutMyDancerEdit();
  const profile = own.data;
  const role = useQuery({ queryKey: roleDetailsQueryKey('teacher', uid), queryFn: () => fetchMyRoleDetails('teacher'), retry: false, networkMode: 'always', refetchOnMount: 'always' });
  // The claimed page must be the one the account now edits: never write one person's answers on another's page.
  const wrongPage = !!profile && draft.listed && profile.profile_id !== draft.profileId;
  // The first plan waits for a fresh read: before a claim the account had another profile.
  const settled = !!profile && !!role.data && !wrongPage && (!!q.steps || (!own.isFetching && !role.isFetching));
  const steps = q.steps ?? (settled ? planSteps(profile, draft.listed) : null);
  const plan = steps?.join();
  useEffect(() => { if (plan && !live.current.q?.steps) keep({ steps: plan.split(',') as TeachQuestion[] }); }, [plan]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- the step ---------------------------------------------------------------------------
  const asked = steps?.indexOf(params.get('step') as TeachQuestion) ?? -1;
  const inReach = asked >= 0 && asked <= q.at;
  const at = inReach ? asked : Math.min(q.at, (steps?.length ?? 1) - 1);
  const step = steps?.[at] ?? null;
  const sheet = step === 'partner' && params.get('sheet') === '1';
  const hrefOf = (s: string) => `${TEACH_QUESTIONS_PATH}?step=${s}`;
  const firstBack = draft.listed && draft.profileId ? teachYouHref(draft.profileId) : TEACH_PATH;
  const finished = q.done !== null;
  const settle = !!step && !finished && !inReach;
  useEffect(() => { if (settle) navigate(hrefOf(step!), { replace: true, state }); }, [settle, step]); // eslint-disable-line react-hooks/exhaustive-deps
  // Opened with nothing of ours behind it: put /teach there, so the phone's Back stays on the site.
  const seeded = useRef(false);
  const alone = !!step && inReach && !finished && (window.history.state as { idx?: number } | null)?.idx === 0;
  useEffect(() => {
    if (!alone || seeded.current) return;
    seeded.current = true;
    navigate(firstBack, { replace: true });
    navigate(hrefOf(step!), { state });
  }, [alone]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { window.scrollTo(0, 0); }, [step, finished]);

  // The phone's Back is not blocked while a save runs: an answer that lands late never moves the person again.
  const onStep = useRef<TeachQuestion | null>(null);
  useEffect(() => { onStep.current = step; return () => { onStep.current = null; }; }, [step]);
  const left = () => onStep.current !== step;
  const [busy, setBusy] = useState(false);
  /** Kept with its question: on another question it is not shown. */
  const [problem, setProblem] = useState<(Fault & { on: TeachQuestion | null }) | null>(null);
  const fault = problem?.on === step ? problem : null;
  const setFault = (f: Fault | null) => setProblem(f && { ...f, on: step });
  const acting = useRef(false);
  const run = async (work: () => Promise<void>) => {
    if (acting.current) return;
    acting.current = true;
    setBusy(true);
    setFault(null);
    try {
      await work();
    } catch (e) {
      setFault(faultOf(e));
    } finally {
      acting.current = false;
      setBusy(false);
    }
  };
  const back = () => {
    if (acting.current) return;
    if (entry?.teachPushed) navigate(-1);
    else navigate(at > 0 && steps ? hrefOf(steps[at - 1]) : firstBack, { replace: true });
  };
  /** The profile as last saved: a photo saved a moment ago is not in this render yet. */
  const fresh = (): MyDancerEdit => qc.getQueryData<MyDancerEdit>(myDancerEditKey(uid)) ?? profile!;

  const historyIdx = () => (window.history.state as { idx?: number } | null)?.idx ?? 0;

  // ---- saving -----------------------------------------------------------------------------
  const detailsNow = () => qc.getQueryData<RoleDetails>(roleDetailsQueryKey('teacher', uid))?.details ?? {};
  const saveTeacher = async () => {
    const patch = teacherPatch(live.current.q ?? NO_ANSWERS, detailsNow());
    if (Object.keys(patch).length === 0) return;
    const { personId, details } = await saveMyRole('teacher', patch);
    qc.setQueryData<RoleDetails>(roleDetailsQueryKey('teacher', uid), { role: 'teacher', personId, details });
  };

  /** After the last question. Every call is safe to send twice, so "Try again" starts from the top. */
  const finish = async () => {
    const mine = fresh();
    const roles = mine.buyer_roles.length ? mine.buyer_roles : (['dancer'] as const);
    const next = await saveMyBuyerRoles([...new Set([...roles, 'teacher' as const])], mine);
    if (next !== mine) put(next);
    // Also lifts an old "No, I do not teach".
    await answerDoYou('teacher', true);
    if (!draft.listed) {
      const status = await ensureTeachingRole(live.current.q?.notMe ?? false);
      if (status === 'incomplete') {
        // Something the page needs is not saved: ask what is missing, from the server's own answer.
        const { data } = await own.refetch();
        const rest = data ? planSteps(data, true).filter((s) => ['city', 'lead', 'face'].includes(s)) : [];
        const missing: TeachQuestion[] = data && firstNameProblem(data.first_name ?? '') ? ['name', ...rest] : rest;
        if (left()) return;
        if (!missing.length) throw new Error('unknown_answer');
        keep({ steps: missing, at: 0 });
        return navigate(hrefOf(missing[0]), { replace: true });
      }
      if (status === 'possible_duplicate') return offerListedPage(mine);
    }
    await saveTeacher();
    if (left()) return;
    // The page itself answers whether the role is on; no answer = the usual finished page.
    const off = await fetchTeacherProfile(mine.profile_id).then(() => false, (e: Error) => e?.message === TEACHER_NOT_FOUND);
    if (left()) return;
    keep({ done: { off } });
    void qc.invalidateQueries({ queryKey: ['teacher-page-state'] });
    // Phone Back from the finished page leaves in one press: drop the question entries behind it.
    const pushed = historyIdx() - (live.current.q?.from ?? historyIdx());
    if (pushed > 0) navigate(-pushed);
    else navigate(hrefOf('done'), { replace: true });
  };
  const offerListedPage = async (mine: MyDancerEdit) => {
    const name = [mine.first_name, mine.surname].map((v) => v?.trim()).filter(Boolean).join(' ');
    const twin = (await searchUnclaimedTeachers(name)).find((f) => f.name.trim().toLowerCase() === name.toLowerCase());
    if (left()) return;
    keep({ dup: twin?.id ?? 'find' });
    keepTeachState({ ...readTeachState(), query: name, me: twin ?? null });
    navigate(twin ? teachYouHref(twin.id) : TEACH_PATH, { state: { teachPushed: true } });
  };
  /** On to the next question, or the end. */
  const advance = async (replace = false) => {
    if (!steps) return;
    if (left()) return;
    if (at + 1 >= steps.length) return finish();
    keep({ at: Math.max(live.current.q?.at ?? 0, at + 1), from: live.current.q?.from ?? historyIdx() });
    navigate(hrefOf(steps[at + 1]), { replace, state: { teachPushed: true } });
  };
  const saveDancer = (delta: DancerDelta) => own.save(delta, fresh());
  const answer = (delta: DancerDelta, kept?: 'city' | 'lead') => run(async () => {
    await saveDancer(diffDelta(fresh(), delta));
    if (kept === 'city') cityDraft.clear();
    else if (kept) clearPosterDraft(uid, kept);
    await advance();
  });
  /** A teacher question: a claimed page saves it now, a new page after the "already listed" check. */
  const teach = (p?: Partial<TeachAnswers>) => {
    if (acting.current) return;
    if (p) keep(p);
    void run(async () => {
      if (draft.listed) await saveTeacher();
      await advance();
    });
  };

  // Back from "is this you?" with "No, not me": the answers are all here, so finish at once.
  const ready = settled && !!step;
  const resumed = useRef(false);
  const resume = ready && !!entry?.finish && q.notMe && !finished;
  useEffect(() => {
    if (!resume || resumed.current) return;
    resumed.current = true;
    void run(finish);
  }, [resume]); // eslint-disable-line react-hooks/exhaustive-deps

  const face = useFaceSend(profile, (here) => { if (here) void run(advance); });
  /** The sign-out clears this tab's answers; the same person gets them back after signing in. */
  const signInAgain = async () => {
    const mine = { ...live.current, uid };
    await face.signInAgain();
    const now = currentPersonId();
    if (now === undefined || now === uid) writeTeachDraft(mine);
    else signingBack = mine;
  };

  // ---- what is on screen ------------------------------------------------------------------
  // The profile read waits for a connection instead of failing: with nothing to show, say so.
  const waiting = own.fetchStatus === 'paused' && !profile;
  if (waiting || (own.isError && !profile) || (role.isError && !role.data) || (wrongPage && !own.isFetching)) {
    const text = waiting ? refusalLine('offline') : wrongPage ? refusalLine('unknown') : faultOf(own.error ?? role.error ?? new Error(MALFORMED)).text;
    return <NoAnswer text={text} busy={own.isFetching || role.isFetching} onRetry={() => { void own.refetch(); void role.refetch(); }} />;
  }
  if (!profile || !role.data || !settled || !steps || (!step && !finished)) return <Loading />;
  const details = role.data.details;
  const name = personPublicName({ ...profile, entity_id: profile.profile_id }) ?? draft.name;

  if (q.done) {
    const area = () => { clearTeachDraft(); navigate(AREA_PATHS.teacher, { replace: true }); };
    return q.done.off ? <PageOff help={HELP_URL} onDone={area} /> : <Finished name={name} photo={profile.avatar_url ?? undefined} onContinue={area} />;
  }

  const card = { busy, error: fault?.text ?? null, plain: fault?.plain };
  switch (step) {
    case 'name': {
      const typed = q.name ?? name;
      const onNext = () => {
        const mine = fresh();
        // A stored first name the rule refuses counts as missing, so the typed one is saved over it.
        const delta = nameDelta(typed, { ...mine, first_name: firstNameProblem(mine.first_name ?? '') ? null : mine.first_name });
        // Only a first name that will be saved is judged; a public name alone is not one. Otherwise the box must only not be empty.
        const kept = delta.first_name ?? (typed.trim() ? null : '');
        const problem = kept === null ? null : firstNameProblem(kept);
        if (problem) return setFault({ text: problem, plain: true });
        void answer(delta);
      };
      return <TeachName help={HELP} value={typed} busy={busy} extra={<Problem fault={fault} busy={busy} again={onNext} />} onChange={(v) => keep({ name: v, notMe: false })} onNext={onNext} onBack={back} />;
    }
    case 'years': {
      const typed = q.years ?? savedYears(details);
      const onNext = () => (parseTeachYears(typed) === undefined ? setFault({ text: YEARS_PROBLEM, plain: true }) : teach());
      return <TeachYears value={typed} busy={busy} extra={<Problem fault={fault} busy={busy} again={onNext} />} onChange={(v) => { setFault(null); keep({ years: v }); }} onNext={onNext} onSkip={() => teach({ years: null })} onBack={back} />;
    }
    case 'styles': {
      const picked = q.styles ?? savedStyles(details);
      return <TeachList title="What do you teach?" line="Tick everything you teach." options={styleOptions(details)} groups={flags.teacherDancer ? styleGroups(styleOptions(details)) : undefined} also={flags.teacherDancer ? ALSO_CALLED : undefined} picked={picked} busy={busy} extra={<Problem fault={fault} busy={busy} again={() => teach()} />} onToggle={(v) => keep({ styles: flip(picked, v) })} onNext={() => teach()} onSkip={() => teach({ styles: null })} onBack={back} />;
    }
    case 'private': {
      const picked = q.priv ?? savedPrivate(details);
      return <TeachList title="Private lessons?" line="Tick what you give. Nothing ticked means none." options={privateOptions(details)} picked={picked} busy={busy} extra={<Problem fault={fault} busy={busy} again={() => teach()} />} onToggle={(v) => keep({ priv: flip(picked, v) })} onNext={() => teach({ priv: picked })} onSkip={() => teach({ priv: null })} onBack={back} />;
    }
    case 'city':
      return (
        <TeachCity
          busy={busy} uid={uid} saved={profile.based_city_id ? { id: profile.based_city_id, name: profile.city_name ?? 'Your city' } : null} onBack={back}
          problem={(again) => <Problem fault={fault} busy={busy} again={again} />}
          onSubmit={(id) => void answer({ based_city_id: id }, 'city')}
        />
      );
    case 'lead':
      return <Poster onBack={back}><PosterLead {...card} profile={profile} draftUser={uid} onSubmit={(d) => void answer(d, 'lead')} /></Poster>;
    case 'dyears': {
      const year = q.dyear ?? validStartYear(profile.dance_started_year);
      return <Poster onBack={back}><PosterYears {...card} year={year} onPick={(y) => keep({ dyear: y })} onContinue={() => void answer(year === null ? {} : { dance_started_year: year })} /></Poster>;
    }
    case 'partner': {
      const partner: PartnerDraftV3 = q.partner ?? partnerPosterBase(profile);
      const save = () => void run(async () => {
        const delta = partnerDelta(partner);
        // The answer always goes: a stored false is also the default of a person never asked.
        try {
          await saveDancer({ ...diffDelta(fresh(), delta), looking_for_partner: delta.looking_for_partner });
          // The next question takes the sheet's place, so Back from it is the partner question.
          await advance(sheet);
        } catch (e) {
          // The error shows on the question under the sheet, with the sheet's answers kept.
          if (sheet) navigate(hrefOf('partner'), { replace: true, state: entry });
          throw e;
        }
      });
      return (
        <Poster onBack={back}>
          <PosterPartner {...card} answer={partner.answer} onAnswer={(a) => keep({ partner: { ...partner, answer: a } })} onContinue={() => (partner.answer === 'yes' ? navigate(`${hrefOf('partner')}&sheet=1`, { state: { teachPushed: true } }) : save())} />
          {sheet ? (
            <PosterPartnerSheet
              draft={partner}
              busy={busy}
              onChange={(d) => keep({ partner: d })}
              onClose={back}
              onSave={save}
            />
          ) : null}
        </Poster>
      );
    }
    default:
      return (
        // Capture: who picked the photo (useFaceSend).
        <div style={{ display: 'contents' }} onChangeCapture={face.section.onChangeCapture}>
          <TeachPhoto
            busy={busy} name={name} photoUrl={profile.avatar_url} send={face.send} onSignIn={() => void signInAgain()} onStage={face.setStage} onNext={() => void run(advance)} onBack={face.working ? undefined : back} help={HELP}
            extra={<><Problem fault={fault} busy={busy} again={() => void run(advance)} />{face.signOutFailed ? <p className="tj-err" role="alert">That did not work. Check your connection and press Sign in again.</p> : null}</>}
          />
        </div>
      );
  }
}
