// The teacher + dancer journey on /teach/questions (flags.teacherDancer): nine must-answer questions, then the extras, then
// the finished page with the real public page under it. Which questions: the server's own missing list (journeyState.ts).
// Every question saves when it is left, with calls that are safe to send twice. The screens only show things.
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { FlagIcon } from '@/components/ui/nationality-picker';
import { loadCountries, type Country } from '@/constants/countries';
import { TEACHER_LISTING_MESSAGE } from '@/lib/contactLinks';
import { personPublicName } from '@/lib/personPublicName';
import { SITE_ORIGIN } from '@/lib/seo';
import { TEACHER_NOT_FOUND, fetchTeacherProfile } from '@/lib/teacherProfileData';
import { validStartYear } from '@/lib/yearsDancing';
import { answerDoYou } from '@/modules/areas/home/rolesApi';
import { MALFORMED, fetchMyRoleDetails, roleDetailsQueryKey, type RoleDetails } from '@/modules/areas/shared/areaApi';
import { ALSO_CALLED, STYLE_NAMES, styleGroups } from '@/modules/areas/shared/teachingStyles';
import { diffDelta } from '@/modules/dancer-app/api/delta';
import { saveMyBuyerRoles } from '@/modules/dancer-app/api/rpc';
import type { DancerDelta, MyDancerEdit } from '@/modules/dancer-app/api/types';
import { myDancerEditKey, useMyDancerEdit, usePutMyDancerEdit } from '@/modules/dancer-app/api/useMyDancerEdit';
import { firstNameProblem } from '@/modules/dancer-app/firstNameRule';
import { partnerDelta, partnerPosterBase, type PartnerDraftV3 } from '@/modules/dancer-app/screens/onboarding/modelV3';
import { clearPosterDraft } from '@/modules/dancer-app/screens/onboarding/posterDraft';
import { PosterCity, PosterLead, PosterPartner, PosterPhoto, PosterYears } from '@/modules/dancer-app/screens/onboarding/PosterSteps';
import { useFaceSend } from '@/modules/dancer-app/screens/photo/useFaceSend';
import { shareLink } from '@/modules/person-page/frame/share';
import { MoreQuestions, type Choice } from '@/modules/setup-profile/MoreQuestions';
import { WORDS, loadOptions } from '@/modules/setup-profile/moreQuestionData';
import { finishSaveError, saveProfileFinish } from '@/modules/setup-profile/profileFinishApi';
import { ensureTeachingRole, searchUnclaimedTeachers, unclaimMyClaim } from './api';
import { NO_ANSWERS, TEACH_QUESTIONS_PATH, clearTeachDraft, writeTeachDraft, type JourneyAnswers, type JourneyStep, type TeachAnswers, type TeachDraft } from './draft';
import { FinishedTeacherPage, teacherPageKey, useTeacherPage } from './FinishedTeacherPage';
import { AREA_MAX, ORDER, areaProblem, counterOf, further, lessonFields, lessonPatch, lessonsAnswer, planJourney, reach, savedContacts, sequence, stepsFor, stylesPatch } from './journeyState';
import { TEACH_PATH, teachYouHref, teacherPageHref } from './paths';
import { ASK_WAYS, LESSON_KINDS, LESSON_PLACES, askHref, type AskWay } from './privateAsk';
import { YEARS_PROBLEM, nameDelta, pageFacts, parseTeachYears, savedYears } from './questionsState';
import { Loading, NoAnswer, Poster, Problem, Quiet, faultOf, flip, messageUs, type Entry, type Fault } from './questionsParts';
import { readMissingV3, saveTeacherLessons } from './teacherDancerApi';
import { keepTeachState, readTeachState } from './teachState';
import { Finished, TeachList, TeachName, TeachYears } from './views/Journey';
import { PartnerIdeal } from './views/PartnerIdeal';
import { PrivateArea, PrivateAsk, PrivateKinds, PrivateYesNo } from './views/PrivateLessons';
import { refusalLine } from './words';

