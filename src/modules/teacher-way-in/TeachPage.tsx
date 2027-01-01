// /teach (flags.teacherWayIn): find yourself, "is this you?", prove the email, own the page. The screens are drawn in
// views/JoinScreens; this file holds the steps, the sign-in and the calls. The step is in the address, so Back is one step.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { useEmailCodeSignIn } from '@/hooks/useEmailCodeSignIn';
import { OTP_CODE_LENGTH, OTP_RESEND_COOLDOWN_SECONDS, PENDING_ROLE_INTENT_KEY, isFirstSignIn } from '@/lib/auth-otp-routing';
import { forgetCodeStep, readCodeStep } from '@/lib/codeStep';
import { TEACHER_LISTING_MESSAGE, dancerMessageUsUrl } from '@/lib/contactLinks';
import { isValidEmail } from '@/lib/contactValidation';
import { readLastAuthEmail } from '@/lib/lastAuthEmail';
import { personPublicName } from '@/lib/personPublicName';
import { BAD_EMAIL, cleanEmail, holdSend, sendRunning, sendWords } from '@/lib/signInWords';
import { TEACHER_NOT_FOUND, fetchTeacherProfile } from '@/lib/teacherProfileData';
import { PRIVACY_PATH, TERMS_PATH, acceptTerms } from '@/lib/termsConsent';
import { trackAuthStep } from '@/lib/trackAuthStep';
import { PosterLoading } from '@/modules/dancer-app/screens/onboarding/PosterFrame';
import '@/modules/dancer-app/theme/dancer-color.css';
import '@/modules/dancer-app/theme/gigPoster.css';
import './teachWayIn.css';
import { canSearch, claimListedPage, readPageState, reportPageTaken, searchUnclaimedTeachers, type ListedRole } from './api';
import { TEACH_QUESTIONS_PATH, readTeachDraft, writeTeachDraft } from './draft';
import { startFromTeach } from './journeyDoor';
import { TEACH_PATH, teachPageStateKey, teachYouHref } from './paths';
import { forgetTeachState, keepTeachState, readTeachState, stepOf, type Intent, type TeachState, type TeachStep } from './teachState';
import type { Found } from './views/Journey';
import { CodeStep, EmailStep, FindYourself, IsThisYou, MessageUs, Refused, Results, TellSentScreen, TellUs } from './views/JoinScreens';
import { BAD_NAME, WRONG_CODE, codeLine, isNameLike, refusalLine } from './words';

/** Put right here (again, or the email step). Every other refusal is for us to sort out. */
const MENDABLE = ['offline', 'email_unproven', 'signed_out'];
const HELP = <MessageUs href={dancerMessageUsUrl(TEACHER_LISTING_MESSAGE)} />;
/** Set on the entries this page pushed: its own Back arrow then really goes back. */
const PUSHED = { teachPushed: true };
/** Where each step's Back arrow goes when the step was opened directly. */
const originOf = (intent: Intent): TeachStep => (intent === 'claim' ? 'you' : intent === 'report' ? 'told' : 'find');


/** The drawn line, with its two words as links. A new tab: leaving the code step would lose the place. */
const TERMS_LINE = (
  <>
    Entering the code confirms you agree to our{' '}
    <a href={TERMS_PATH} target="_blank" rel="noopener noreferrer" className="teach-link">Terms</a> and{' '}
    <a href={PRIVACY_PATH} target="_blank" rel="noopener noreferrer" className="teach-link">Privacy policy</a>.
  </>
);

