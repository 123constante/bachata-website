// The teacher + dancer journey on /teach/questions (flags.teacherDancer): nine must-answer questions, then the extras, then
// the finished page with the real public page under it. Which questions: the server's own missing list (journeyState.ts).
// Every question saves when it is left, with calls that are safe to send twice. The screens only show things.
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { FlagIcon } from '@/components/ui/nationality-picker';
import { loadCountries, type Country } from '@/constants/countries';
import { TEACHER_LISTING_MESSAGE, dancerMessageUsUrl } from '@/lib/contactLinks';
import { personPublicName } from '@/lib/personPublicName';
import { AREA_PATHS } from '@/lib/areaPaths';
import { TEACHER_NOT_FOUND, fetchTeacherProfile } from '@/lib/teacherProfileData';
import { validStartYear } from '@/lib/yearsDancing';
import { answerDoYou } from '@/modules/areas/home/rolesApi';
import { MALFORMED, fetchMyRoleDetails, roleDetailsQueryKey, type RoleDetails } from '@/modules/areas/shared/areaApi';
import { ALSO_CALLED, styleGroups } from '@/modules/areas/shared/teachingStyles';
import { diffDelta } from '@/modules/dancer-app/api/delta';
import { saveMyBuyerRoles } from '@/modules/dancer-app/api/rpc';
import type { DancerDelta, MyDancerEdit } from '@/modules/dancer-app/api/types';
import { myDancerEditKey, useMyDancerEdit, usePutMyDancerEdit } from '@/modules/dancer-app/api/useMyDancerEdit';
import { firstNameProblem } from '@/modules/dancer-app/firstNameRule';
import { ROLE_CHOICES } from '@/modules/dancer-app/screens/onboarding/model';
import { PARTNER_DETAILS_MAX, PARTNER_KINDS_V3, PARTNER_ROLES_V3, PARTNER_YEARS_V3, partnerDelta, partnerPosterBase, type PartnerDraftV3 } from '@/modules/dancer-app/screens/onboarding/modelV3';
import { clearPosterDraft, readPosterDraft, writePosterDraft } from '@/modules/dancer-app/screens/onboarding/posterDraft';
import { useFaceSend } from '@/modules/dancer-app/screens/photo/useFaceSend';
import type { Choice } from '@/modules/setup-profile/MoreQuestions';
import { WORDS, loadOptions } from '@/modules/setup-profile/moreQuestionData';
import { COUNTRY, nameRefused } from '@/modules/setup-profile/questionOrder';
import { readSkipped, rememberSkipped } from '@/modules/setup-profile/skippedQuestions';
import { finishSaveError, saveProfileFinish } from '@/modules/setup-profile/profileFinishApi';
import { ensureTeachingRole, searchUnclaimedTeachers } from './api';
import { NO_ANSWERS, TEACH_QUESTIONS_PATH, cityDraft, clearTeachDraft, writeTeachDraft, type JourneyAnswers, type JourneyStep, type TeachAnswers, type TeachDraft } from './draft';
import { ORDER, counterOf, further, inNewOrder, lessonPatch, lessonsAnswer, planJourney, reach, sequence, stepsFor, stylesPatch } from './journeyState';
import { clearPending, markPending } from './journeyDoor';
import { LessonStep } from './LessonStep';
import { afterSave, contactToSave } from './lessonSave';
import { TEACH_PATH, teachYouHref, teacherPageKey } from './paths';
import { askedExtras, keepStyles, keptStyles, markExtra } from './phoneMemory';
import { ASK_WAYS, askHref } from './privateAsk';
import { withUkCode } from '@/lib/phoneRules';
import { YEARS_PROBLEM, nameDelta, parseTeachYears, savedYears } from './questionsState';
import { Loading, NoAnswer, Problem, faultOf, flip, type Entry, type Fault } from './questionsParts';
import { readMissingV3, saveTeacherLessons } from './teacherDancerApi';
import { keepTeachState, readTeachState } from './teachState';
import { TeachCity, TeachPhoto } from './views/CityAndPhoto';
import { Finished, MessageUs, NotATeacher, PageOff, TeachName, TeachStyles } from './views/JoinScreens';
import { TeachCountry, TeachDanced, TeachIdealPartner, TeachLead, TeachPartner, TeachWhatsapp, TeachYears } from './views/JoinQuestions';
import { refusalLine } from './words';