/** The answer itself is refused: say why, no "Try again". */
class Refused extends Error {}
/** The teaching role is switched off for this profile: the finished screen says so and offers "Message us". */
class RoleOff extends Error {}
const ROLE_OFF = /no_teacher_role|whatsapp_not_allowed/;
const LISTS = ['teaching_styles', 'private_lesson_types', 'private_lesson_locations'];
const FIXED: readonly unknown[] = [...STYLE_NAMES, ...LESSON_KINDS, ...LESSON_PLACES];
const bare = (instagram: string | null | undefined) => (instagram ?? '').trim().replace(/^@/, '');
const past = (step: JourneyStep) => ORDER.indexOf(step) > ORDER.indexOf('face');

/** missing: the server's list, read once before the first question; null = this journey already has its questions. */
export function TeacherDancerJourney({ uid, start, missing }: { uid: string; start: TeachDraft; missing: readonly string[] | null }) {
  const navigate = useNavigate();
  const { search, state } = useLocation();
  const entry = state as Entry;
  const qc = useQueryClient();

  // ---- the answers, kept in this tab ------------------------------------------------------
  const [draft, setDraft] = useState(start);
  const live = useRef(start);
  const q = draft.q ?? NO_ANSWERS;
  const j = draft.j ?? {};
  const write = (p: Partial<TeachDraft>) => {
    live.current = { ...live.current, uid, q: live.current.q ?? NO_ANSWERS, ...p };
    writeTeachDraft(live.current);
    setDraft(live.current);
  };
  const keep = (p: Partial<JourneyAnswers>) => write({ j: { ...live.current.j, ...p } });
  const mark = (p: Partial<TeachAnswers>) => write({ q: { ...(live.current.q ?? NO_ANSWERS), ...p } });
  const answers = (): JourneyAnswers => live.current.j ?? {};

  // ---- what is saved already --------------------------------------------------------------
  const own = useMyDancerEdit({ refetchOnMount: 'always', retry: false });
  const put = usePutMyDancerEdit();
  const profile = own.data;
  const role = useQuery({ queryKey: roleDetailsQueryKey('teacher', uid), queryFn: () => fetchMyRoleDetails('teacher'), retry: false, networkMode: 'always', refetchOnMount: 'always' });
  // The claimed page must be the one the account now edits: never write one person's answers on another's page.
  const wrongPage = !!profile && draft.listed && profile.profile_id !== draft.profileId;
  const settled = !!profile && !!role.data && !wrongPage && (!!j.plan || (!own.isFetching && !role.isFetching));
  const first = settled && !j.plan ? planJourney(missing ?? [], { details: role.data!.details, whatsapp: profile.whatsapp }, draft.listed) : null;
  const plan = j.plan ?? first;
  const planned = plan ? plan.join() : null;
  useEffect(() => { if (planned !== null && !live.current.j?.plan) keep({ plan: plan! }); }, [planned]); // eslint-disable-line react-hooks/exhaustive-deps

  /** As last saved: what was saved a moment ago is not in this render yet. */
  const fresh = (): MyDancerEdit => qc.getQueryData<MyDancerEdit>(myDancerEditKey(uid)) ?? profile!;
  const detailsNow = () => qc.getQueryData<RoleDetails>(roleDetailsQueryKey('teacher', uid))?.details ?? {};

  // ---- the step ---------------------------------------------------------------------------
  const seq = plan && role.data ? sequence({ ...j, plan }, role.data.details) : null;
  const asked = seq?.indexOf(new URLSearchParams(search).get('step') as JourneyStep) ?? -1;
  const upTo = seq ? reach(seq, j.far) : 0;
  const inReach = asked >= 0 && asked <= upTo;
  const at = inReach ? asked : upTo;
  const step = seq?.[at] ?? null;
  const hrefOf = (s: string) => `${TEACH_QUESTIONS_PATH}?step=${s}`;
  const firstBack = draft.listed && draft.profileId ? teachYouHref(draft.profileId) : TEACH_PATH;
  const finished = q.done !== null;
  const settle = !!step && !finished && !inReach;
  useEffect(() => { if (settle) navigate(hrefOf(step!), { replace: true, state }); }, [settle, step]); // eslint-disable-line react-hooks/exhaustive-deps
  const historyIdx = () => (window.history.state as { idx?: number } | null)?.idx ?? 0;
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
  const onStep = useRef<JourneyStep | null>(null);
  const here = useRef(true);
  useEffect(() => { here.current = true; onStep.current = step; return () => { here.current = false; }; }, [step]);
  const left = () => !here.current || onStep.current !== step;
  const [busy, setBusy] = useState(false);
  /** Kept with its question: on another question it is not shown. */
  const [problem, setProblem] = useState<(Fault & { on: JourneyStep | null }) | null>(null);
  const fault = problem?.on === step ? problem : null;
  const setFault = (f: Fault | null) => setProblem(f && { ...f, on: step });
  const refuse = (text: string) => setFault({ text, plain: true });
  const acting = useRef(false);
  const run = async (work: () => Promise<void>) => {
    if (acting.current) return;
    acting.current = true;
    setBusy(true);
    setFault(null);
    try {
      await work();
    } catch (e) {
      if (e instanceof RoleOff) { if (!left()) end(true); } else setFault(e instanceof Refused ? { text: e.message, plain: true } : faultOf(e));
    } finally {
      acting.current = false;
      setBusy(false);
    }
  };
  const back = () => {
    if (acting.current) return;
    if (entry?.teachPushed) navigate(-1);
    else navigate(at > 0 && seq ? hrefOf(seq[at - 1]) : firstBack, { replace: true });
  };
  const goTo = (to: JourneyStep, replace = false) => {
    write({ j: { ...answers(), far: further(answers().far, to) }, q: { ...(live.current.q ?? NO_ANSWERS), from: live.current.q?.from ?? historyIdx() } });
    navigate(hrefOf(to), { replace, state: { teachPushed: true } });
  };

  // ---- saving -----------------------------------------------------------------------------
  /** "I teach", at the first question. Also lifts an old "No, I do not teach". Makes no teacher page. */
  const saveIntent = async () => {
    if (answers().intent) return;
    const mine = fresh();
    const roles = mine.buyer_roles.length ? mine.buyer_roles : (['dancer'] as const);
    const next = await saveMyBuyerRoles([...new Set([...roles, 'teacher' as const])], mine);
    if (next !== mine) put(next);
    await answerDoYou('teacher', true);
    keep({ intent: true });
  };
  const offerListedPage = async () => {
    const mine = fresh();
    const name = [mine.first_name, mine.surname].map((v) => v?.trim()).filter(Boolean).join(' ');
    const twin = (await searchUnclaimedTeachers(name)).find((f) => f.name.trim().toLowerCase() === name.toLowerCase());
    if (left()) return;
    // "No, not me" comes back to the question that was being left.
    write({ q: { ...(live.current.q ?? NO_ANSWERS), dup: twin?.id ?? 'find' }, j: { ...answers(), ...(step ? { far: step } : {}) } });
    keepTeachState({ ...readTeachState(), query: name, me: twin ?? null });
    navigate(twin ? teachYouHref(twin.id) : TEACH_PATH, { state: { teachPushed: true } });
  };
  /** Something the page needs is not saved: ask for it, from the server's own answer. */
  const askBasics = async (atEnd: boolean) => {
    const { data } = await own.refetch();
    const rest: JourneyStep[] = !data ? [] : [
      ...(firstNameProblem(data.first_name ?? '') ? (['name'] as const) : []), ...(data.based_city_id ? [] : (['city'] as const)),
      ...(data.dance_role ? [] : (['lead'] as const)), ...(data.avatar_url ? [] : (['face'] as const)),
    ];
    if (left()) return;
    if (!rest.length) throw new Error('unknown_answer');
    askAgain(rest, atEnd);
  };
  /** atEnd: only these questions and then the end; otherwise the journey goes on from the first of them. */
  const askAgain = (steps: JourneyStep[], atEnd: boolean) => {
    const again = answers().again ?? [];
    keep({ plan: ORDER.filter((s) => answers().plan?.includes(s) || steps.includes(s)), again: atEnd ? ORDER.filter((s) => again.includes(s) || steps.includes(s)) : again });
    goTo(steps[0]);
  };
  /**
   * The teaching role of a page made here, as soon as the server can make it: after the first name, city, lead or follow
   * and photo. 'later' = one of those is still to come; 'moved' = the person was taken to another question or page.
   */
  const ensureRole = async (atEnd = false): Promise<'on' | 'later' | 'moved'> => {
    if (draft.listed || answers().role) return 'on';
    const mine = fresh();
    const ready = !firstNameProblem(mine.first_name ?? '') && !!mine.based_city_id && !!mine.dance_role && !!mine.avatar_url;
    if (!ready && !atEnd && step && !past(step) && !answers().again?.length) return 'later';
    const status = await ensureTeachingRole(live.current.q?.notMe ?? false);
    if (status === 'incomplete') { await askBasics(atEnd || !!answers().again?.length); return 'moved'; }
    if (status === 'possible_duplicate') { await offerListedPage(); return 'moved'; }
    keep({ role: true });
    return 'on';
  };
  /** A save that needs the teaching role. Switched off since: one try to have it back, then the finished screen says so. */
  const asTeacher = async <T,>(save: () => Promise<T>): Promise<T> => {
    const off = (e: unknown) => e instanceof Error && ROLE_OFF.test(e.message);
    try {
      return await save();
    } catch (e) {
      if (!off(e)) throw e;
      const status = await ensureTeachingRole(draft.listed || (live.current.q?.notMe ?? false));
      if (status !== 'created' && status !== 'exists') throw new RoleOff();
      return await save().catch((again) => { throw off(again) ? new RoleOff() : again; });
    }
  };
  const saveLessons = async (patch: Record<string, unknown>) => {
    if (Object.keys(patch).length === 0) return;
    await asTeacher(() => saveTeacherLessons(patch));
    const before = detailsNow();
    // The server keeps old saved words that are not on its list.
    const old = (k: string) => (Array.isArray(before[k]) ? (before[k] as unknown[]).filter((w) => !FIXED.includes(w)) : []);
    const details = { ...before, ...Object.fromEntries(Object.entries(patch).map(([k, v]) => [k, LISTS.includes(k) && Array.isArray(v) ? [...v, ...old(k)] : v])) };
    qc.setQueryData<RoleDetails>(roleDetailsQueryKey('teacher', uid), (r) => (r ? { ...r, details } : r));
  };
  /** Answers the dancer save does not mark as answered, or only takes from a teacher. */
  const saveFinish = async (payload: Partial<Pick<MyDancerEdit, 'nationality' | 'looking_for_partner' | 'whatsapp' | 'instagram'>>) => {
    if (Object.keys(payload).length === 0) return;
    try {
      await asTeacher(() => saveProfileFinish(payload));
    } catch (e) {
      if (e instanceof Error && /invalid_/.test(e.message)) throw new Refused(finishSaveError(e));
      throw e;
    }
    put({ ...fresh(), ...payload });
  };
  const saveDancer = async (delta: DancerDelta) => {
    const changed = diffDelta(fresh(), delta);
    if (Object.keys(changed).length) await own.save(changed, fresh());
  };

  const partnerNow = (): PartnerDraftV3 => answers().partner ?? partnerPosterBase(fresh());
  /** The contact picked on the ask screen when it is typed there, not already on the profile. */
  const typedContact = () => {
    const way = answers().way ?? (detailsNow().ask_choice as AskWay | undefined);
    const mine = fresh();
    if (!way || savedContacts(mine)[way]) return null;
    return { way, value: (answers().ways?.[way] ?? mine[way] ?? '').trim() };
  };
  /** What this question saves outside the lesson answers, from what is kept: so a resumed journey saves the same. */
  const saveOwnAnswer = async () => {
    const a = answers();
    const mine = fresh();
    if (step === 'nation' && a.nation && a.nation !== mine.nationality) await saveFinish({ nationality: a.nation });
    if (step === 'partner') {
      const partner = partnerNow();
      // The answer always goes: a stored false is also the default of a person never asked.
      await saveFinish({ looking_for_partner: partner.answer === 'yes' });
      if (partner.answer !== 'yes') await saveDancer(partnerDelta(partner));
    }
    if (step === 'psheet') await saveDancer(partnerDelta(partnerNow()));
    if (step === 'wa') {
      const whatsapp = (a.wa ?? mine.whatsapp ?? '').trim();
      const instagram = a.insta === undefined ? bare(mine.instagram) : bare(a.insta);
      await saveFinish({ ...(whatsapp && whatsapp !== mine.whatsapp ? { whatsapp } : {}), ...(instagram && instagram !== bare(mine.instagram) ? { instagram } : {}) });
      if (!instagram && mine.instagram) await saveDancer({ instagram: null });
    }
    if (step === 'p3') {
      const typed = typedContact();
      if (typed) await saveFinish({ [typed.way]: typed.way === 'instagram' ? bare(typed.value) : typed.value });
    }
  };

  /** Leaving a question. Every call is safe to send twice, so "Try again" starts from the top. skip = nothing of it is sent. */
  const leave = async (o: { dancer?: DancerDelta; done?: () => void; skip?: boolean } = {}) => {
    await saveIntent();
    if (o.dancer) await saveDancer(o.dancer);
    o.done?.();
    const on = await ensureRole();
    if (on === 'moved') return;
    if (!o.skip) await saveOwnAnswer();
    if (on === 'on') {
      const years = step === 'years' ? parseTeachYears(answers().years ?? savedYears(detailsNow())) : null;
      await saveLessons({ ...stylesPatch(answers(), detailsNow()), ...(step && !o.skip ? lessonPatch(step, answers(), detailsNow(), years ?? null) : {}) });
    }
    if (left()) return;
    await advance();
  };
  const go = (o?: Parameters<typeof leave>[0]) => void run(() => leave(o));
  /** On to the next question, or the end. Asked again at the end: only those questions, then the end. */
  const advance = async () => {
    const a = answers();
    const again = a.again ?? [];
    const now = step && again.includes(step) ? again.slice(again.indexOf(step) + 1) : sequence(a, detailsNow()).filter((s) => step && ORDER.indexOf(s) > ORDER.indexOf(step));
    if (now.length) goTo(now[0]);
    else await finish();
  };
  const end = (off: boolean) => {
    mark({ done: { off } });
    void qc.invalidateQueries({ queryKey: ['teacher-page-state'] });
    // Phone Back from the finished page leaves in one press: drop the question entries behind it.
    const pushed = historyIdx() - (live.current.q?.from ?? historyIdx());
    if (pushed > 0) navigate(-pushed);
    else navigate(hrefOf('done'), { replace: true });
  };
  const finish = async () => {
    await saveIntent();
    if ((await ensureRole(true)) === 'moved') return;
    await saveLessons(stylesPatch(answers(), detailsNow()));
    // What is still missing is the server's to say. Each is asked again once; no answer never holds the person here.
    const list = await readMissingV3().catch(() => 'absent' as const);
    if (left()) return;
    const rest = list === 'absent' ? [] : stepsFor(list).filter((s) => !answers().again?.includes(s));
    if (rest.length) return askAgain(rest, true);
    // The page itself answers whether the role is on; no answer = the usual finished page.
    const id = fresh().profile_id;
    const page = await fetchTeacherProfile(id).catch((e: Error) => (e?.message === TEACHER_NOT_FOUND ? 'off' as const : null));
    if (left()) return;
    if (page && page !== 'off') qc.setQueryData(teacherPageKey(id), page);
    end(page === 'off');
  };

  // Back from "is this you?" with "No, not me": the question that was being left is left now.
  const ready = settled && !!step;
  const resumed = useRef(false);
  const resume = ready && !!entry?.finish && q.notMe && !finished && !j.role;
  // Nothing left to ask: straight to the finished page.
  const nothing = settled && !!j.plan && !step && !finished;
  useEffect(() => {
    if ((!resume && !nothing) || resumed.current) return;
    resumed.current = true;
    void run(resume ? leave : finish);
  }, [resume, nothing]); // eslint-disable-line react-hooks/exhaustive-deps

  const face = useFaceSend(profile, (still) => { if (still) go(); });
  /** The sign-out clears this tab's answers; they go back for the same person to carry on with. */
  const signInAgain = async () => {
    const mine = { ...live.current, uid };
    await face.signInAgain();
    writeTeachDraft(mine);
  };
  const [copied, setCopied] = useState(false);
  const countries = useCountries(step === 'nation');
  const page = useTeacherPage(profile?.profile_id ?? '', !!q.done && !q.done.off && !!profile && !wrongPage);

  // ---- what is on screen ------------------------------------------------------------------
  // The profile read waits for a connection instead of failing: with nothing to show, say so.
  const waiting = own.fetchStatus === 'paused' && !profile;
  if (waiting || (own.isError && !profile) || (role.isError && !role.data) || (wrongPage && !own.isFetching)) {
    const text = waiting ? refusalLine('offline') : wrongPage ? refusalLine('unknown') : faultOf(own.error ?? role.error ?? new Error(MALFORMED)).text;
    return <NoAnswer text={text} busy={own.isFetching || role.isFetching} onRetry={() => { void own.refetch(); void role.refetch(); }} />;
  }
  if (nothing && fault) return <NoAnswer text={fault.text} busy={busy} onRetry={() => void run(finish)} />;
  if (!profile || !role.data || !settled || (!step && !finished)) return <Loading />;
  const details = role.data.details;
  const name = personPublicName({ ...profile, entity_id: profile.profile_id }) ?? draft.name;

  if (q.done) {
    const href = teacherPageHref(profile.profile_id);
    const share = async () => {
      const url = `${SITE_ORIGIN}${href}`;
      const outcome = await shareLink(name, url);
      if (outcome === 'copied') { setFault(null); setCopied(true); }
      if (outcome === 'failed') refuse(`Your link: ${url}`);
    };
    const undo = () => run(async () => {
      const done = await unclaimMyClaim(draft.claimId!);
      if ('code' in done && done.code) return setFault({ text: refusalLine(done.code), plain: done.code !== 'offline' });
      clearTeachDraft();
      void qc.invalidateQueries();
      navigate(TEACH_PATH, { replace: true });
    });
    return (
      <Finished
        name={name}
        city={profile.city_name ?? ''}
        photo={profile.avatar_url ?? undefined}
        facts={[...pageFacts(details), ...(details.offers_private === true ? ['Private lessons'] : [])]}
        page={page.data && !q.done.off ? <FinishedTeacherPage id={profile.profile_id} teacher={page.data} /> : undefined}
        fresh={draft.listed && !!draft.claimId}
        off={q.done.off}
        copied={copied}
        busy={busy}
        extra={fault ? <><p className="poster-signup-err" role="alert">{fault.text}</p>{fault.plain && !fault.text.startsWith('Your link') ? <Quiet onClick={() => messageUs(TEACHER_LISTING_MESSAGE)}>Message us</Quiet> : null}</> : null}
        onShare={() => void share()}
        onSee={() => { clearTeachDraft(); navigate(href); }}
        onNotMe={() => void undo()}
        onMessage={() => messageUs(TEACHER_LISTING_MESSAGE)}
      />
    );
  }

  const n = counterOf(step!, j);
  const card = { busy, error: fault?.text ?? null, plain: fault?.plain };
  /** For the teacher screens: a refused answer in their own error line, a failed save with "Try again". */
  const shell = { n, busy, onBack: back };
  const failed = { fault, busy };
  const change = (p: Partial<JourneyAnswers>) => { if (fault) setFault(null); keep(p); };
  const again = fault && !fault.plain ? <button type="button" className="q" style={{ minHeight: 44, width: '100%' }} disabled={busy} onClick={() => go()}>Try again</button> : null;
  switch (step) {
    case 'name': {
      const typed = j.name ?? name;
      const onNext = () => {
        const mine = fresh();
        // A stored first name the rule refuses counts as missing, so the typed one is saved over it.
        const delta = nameDelta(typed, { ...mine, first_name: firstNameProblem(mine.first_name ?? '') ? null : mine.first_name });
        // Only a first name that will be saved is judged; a public name alone is not one. Otherwise the box must only not be empty.
        const kept = delta.first_name ?? (typed.trim() ? null : '');
        const wrong = kept === null ? null : firstNameProblem(kept);
        if (wrong) return refuse(wrong);
        go({ dancer: delta });
      };
      return <TeachName {...shell} extra={<Problem {...failed} again={onNext} />} value={typed} onChange={(v) => { change({ name: v }); if (q.notMe) mark({ notMe: false }); }} onNext={onNext} />;
    }
    case 'city':
      return (
        <Poster n={n} onBack={back}>
          <PosterCity {...card} profile={profile} draftUser={uid} onSubmit={(d) => go({ dancer: d, done: () => clearPosterDraft(uid, 'city') })} />
          {seq!.includes('face') ? <p className="teach-note">Next: a few questions and a photo of your face. Everyone can see your name, city and photo.</p> : null}
        </Poster>
      );
    case 'styles': {
      const picked = j.styles ?? [];
      return <TeachList {...shell} extra={<Problem {...failed} again={() => go()} />} title="What do you teach?" line="Tick everything you teach." options={STYLE_NAMES} groups={styleGroups([])} also={ALSO_CALLED} picked={picked} onToggle={(v) => change({ styles: flip(picked, v) })} onNext={() => go()} />;
    }
    case 'lead':
      return <Poster n={n} onBack={back}><PosterLead {...card} profile={profile} draftUser={uid} onSubmit={(d) => go({ dancer: d, done: () => clearPosterDraft(uid, 'lead') })} /></Poster>;
    case 'nation': {
      const picked = j.nation ?? profile.nationality;
      return (
        <MoreQuestions
          step="nationality" {...WORDS.nationality} count={`${n} of 9`} options={countries.options} loading={countries.loading} onReload={countries.onReload} mark={countries.mark}
          picked={picked ? [picked] : []} onPick={(id) => change({ nation: id })} below={again} saving={busy} error={fault?.text} onBack={back} onContinue={() => go()}
        />
      );
    }
    case 'dyears': {
      const year = j.dyear ?? validStartYear(profile.dance_started_year);
      return <Poster n={n} onBack={back}><PosterYears {...card} year={year} onPick={(y) => change({ dyear: y })} onContinue={() => go({ dancer: year === null ? {} : { dance_started_year: year } })} /></Poster>;
    }
    case 'partner': {
      const partner = j.partner ?? partnerPosterBase(profile);
      return <Poster n={n} onBack={back}><PosterPartner {...card} answer={partner.answer} onAnswer={(a) => change({ partner: { ...partner, answer: a } })} onContinue={() => { keep({ partner }); go(); }} /></Poster>;
    }
    case 'wa': {
      const wa = j.wa ?? profile.whatsapp ?? '';
      const insta = j.insta ?? profile.instagram ?? '';
      const onContinue = () => {
        if (!askHref('whatsapp', wa)) return refuse(ASK_WAYS[0].bad);
        // A name saved before is not judged again; a typed one is.
        if (j.insta !== undefined && insta.trim() && !askHref('instagram', insta)) return refuse(ASK_WAYS[1].bad);
        go();
      };
      return (
        <MoreQuestions
          step="whatsapp" {...WORDS.whatsapp} lead="Students see this number on your page." count={`${n} of 9`} text={wa} onText={(v) => change({ wa: v })} saving={busy} error={fault?.text} onBack={back} onContinue={onContinue}
          below={<>
            <p style={{ margin: '14px 0 8px', fontSize: 15, lineHeight: '21px', fontWeight: 700, color: '#151311' }}>Instagram (optional)</p>
            <input className="f" type="text" autoCapitalize="none" autoComplete="off" aria-label="Instagram name (optional)" placeholder="@yourname" value={insta} onChange={(e) => change({ insta: e.target.value })} />
            <p style={{ margin: '8px 0 0', fontSize: 13, lineHeight: '18px', color: '#6b645b' }}>Students see it on your page.</p>
            {again}
          </>}
        />
      );
    }
    case 'years': {
      const typed = j.years ?? savedYears(details);
      const onNext = () => (parseTeachYears(typed) === undefined ? refuse(YEARS_PROBLEM) : go());
      return <TeachYears {...shell} extra={<Problem {...failed} again={onNext} />} value={typed} onChange={(v) => change({ years: v })} onNext={onNext} onSkip={() => { keep({ years: undefined }); go({ skip: true }); }} />;
    }
    case 'private':
      return <PrivateYesNo {...shell} extra={<Problem {...failed} again={() => go()} />} answer={lessonsAnswer(j, details)} onAnswer={(a) => change({ priv: a })} onNext={() => go()} onSkip={() => { keep({ priv: null }); go({ skip: true }); }} />;
    case 'p1': {
      const f = lessonFields(j, details);
      return <PrivateKinds {...shell} extra={<Problem {...failed} again={() => go()} />} kinds={f.kinds} places={f.places} facts={f.facts} teaches={f.teaches} onKind={(v) => change({ kinds: flip(f.kinds, v) })} onPlace={(v) => change({ places: flip(f.places, v) })} onFact={(v) => change({ facts: flip(f.facts, v) })} onTeach={(v) => change({ teaches: v })} onNext={() => go()} />;
    }
    case 'p2': {
      const f = lessonFields(j, details);
      const onNext = () => { const wrong = areaProblem(j, details); if (wrong) refuse(wrong); else go(); };
      return <PrivateArea {...shell} extra={<Problem {...failed} again={onNext} />} places={f.places} area={f.area} miles={f.miles} price={f.price} first={f.first} plan={f.plan} onArea={(v) => change({ area: v.slice(0, AREA_MAX) })} onMiles={(v) => change({ miles: v })} onPrice={(v) => change({ price: v })} onFirst={(v) => change({ first: v })} onPlan={(v) => change({ firstPlan: v })} onNext={onNext} />;
    }
    case 'p3': {
      const way = j.way ?? ASK_WAYS.find((a) => a.way === details.ask_choice)?.way ?? null;
      const saved = savedContacts(profile);
      const values = j.ways ?? { whatsapp: profile.whatsapp ?? '', instagram: profile.instagram ?? '' };
      const onNext = () => {
        const typed = way && (saved[way] || values[way]);
        if (!way || !typed || !askHref(way, typed)) return refuse(ASK_WAYS.find((a) => a.way === way)?.bad ?? 'Pick one way.');
        go();
      };
      return <PrivateAsk {...shell} extra={<Problem {...failed} again={onNext} />} way={way} saved={saved} values={values} onWay={(w) => change({ way: w })} onValue={(w, v) => change({ ways: { ...values, [w]: v } })} onNext={onNext} />;
    }
    case 'psheet': {
      const partner = j.partner ?? partnerPosterBase(profile);
      return <PartnerIdeal {...shell} extra={<Problem {...failed} again={() => go()} />} draft={partner} onChange={(d) => change({ partner: d })} onNext={() => go()} onSkip={() => go({ skip: true })} />;
    }
    default:
      return (
        // Capture: who picked the photo (useFaceSend).
        <Poster n={n} onBack={face.working ? undefined : back} onChangeCapture={face.section.onChangeCapture}>
          {face.signOutFailed ? <p className="poster-signup-err" role="alert">That did not work. Check your connection and press Sign in again.</p> : null}
          <PosterPhoto {...card} photoUrl={profile.avatar_url} send={face.send} onSignIn={() => void signInAgain()} onStage={face.setStage} onContinue={() => go()} />
        </Poster>
      );
  }
}

/** The country list with its flags, as the live sign-up loads it. */
function useCountries(enabled: boolean) {
  const list = useQuery({
    queryKey: ['teach-countries'],
    enabled,
    staleTime: Infinity,
    retry: false,
    networkMode: 'always',
    queryFn: async () => {
      const [options, all] = await Promise.all([loadOptions('nationality'), loadCountries()]);
      return { options, byCode: Object.fromEntries(all.map((c) => [c.code, c])) as Record<string, Country> };
    },
  });
  const mark = (o: Choice) => {
    const c = list.data?.byCode[o.id];
    return c ? <span aria-hidden="true" style={{ flex: 'none', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 28, marginRight: 10 }}><FlagIcon country={c} style={{ width: 28, height: 19, borderRadius: 3, fontSize: 20 }} /></span> : null;
  };
  return { options: list.data?.options ?? [], loading: list.isFetching && !list.data, onReload: list.isError && !list.data ? () => void list.refetch() : undefined, mark };
}
