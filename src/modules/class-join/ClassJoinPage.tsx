import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { TEACHER_LISTING_MESSAGE, dancerMessageUsUrl } from '@/lib/contactLinks';
import { useSetupScreen } from '@/lib/focusMode';
import { toDancerError } from '@/modules/dancer-app/api/errors';
import { linkState } from '@/modules/organiser/shared/singleUseLink';
import SetupPromptCard from '@/modules/setup-profile/SetupPromptCard';
import { fetchMyDancerEdit, saveMyDancerProfile } from '@/modules/dancer-app/api/rpc';
import { cleanFirstName, firstNameProblem } from '@/modules/dancer-app/firstNameRule';
import { saveMyRole } from '@/modules/areas/shared/areaApi';
import { roleErrorMessage } from '@/modules/areas/shared/errorCopy';
import { classDraft, inviteTap } from '@/modules/teacher-way-in/draft';
import { useInviteTap } from '@/modules/teacher-way-in/useInviteTap';
import { InviteBroke, InviteDone, InviteEmail, InvitePage, InviteWait, LinkDead, LinkUsed } from '@/modules/teacher-way-in/views/InviteScreens';
import { PageOff } from '@/modules/teacher-way-in/views/JoinScreens';
import { Chips, JoinBox, JoinErr, JoinGo, TeachJoinShell } from '@/modules/teacher-way-in/views/TeachJoinShell';
import {
  classDays, codeOf, ensureMyProfile, firstName, joinAuthHref, joinReturnTo, shortDay, peekClassInvite, redeemClassInvite, splitName,
  type Peek, type Redeemed,
} from './classJoinApi';

const LEVELS = ['Beginner', 'Improver', 'Intermediate', 'Advanced'] as const;
const GENERIC = 'Something went wrong. Try again.';
const INVITE_DEAD: readonly (string | null)[] = ['invite_invalid', 'invite_closed', 'invite_revoked', 'invite_expired'];

type Step = 'loading' | 'retry' | 'claimed' | 'closed' | 'open' | 'details' | 'setup' | 'off' | 'done';

/** /join/class/:token. key: another invite starts clean. */
export default function ClassJoinPage() {
  const { token = '' } = useParams();
  return <ClassJoin key={token} token={token} />;
}