/** The answer itself is refused: say why, no "Try again". */
class Refused extends Error {}
/** The teaching role is switched off for this profile: the finished screen says so and offers "Message us". */
class RoleOff extends Error {}
const ROLE_OFF = /no_teacher_role|whatsapp_not_allowed/;
const HELP_URL = dancerMessageUsUrl(TEACHER_LISTING_MESSAGE);
const HELP = <MessageUs href={HELP_URL} />;
const bare = (instagram: string | null | undefined) => (instagram ?? '').trim().replace(/^@/, '');
const past = (step: JourneyStep) => ORDER.indexOf(step) > ORDER.indexOf('face');

const PARTNER_LISTS = { kinds: PARTNER_KINDS_V3, roles: PARTNER_ROLES_V3, years: PARTNER_YEARS_V3.map((y) => ({ label: y.id === 'any' ? 'Any' : `${y.label} years`, value: y.id as string })), detailsMax: PARTNER_DETAILS_MAX };

/** What went wrong with a question; a failed save also offers "Message us". */
const Trouble = (p: { fault: Fault | null; busy: boolean; again: () => void }) => <><Problem {...p} />{p.fault && !p.fault.plain ? HELP : null}</>;

const DANCER_STEPS: readonly JourneyStep[] = ['name', 'city', 'lead', 'face', 'dyears', 'partner'];
/** The country can be skipped, and is never asked of somebody who had finished their dancer answers before. */
const withCountry = (plan: readonly JourneyStep[], wanted: boolean): JourneyStep[] => {
  const ask = wanted && plan.some((s) => DANCER_STEPS.includes(s));
  return ORDER.filter((s) => (s === 'nation' ? ask : plan.includes(s)));
};
/** The one counting rule: the required questions of this journey, nothing that can be skipped. */
const countOf = (step: JourneyStep, j: JourneyAnswers, plan: readonly JourneyStep[]): number | string => {
  if (step === 'nation') return 'Optional';
  const required = plan.filter((s) => s !== 'nation' && typeof counterOf(s, j) === 'number');
  return required.includes(step) ? `${required.indexOf(step) + 1} of ${required.length}` : counterOf(step, j);
};