export default function TeachPage({ role = 'teaching' }: { role?: ListedRole }) {
  const navigate = useNavigate();
  const { search, state: entry } = useLocation();
  const queryClient = useQueryClient();
  const { user, authStatus } = useAuth();
  const uid = user && !user.is_anonymous ? user.id : null;
  const authReady = authStatus !== 'resolving';

  const params = new URLSearchParams(search);
  const id = params.get('id');
  const [st, setSt] = useState<TeachState>(() => {
    const kept = readTeachState();
    return { ...kept, email: kept.email || readLastAuthEmail() };
  });
  const patch = useCallback((p: Partial<TeachState>) => setSt((s) => ({ ...s, ...p })), []);
  /** Signed in and on to the questions: the kept answers are gone and must not be written again. */
  const finished = useRef(false);
  useEffect(() => { if (!finished.current) keepTeachState(st); }, [st]);

  // An address can be opened by hand, so a step whose answers are missing falls back to the one that asks for them.
  let step = stepOf(params.get('step'));
  if ((step === 'you' || step === 'told') && !id) step = 'find';
  if (step === 'results' && !canSearch(st.query)) step = 'find';
  if ((step === 'email' || step === 'code') && st.intent !== 'new' && !id) step = 'find';
  if (step === 'code' && !st.sentTo) step = 'email';

  const hrefOf = (to: TeachStep) => {
    const q = new URLSearchParams();
    if (to !== 'find') q.set('step', to);
    if (id && to !== 'find') q.set('id', id);
    return q.size ? `${TEACH_PATH}?${q}` : TEACH_PATH;
  };
  const go = (to: TeachStep) => navigate(hrefOf(to), { state: PUSHED });
  const back = (to: string) => {
    if ((entry as typeof PUSHED | null)?.teachPushed) navigate(-1);
    else navigate(to, { replace: true });
  };

  const [problem, setProblem] = useState<{ step: TeachStep; code: string } | null>(null);

  // ---- the search and the person ---------------------------------------------------------
  const typed = st.query.trim();
  const lookup = (name: string) => ({ queryKey: ['teach-search', name], queryFn: () => searchUnclaimedTeachers(name), retry: false as const, networkMode: 'always' as const, staleTime: 60_000 });
  // The results step reads what the button just read; a reload there asks again.
  const found = useQuery({ ...lookup(typed), enabled: step === 'results' });
  const [searching, setSearching] = useState(false);
  const [badName, setBadName] = useState(false);
  /** The name being looked up. Changed or left meanwhile: the late answer moves nobody. */
  const looking = useRef<string | null>(null);
  useEffect(() => () => { looking.current = null; setSearching(false); }, [step]);
  const onFind = async () => {
    if (looking.current) return;
    setProblem(null);
    if (!isNameLike(typed)) return setBadName(true);
    looking.current = typed;
    setSearching(true);
    const ok = await queryClient.fetchQuery(lookup(typed)).then(() => true, () => false);
    if (looking.current !== typed) return;
    looking.current = null;
    setSearching(false);
    if (ok) go('results');
    else setProblem({ step: 'find', code: 'offline' });
  };
  const onQuery = (query: string) => {
    looking.current = null;
    setSearching(false);
    setBadName(false);
    setProblem(null);
    patch({ query });
  };

  const picked = id && st.me?.id === id ? st.me : null;
  // Opened from a teacher page or the emailed link: this tab does not hold the person yet.
  const person = useQuery({
    queryKey: ['teach-person', id],
    queryFn: async (): Promise<Found | null> => {
      try {
        const row = await fetchTeacherProfile(id!);
        const name = personPublicName({ ...row, entity_id: row.id });
        return name ? { id: id!, name, city: row.city?.name ?? '', photo: row.photo_url ?? undefined } : null;
      } catch (e) {
        if ((e as Error)?.message === TEACHER_NOT_FOUND) return null;
        throw e;
      }
    },
    enabled: !!id && !picked,
    retry: 1, networkMode: 'always',
  });
  const me = picked ?? person.data ?? null;
  // Nothing to read (a hidden page, a stale link): only the first step searches, so ask for the name there.
  const gone = !picked && person.data === null && (step === 'you' || step === 'told');
  useEffect(() => { if (gone) navigate(TEACH_PATH, { replace: true }); }, [gone, navigate]);

  const owner = useQuery({
    queryKey: teachPageStateKey(id ?? '', uid ?? undefined),
    queryFn: () => readPageState(id!),
    enabled: step === 'you' && !!id && authReady,
    retry: 1, networkMode: 'always', staleTime: 0,
  });
  /** A claim that came back "taken": true whatever an older read said. */
  const [takenId, setTakenId] = useState<string | null>(null);
  const taken = !!id && (takenId === id || owner.data === 'taken');

  // ---- the action: claim, report, or carry on as a new teacher ---------------------------
  const [busy, setBusy] = useState(false);
  const acting = useRef(false);
  /** The email code was right in this sitting: the button now runs the action, never the spent code again. */
  const [proven, setProven] = useState(false);
  /** Signed in, but the server wants this mailbox proven: the email steps are for them too. */
  const [mustProve, setMustProve] = useState(false);
  const shown = problem && problem.step === step ? problem.code : null;

  const questions = (draft: { listed: boolean; profileId: string | null; claimId: string | null; name: string; city: string }) => {
    finished.current = true;
    const href = startFromTeach(uid, role, draft);
    forgetTeachState();
    void queryClient.invalidateQueries();
    navigate(href, { replace: true });
  };

  /** The questions sent them here to look at a listed page: "not me" goes back and finishes their own page. */
  const notMe = (at: 'find' | 'you'): boolean => {
    const kept = readTeachDraft();
    if (!uid || !kept?.q?.dup || (at === 'you' && kept.q.dup !== id)) return false;
    writeTeachDraft({ ...kept, q: { ...kept.q, dup: null, notMe: true } });
    navigate(TEACH_QUESTIONS_PATH, { replace: true, state: { finish: true } });
    return true;
  };

  const act = async (intent: Intent, at: TeachStep) => {
    if (acting.current) return;
    if (intent === 'new') { acting.current = true; questions({ listed: false, profileId: null, claimId: null, name: typed, city: '' }); return; }
    if (!id) return;
    acting.current = true;
    setBusy(true);
    setProblem(null);
    const answer = intent === 'claim' ? await claimListedPage(id, role) : await reportPageTaken(id, st.words);
    acting.current = false;
    setBusy(false);
    if (intent === 'claim') trackAuthStep({ step: 'claim', outcome: answer.ok ? 'ok' : answer.code === 'offline' || answer.code === 'unknown' ? 'error' : 'refused' });
    if (answer.ok) {
      if ('claimId' in answer) questions({ listed: true, profileId: id, claimId: answer.claimId as string | null, name: me?.name ?? '', city: me?.city ?? '' });
      else { patch({ toldFor: id }); if (at !== 'told') navigate(hrefOf('told'), { replace: true }); }
      return;
    }
    if (answer.code === 'taken') { setTakenId(id); if (at !== 'you') navigate(hrefOf('you'), { replace: true }); return; }
    // Free again since the "taken" screen was drawn: ask "is this you?" once more.
    if (answer.code === 'not_taken') {
      setTakenId(null);
      void queryClient.invalidateQueries({ queryKey: teachPageStateKey(id, uid ?? undefined) });
      navigate(hrefOf('you'), { replace: true });
      return;
    }
    // Signed in without a code (a password), or signed out meanwhile: the email step is the way on.
    if ((answer.code === 'email_unproven' && !proven && at !== 'code') || answer.code === 'signed_out') {
      setProven(false);
      setMustProve(answer.code === 'email_unproven');
      patch({ intent, email: user?.email ?? st.email });
      setProblem({ step: 'email', code: answer.code });
      if (at === 'code') navigate(hrefOf('email'), { replace: true });
      else go('email');
      return;
    }
    setProblem({ step: at, code: answer.code });
  };

  /** Signed in: straight to the action. Signed out: the email first. */
  const proceed = (intent: Intent) => {
    patch({ intent });
    if (uid) void act(intent, step);
    else go('email');
  };

  const onYes = async () => {
    if (uid) return proceed('claim');
    // Signed out: never ask for an email the page cannot use.
    if (acting.current) return;
    acting.current = true;
    setBusy(true);
    setProblem(null);
    const { data, isError } = await owner.refetch();
    acting.current = false;
    setBusy(false);
    if (isError || !data) setProblem({ step: 'you', code: 'offline' });
    else if (data === 'unavailable') setProblem({ step: 'you', code: 'not_claimable' });
    else if (data !== 'taken') proceed('claim');
  };

  // ---- the email and the code ------------------------------------------------------------
  const [code, setCode] = useState('');
  const [sendError, setSendError] = useState<string | null>(null);
  const [resent, setResent] = useState(false);
  const [badLength, setBadLength] = useState(false);
  const checking = useRef(false);
  const auth = useEmailCodeSignIn({
    surface: 'teach',
    // The emailed link opens another tab, on the question the code was for.
    returnTo: hrefOf(originOf(st.intent)),
    codeEmail: step === 'code' ? st.sentTo : undefined,
    skipRefusedCode: true,
    tellBlockedDomain: true,
    verifiedRoute: (u) => (isFirstSignIn(u) ? 'new' : 'returning'),
    onVerified: async (_u, handOver) => {
      forgetCodeStep();
      setProven(true);
      await acceptTerms();
      let work: Promise<void> | undefined;
      handOver(() => { work = act(st.intent, 'code'); });
      await work;
      // After the claim, so the page the person chose comes first; it never throws.
      void import('@/lib/finishSignIn').then((m) => m.finishInPageSignIn(queryClient)).catch(() => undefined);
    },
  });

  const send = async () => {
    if (acting.current) return;
    const address = cleanEmail(st.email);
    if (!isValidEmail(address)) return setSendError(BAD_EMAIL);
    acting.current = true;
    setBusy(true);
    setSendError(null);
    setProblem(null);
    try {
      while (sendRunning()) await sendRunning();
      const last = readCodeStep('signin');
      // Sent a moment ago (Back, then on again): the mail server takes no second one yet, and the first still works.
      const fresh = last?.email === address && last.wrong === 0 && Date.now() - last.at < OTP_RESEND_COOLDOWN_SECONDS * 1000;
      if (!fresh) {
        // As the sign-in popup: no role left over from an earlier sign-up form.
        try {
          localStorage.removeItem('pending_profile_role');
          localStorage.removeItem(PENDING_ROLE_INTENT_KEY);
        } catch { /* storage blocked: nothing was kept */ }
        const sending = auth.send({ email: address, createUser: true });
        holdSend(sending);
        const result = await sending;
        if (result !== 'sent') return setSendError(sendWords(result));
      }
      setCode('');
      setResent(false);
      setProven(false);
      patch({ email: address, sentTo: address });
      if (stepOf(new URLSearchParams(window.location.search).get('step')) === 'email') go('code');
    } finally {
      acting.current = false;
      setBusy(false);
    }
  };
  const resend = () => void auth.resend(async () => {
    setSendError(null);
    setResent(false);
    const sending = auth.send({ email: st.sentTo, createUser: true });
    holdSend(sending);
    const result = await sending;
    if (result === 'sent') { setCode(''); setBadLength(false); setResent(true); return 'sent'; }
    setSendError(sendWords(result));
    return result === 'rate_limited' ? 'wait' : 'failed';
  });
  const check = async () => {
    if (proven) return act(st.intent, 'code');
    const digits = code.replace(/\D/g, '');
    if (checking.current) return;
    if (digits.length !== OTP_CODE_LENGTH) return setBadLength(true);
    checking.current = true;
    const end = await auth.verify(digits);
    checking.current = false;
    // The account move failed: its own screen shows over this one, and nothing was claimed.
    if (end === 'stopped') { forgetCodeStep(); navigate(hrefOf(originOf(st.intent)), { replace: true }); }
  };

  // Signed in on the email steps without a code of ours (a reload after it, another tab): back to the question, whose
  // button now acts at once.
  const elsewhere = !!uid && (step === 'email' || step === 'code') && !proven && !auth.isVerifying && !busy && !problem && !mustProve;
  const originHref = hrefOf(originOf(st.intent));
  useEffect(() => {
    if (elsewhere && !checking.current) navigate(originHref, { replace: true });
  }, [elsewhere, originHref, navigate]);
  useEffect(() => { window.scrollTo(0, 0); }, [step]);

  // ---- what is on screen -----------------------------------------------------------------
  const offline = shown === 'offline';
  const line = shown ? refusalLine(shown) : null;
  const loading = <div className="dancer-app" data-look="poster"><PosterLoading /></div>;
  const notListed = () => { if (!notMe('find')) proceed('new'); };

  /** No name to look up yet, or a read that failed: the same first screen, with the typed name kept. */
  const find = (again?: { busy: boolean; retry: () => void }) => (
    <FindYourself
      query={st.query}
      onQuery={onQuery}
      searching={again?.busy ?? searching}
      offline={!!again || offline}
      error={badName ? BAD_NAME : again || offline ? refusalLine('offline') : null}
      onFind={again?.retry ?? (() => void onFind())}
      onNotListed={notListed}
      onLeave={() => navigate('/')}
    />
  );

  const screen = () => {
    if (!authReady) return loading;
    // The report keeps its words on screen and offers "Try again" after any refusal.
    if (shown && !MENDABLE.includes(shown) && step !== 'told') {
      return <Refused text={refusalLine(shown)} help={dancerMessageUsUrl(TEACHER_LISTING_MESSAGE)} onBack={() => { setProblem(null); if (step === 'code') navigate(hrefOf(originOf(st.intent)), { replace: true }); }} />;
    }
    if (step === 'find') return find();
    if (step === 'results') {
      // A reload here: the pale rows, or the name with "Try again".
      if (!found.data) return find({ busy: !found.isError || found.isFetching, retry: () => void found.refetch() });
      return <Results rows={found.data} onPick={(f) => { setProblem(null); patch({ me: f }); navigate(teachYouHref(f.id), { state: PUSHED }); }} onNotListed={notListed} onBack={() => back(TEACH_PATH)} />;
    }
    const leaveEmail = () => { setProblem(null); setSendError(null); setResent(false); back(hrefOf(step === 'code' ? 'email' : originOf(st.intent))); };
    if (step === 'email') {
      return (
        <EmailStep
          email={st.email} onEmail={(email) => { patch({ email }); setSendError(null); }} busy={busy}
          error={line ?? sendError} again={!!sendError && navigator.onLine === false} help={HELP} terms={TERMS_LINE}
          onSend={() => void send()} onBack={leaveEmail}
        />
      );
    }
    if (step === 'code') {
      return (
        <CodeStep
          email={st.sentTo} code={code} onCode={(v) => { setCode(v); setBadLength(false); if (auth.codeFault?.kind !== 'wrong') auth.clearCodeFault(); }}
          error={line ?? sendError ?? (badLength ? WRONG_CODE : proven ? null : codeLine(auth))} again={offline}
          busy={busy || auth.isVerifying || (!proven && auth.locked)} resent={resent} wait={auth.resting ? auth.countdown : 0} resending={auth.isResending}
          help={HELP} terms={TERMS_LINE} onCheck={() => void check()} onResend={proven ? undefined : resend} onBack={leaveEmail}
        />
      );
    }
    if (!me) {
      if (person.isPending) return loading;
      return person.isError ? find({ busy: person.isFetching, retry: () => void person.refetch() }) : find();
    }
    if (step === 'told') {
      if (st.toldFor === id) return <TellSentScreen onDone={() => navigate('/')} />;
      return <TellUs words={st.words} onWords={(words) => patch({ words })} busy={busy} error={line} offline={!!shown} help={HELP} onSend={() => proceed('report')} onBack={() => back(hrefOf('you'))} />;
    }
    return (
      <IsThisYou
        teacher={me} taken={taken} busy={busy || owner.isLoading} error={line} offline={offline}
        onYes={() => void onYes()}
        onNo={() => { setProblem(null); if (!notMe('you')) back(TEACH_PATH); }}
        onBack={() => { setProblem(null); back(TEACH_PATH); }}
        onTell={() => { setProblem(null); patch({ intent: 'report' }); go('told'); }}
      />
    );
  };

  return <div className="teach-way">{screen()}</div>;
}