function ClassJoin({ token }: { token: string }) {
  const link = joinReturnTo(token);
  const navigate = useNavigate();
  // Sign-in doors (flag): the email box signed out, kept up while its own code signs in (it leaves through /auth/callback).
  const [signingIn, setSigningIn] = useState(false);
  const { user, isLoading } = useAuth();
  const authLoading = isLoading && !signingIn;
  const [step, setStep] = useState<Step>('loading');
  const [peek, setPeek] = useState<Peek | null>(null);
  const [done, setDone] = useState<Redeemed | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Two taps can land before the button greys out.
  const working = useRef(false);
  const [needName, setNeedName] = useState(false);
  const [first, setFirst] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);
  const [surname, setSurname] = useState('');
  const [levels, setLevels] = useState<string[]>([]);

  const [attempt, setAttempt] = useState(0);

  const uid = user?.id ?? null;

  // The details step is a setup screen: no site nav (loading, retry, closed, open, done keep it).
  useSetupScreen(step === 'details' && !authLoading);

  // What they type on the details step is kept over a reload or an expired session.
  useEffect(() => {
    if (step === 'details' && uid) classDraft.write(uid, link, { first, surname, levels });
    if (step === 'done' || step === 'closed' || step === 'off') { classDraft.clear(); inviteTap.drop(link); }
  }, [step, uid, link, first, surname, levels]);

  useEffect(() => {
    let live = true;
    setStep('loading');
    peekClassInvite(token)
      .then((p) => {
        if (!live) return;
        setPeek(p);
        setStep(p.status === 'open' || p.status === 'claimed' ? p.status : 'closed');
      })
      .catch(() => { if (live) setStep('retry'); });
    return () => { live = false; };
  }, [token, attempt]);

  // A used link may be this person's own (page reloaded after claiming): the server answers
  // the claimer with the same success and refuses everyone else.
  const signedIn = !!user;
  useEffect(() => {
    if (step !== 'claimed' || authLoading) return;
    if (!signedIn) return; // the body offers sign-in, with the way back to this link
    let live = true;
    redeemClassInvite(token)
      .then((r) => { if (live) { setDone(r); setStep('done'); } })
      .catch((e) => { if (live) setStep(INVITE_DEAD.includes(codeOf(e)) ? 'closed' : 'retry'); });
    return () => { live = false; };
  }, [step, authLoading, signedIn, token]);

  const fail = (e: unknown) => {
    if (INVITE_DEAD.includes(codeOf(e))) {
      setError(null);
      setStep('closed');
    } else {
      setError(GENERIC);
    }
  };

  /** saved = the teacher details were just saved: still no teacher page means the role is switched off. */
  const redeem = async (saved = false) => {
    try {
      const r = await redeemClassInvite(token);
      setDone(r);
      setStep('done');
    } catch (e) {
      if (saved && codeOf(e) === 'no_teacher_profile') {
        setStep('off');
      } else if (codeOf(e) === 'no_teacher_profile') {
        let mine: Awaited<ReturnType<typeof fetchMyDancerEdit>>;
        try {
          mine = await fetchMyDancerEdit();
        } catch (fe) {
          // Ensure ran but the account's own row is hidden: only the setup flow can bring it back.
          // Any other failure says nothing about the name: asking here would save over it.
          setStep(toDancerError(fe).code === 'no_profile' ? 'setup' : 'retry');
          return;
        }
        const empty = !mine?.first_name;
        const s = splitName(peek?.displayName ?? null);
        setNeedName(empty);
        const typed = uid ? classDraft.read(uid, link) : null;
        if (empty) { setFirst(typed?.first ?? s.first); setSurname(typed?.surname ?? s.surname); }
        if (typed) setLevels(typed.levels);
        inviteTap.add(link); // a reload comes straight back here
        setStep('details');
      } else {
        fail(e);
      }
    }
  };

  const onShow = async () => {
    if (working.current) return;
    working.current = true;
    setBusy(true); setError(null);
    try {
      await ensureMyProfile();
      await redeem();
    } catch (e) { fail(e); } finally { working.current = false; setBusy(false); }
  };

  const valid = levels.length > 0 && (!needName || first.trim() !== '');
  const onSave = async () => {
    const problem = needName ? firstNameProblem(first) : null;
    setNameError(problem);
    if (problem || working.current) return;
    working.current = true;
    setBusy(true); setError(null);
    try {
      if (needName) await saveMyDancerProfile({ first_name: cleanFirstName(first), surname: surname.trim() || null });
      await saveMyRole('teacher', { levels_taught: levels });
      await redeem(true);
    } catch (e) {
      setError(codeOf(e) ? GENERIC : roleErrorMessage(e));
    } finally { working.current = false; setBusy(false); }
  };

  const toggle = (l: string) => setLevels((cur) => (cur.includes(l) ? cur.filter((x) => x !== l) : [...cur, l]));
  const open = step === 'open' && !authLoading;
  const door = useInviteTap({ link, signedIn: signedIn && !signingIn, open, run: () => void onShow() });
  const backToOpen = () => { door.forget(); setError(null); setStep('open'); };
  const email = <InviteEmail returnTo={link} surface="class_invite" onChecking={setSigningIn} authHref={(mode) => joinAuthHref(token, mode)} busy={signingIn} onBack={backToOpen} />;

  // As it was: the set-up card has its own look everywhere.
  if (step === 'setup' && !authLoading) {
    return (
      <main className="mx-auto flex min-h-[60vh] max-w-md flex-col justify-center gap-3 p-3">
        <SetupPromptCard />
        <Link to="/" className="flex min-h-[48px] w-full items-center justify-center rounded-xl border border-border px-4 text-sm font-semibold text-foreground">Back to the calendar</Link>
      </main>
    );
  }

  const screen = () => {
    if (step === 'claimed' && !authLoading && linkState(step, signedIn) === 'sign_in') return <LinkUsed signIn={joinAuthHref(token, 'signin')} />;
    if (step === 'loading' || step === 'claimed' || authLoading) return <InviteWait />;
    if (step === 'retry') return <InviteBroke onAgain={() => setAttempt((n) => n + 1)} />;
    if (step === 'closed') return <LinkDead line="Ask the organiser to send you a new one." />;
    if (step === 'off') return <PageOff help={dancerMessageUsUrl(TEACHER_LISTING_MESSAGE)} onDone={() => navigate('/')} />;
    if (step === 'done') {
      const from = shortDay(done?.firstDate ?? null);
      return <InviteDone bar="Done" big={<>You&rsquo;re on the class</>} line={`${done?.classTitle ?? 'The class'} at ${done?.eventName ?? 'the event'}${from ? `, from ${from}` : ''}.`} />;
    }
    if (step === 'details') {
      // The session ran out on this step: the email step, then straight back here with what was typed.
      if (!signedIn || signingIn) return email;
      return (
        <TeachJoinShell
          bar="Your class" onBack={busy ? undefined : backToOpen} big="Last step: your teacher details"
          line={[peek?.classTitle, classDays(peek?.nightDate ?? null, peek?.forward ?? false)].filter(Boolean).join(' \u00b7 ')}
          foot={<>
            <JoinErr>{error}</JoinErr>
            {levels.length ? null : <p className="tj-line tj-c">Tick a level first.</p>}
            <JoinGo disabled={!valid || busy} onClick={() => void onSave()}>Save and show me on the class</JoinGo>
          </>}
        >
          {needName ? (
            <>
              <JoinBox label="First name" value={first} onChange={(v) => { setFirst(v); setNameError(null); }} maxLength={40} autoComplete="given-name" error={nameError} />
              <JoinBox label="Surname" value={surname} onChange={setSurname} maxLength={40} autoComplete="family-name" />
            </>
          ) : null}
          <Chips label="Levels you teach" options={LEVELS.map((value) => ({ value }))} on={(l) => levels.includes(l)} pick={toggle} />
        </TeachJoinShell>
      );
    }
    if (door.asking) return email;
    const name = firstName(peek?.displayName ?? null);
    const day = shortDay(peek?.nightDate ?? null);
    return (
      <TeachJoinShell
        bar="Your class" face={{ name }} big={`Hi ${name}`}
        line={<>You&rsquo;re teaching {peek?.classTitle ?? 'a class'} at {peek?.eventName ?? 'the event'}{day ? ` on ${day}` : ''}{peek?.forward ? ' and the weeks after' : ''}.</>}
        foot={<><JoinErr>{error}</JoinErr><JoinGo onClick={door.tap} disabled={busy}>Show me on the class</JoinGo></>}
      />
    );
  };
  return <InvitePage>{screen()}</InvitePage>;
}