/** missing: the server's list, read once before the first question; null = this journey already has its questions. */
export function TeacherDancerJourney({ uid, start: kept, missing }: { uid: string; start: TeachDraft; missing: readonly string[] | null }) {
  const [start] = useState<TeachDraft>(() => (kept.j ? { ...kept, j: inNewOrder(kept.j) } : kept));
  const navigate = useNavigate();
  const { search, state, key } = useLocation();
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
  const first = settled && !j.plan ? withCountry(planJourney(missing ?? [], { details: role.data!.details, whatsapp: profile.whatsapp }, draft.listed || !!draft.hasRole, askedExtras(uid)), !profile.nationality && !readSkipped(uid).includes(COUNTRY)) : null;
  const plan = j.plan ?? first;
  const planned = plan ? plan.join() : null;
  useEffect(() => { if (planned !== null && !live.current.j?.plan) keep({ plan: plan!, order: 2, ...(plan!.includes('styles') && !answers().styles && keptStyles(uid).length ? { styles: keptStyles(uid) } : {}) }); }, [planned]); // eslint-disable-line react-hooks/exhaustive-deps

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
  const firstBack = draft.back ?? (draft.listed && draft.profileId ? teachYouHref(draft.profileId) : TEACH_PATH);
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
  // Closed halfway before there is a teaching role: only this phone knows. With the role the server's list is enough.
  useEffect(() => { if (!finished && !draft.listed && !draft.hasRole && !j.role) markPending(uid); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // After a claim link the end is the teacher area, not the finished page. A switched-off role still says so here.
  const onward = q.done && !q.done.off && draft.next ? draft.next : null;
  // The end first goes Back over the question entries, and that lands late: jump before it and the Back undoes the jump.
  // Reloaded before that Back landed: the reload dropped it, so it is asked for again.
  const reloaded = useRef(finished);
  useEffect(() => {
    if (!onward) return;
    const over = historyIdx() - (q.from ?? historyIdx());
    if (over > 0) { if (reloaded.current) { reloaded.current = false; navigate(-over); } return; }
    clearTeachDraft(); void qc.invalidateQueries(); navigate(onward, { replace: true });
  }, [onward, key]); // eslint-disable-line react-hooks/exhaustive-deps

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
    if (draft.listed || draft.hasRole || answers().role) return 'on';
    const mine = fresh();
    const ready = !firstNameProblem(mine.first_name ?? '') && !!mine.based_city_id && !!mine.dance_role && !!mine.avatar_url;
    if (!ready && !atEnd && step && !past(step) && !answers().again?.length) return 'later';
    const status = await ensureTeachingRole(live.current.q?.notMe ?? false);
    if (status === 'incomplete') { await askBasics(atEnd || !!answers().again?.length); return 'moved'; }
    if (status === 'possible_duplicate') { await offerListedPage(); return 'moved'; }
    keep({ role: true });
    clearPending(uid);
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
    const details = afterSave(detailsNow(), patch);
    qc.setQueryData<RoleDetails>(roleDetailsQueryKey('teacher', uid), (r) => (r ? { ...r, details } : r));
    if ('teaching_styles' in patch) keepStyles(uid, []);
  };
  /** Answers the dancer save does not mark as answered, or only takes from a teacher. */
  const saveFinish = async (payload: Partial<Pick<MyDancerEdit, 'nationality' | 'looking_for_partner' | 'whatsapp' | 'show_whatsapp_publicly' | 'instagram'>>) => {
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
    const before = fresh();
    const changed = diffDelta(before, delta);
    if (!Object.keys(changed).length) return;
    const saved = await own.save(changed, before);
    const kept = nameRefused(changed.first_name, before.first_name, saved.first_name);
    if (kept) throw new Refused(kept);
  };

  const partnerNow = (): PartnerDraftV3 => answers().partner ?? partnerPosterBase(fresh());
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
      const whatsapp = withUkCode((a.wa ?? mine.whatsapp ?? '').trim());
      const instagram = a.insta === undefined ? bare(mine.instagram) : bare(a.insta);
      await saveFinish({ ...(whatsapp && whatsapp !== mine.whatsapp ? { whatsapp, show_whatsapp_publicly: true } : {}), ...(instagram && instagram !== bare(mine.instagram) ? { instagram } : {}) });
      if (!instagram && mine.instagram) await saveDancer({ instagram: null });
    }
    if (step === 'p3') {
      const typed = contactToSave(answers(), detailsNow(), fresh());
      if (typed) await saveFinish(typed);
    }
  };

  /** Leaving a question. Every call is safe to send twice, so "Try again" starts from the top. skip = nothing of it is sent. */
  const leave = async (o: { dancer?: DancerDelta; done?: () => void; skip?: boolean; /** Go on after this question instead of the one being left. */ after?: JourneyStep } = {}) => {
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
    // Answered No or skipped: the server cannot tell that from never asked, so this phone does.
    if (step === 'years') markExtra(uid, 'years', typeof detailsNow().years_teaching !== 'number');
    if (step === 'private') markExtra(uid, 'private', lessonsAnswer(answers(), detailsNow()) !== 'yes');
    if (left()) return;
    await advance(o.after);
  };
  const go = (o?: Parameters<typeof leave>[0]) => void run(() => leave(o));
  /** On to the next question, or the end. Asked again at the end: only those questions, then the end. */
  const advance = async (after: JourneyStep | null = step) => {
    const a = answers();
    const again = a.again ?? [];
    const now = step && again.includes(step) ? again.slice(again.indexOf(step) + 1) : sequence(a, detailsNow()).filter((s) => after && ORDER.indexOf(s) > ORDER.indexOf(after));
    if (now.length) goTo(now[0]);
    else await finish();
  };
  const end = (off: boolean) => {
    clearPending(uid);
    keepStyles(uid, []);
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
    // What is still missing is the server's to say. Each is asked again once. No answer = "Try again": never a false "live".
    const list = await readMissingV3();
    if (left()) return;
    const rest = list === 'absent' ? [] : stepsFor(list).filter((s) => s !== 'nation' && !answers().again?.includes(s));
    if (rest.length) return askAgain(rest, true);
    // The page itself answers whether the role is on.
    const id = fresh().profile_id;
    const page = await fetchTeacherProfile(id).catch((e: Error) => { if (e?.message === TEACHER_NOT_FOUND) return 'off' as const; throw e; });
    if (left()) return;
    if (page !== 'off') qc.setQueryData(teacherPageKey(id), page);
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
  const countries = useCountries(step === 'nation');
  /** "No, I do not teach": kept with the account, and nothing was made. */
  const [declined, setDeclined] = useState(false);
  /** The lead or follow pick on the screen: the only copy when storage is blocked or full. */
  const [leadPick, setLeadPick] = useState<{ uid: string; base: string | null; r: (typeof ROLE_CHOICES)[number]['value'] } | null>(null);
  /** The No did not save: "Try again" sends the No, never the ticked styles. */
  const sayingNo = useRef(false);
  const decline = () => void run(async () => {
    sayingNo.current = true;
    await answerDoYou('teacher', false);
    // The No is stored now, even if the rest of this fails: a later "yes" must be sent again.
    keep({ intent: false });
    const mine = fresh();
    if (mine.buyer_roles.includes('teacher')) {
      const rest = mine.buyer_roles.filter((r) => r !== 'teacher');
      const next = await saveMyBuyerRoles(rest.length ? rest : ['dancer'], mine);
      if (next !== mine) put(next);
    }
    clearPending(uid);
    keepStyles(uid, []);
    if (left()) return;
    clearTeachDraft();
    setDeclined(true);
  });

  // ---- what is on screen ------------------------------------------------------------------
  if (declined) return <NotATeacher help={HELP} onDone={() => navigate('/account/dancer', { replace: true })} />;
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

  if (onward) return <Loading />;
  if (q.done) {
    const area = () => { clearTeachDraft(); navigate(AREA_PATHS.teacher, { replace: true }); };
    return q.done.off ? <PageOff help={HELP_URL} onDone={area} /> : <Finished name={name} photo={profile.avatar_url ?? undefined} onContinue={area} />;
  }

  const n = countOf(step!, j, plan ?? []);

  /** For the teacher screens: a refused answer in their own error line, a failed save with "Try again". */
  const shell = { n, busy, onBack: back };
  const failed = { fault, busy };
  const change = (p: Partial<JourneyAnswers>) => { if (fault) setFault(null); keep(p); };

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
      return <TeachName {...shell} help={HELP} extra={<Problem {...failed} again={onNext} />} value={typed} onChange={(v) => { change({ name: v }); if (q.notMe) mark({ notMe: false }); }} onNext={onNext} />;
    }
    case 'city':
      return (
        <TeachCity
          n={n} busy={busy} uid={uid} saved={profile.based_city_id ? { id: profile.based_city_id, name: profile.city_name ?? 'Your city' } : null} onBack={back}
          problem={(again) => <Problem {...failed} again={again} />}
          onSubmit={(id) => go({ dancer: { based_city_id: id }, done: cityDraft.clear })}
        />
      );
    case 'styles': {
      const picked = j.styles ?? [];
      // Only while nothing was made: with a page or the role on, "we have not made a teacher area" would be untrue.
      const mayDecline = !draft.listed && !draft.hasRole && !j.role;
      const onNext = () => { sayingNo.current = false; return picked.length ? go() : refuse('Tick at least one style.'); };
      return <TeachStyles {...shell} extra={<Problem {...failed} again={() => (sayingNo.current ? decline() : onNext())} />} groups={styleGroups([])} also={ALSO_CALLED} picked={picked} onToggle={(v) => { const styles = flip(picked, v); change({ styles }); keepStyles(uid, styles); }} onNo={mayDecline ? decline : undefined} onNext={onNext} />;
    }
    case 'lead': {
      const lead = (leadPick?.uid === uid && leadPick?.base === (profile.dance_role ?? null) ? leadPick?.r : null) ?? readPosterDraft(uid, 'lead', profile.dance_role) ?? profile.dance_role;
      const onNext = () => (lead ? go({ dancer: { dance_role: lead }, done: () => clearPosterDraft(uid, 'lead') }) : refuse('Pick Leader, Follower or Both to continue.'));
      return <TeachLead {...shell} roles={ROLE_CHOICES} extra={<Trouble {...failed} again={onNext} />} value={lead} onPick={(r) => { setLeadPick({ uid, base: profile.dance_role ?? null, r }); writePosterDraft(uid, 'lead', r, profile.dance_role); change({}); }} onNext={onNext} />;
    }
    case 'nation': {
      const picked = j.nation ?? profile.nationality;
      const { title, lead: line, reason } = WORDS.nationality;
      const onNext = () => (picked ? go() : refuse(reason));
      return <TeachCountry {...shell} {...countries} title={title} line={line} extra={<Trouble {...failed} again={onNext} />} picked={picked} onPick={(id) => change({ nation: id })} onNext={onNext} onSkip={() => { rememberSkipped(uid, COUNTRY); change({ nation: undefined }); go({ skip: true }); }} />;
    }
    case 'dyears': {
      const year = j.dyear ?? validStartYear(profile.dance_started_year);
      const onNext = () => (year === null ? refuse('Pick one to continue.') : go({ dancer: { dance_started_year: year } }));
      return <TeachDanced {...shell} extra={<Trouble {...failed} again={onNext} />} year={year} onPick={(y) => change({ dyear: y })} onNext={onNext} />;
    }
    case 'partner': {
      const partner = j.partner ?? partnerPosterBase(profile);
      const onNext = () => { if (!partner.answer) return refuse('Pick one to continue.'); keep({ partner }); go(); };
      return <TeachPartner {...shell} extra={<Trouble {...failed} again={onNext} />} answer={partner.answer} onAnswer={(a) => change({ partner: { ...partner, answer: a } })} onNext={onNext} />;
    }
    case 'wa': {
      const wa = j.wa ?? profile.whatsapp ?? '';
      const insta = j.insta ?? profile.instagram ?? '';
      const onNext = () => {
        if (!askHref('whatsapp', withUkCode(wa))) return refuse(ASK_WAYS[0].bad);
        // A name saved before is not judged again; a typed one is.
        if (j.insta !== undefined && insta.trim() && !askHref('instagram', insta)) return refuse(ASK_WAYS[1].bad);
        go();
      };
      return <TeachWhatsapp {...shell} title={WORDS.whatsapp.title} extra={<Trouble {...failed} again={onNext} />} whatsapp={wa} instagram={insta} onWhatsapp={(v) => change({ wa: v })} onInstagram={(v) => change({ insta: v })} onNext={onNext} />;
    }
    case 'years': {
      const typed = j.years ?? savedYears(details);
      const onNext = () => (parseTeachYears(typed) === undefined ? refuse(YEARS_PROBLEM) : go());
      return <TeachYears {...shell} extra={<Problem {...failed} again={onNext} />} value={typed} onChange={(v) => change({ years: v })} onNext={onNext} onSkip={() => { keep({ years: undefined }); go({ skip: true }); }} />;
    }
    case 'private':
    case 'p1':
    case 'p2':
    case 'p3':
      return <LessonStep step={step} j={j} details={details} contacts={profile} {...shell} fault={fault} onChange={change} onRefuse={refuse} onSave={() => go()} onSkip={() => go({ skip: true, after: 'p3' })} />;
    case 'psheet': {
      const partner = j.partner ?? partnerPosterBase(profile);
      return <TeachIdealPartner {...shell} lists={PARTNER_LISTS} extra={<Problem {...failed} again={() => go()} />} draft={partner} onChange={(d) => change({ partner: d })} onNext={() => go()} onSkip={() => go({ skip: true })} />;
    }
    default:
      return (
        // Capture: who picked the photo (useFaceSend).
        <div style={{ display: 'contents' }} onChangeCapture={face.section.onChangeCapture}>
          <TeachPhoto
            n={n} busy={busy} name={name} photoUrl={profile.avatar_url} send={face.send} onSignIn={() => void signInAgain()} onStage={face.setStage} onNext={() => go()} onBack={face.working ? undefined : back} help={HELP}
            extra={<><Problem {...failed} again={() => go()} />{face.signOutFailed ? <p className="tj-err" role="alert">That did not work. Check your connection and press Sign in again.</p> : null}</>}
          />
        </div>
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
