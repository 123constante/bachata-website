import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { useSetupScreen } from '@/lib/focusMode';
import { useInviteTap } from '@/modules/teacher-way-in/useInviteTap';
import { AlreadyClaimed, InviteBroke, InviteDone, InviteEmail, InvitePage, InviteWait, LinkDead } from '@/modules/teacher-way-in/views/InviteScreens';
import { JoinErr, JoinGo, TeachJoinShell, Tick } from '@/modules/teacher-way-in/views/TeachJoinShell';
import { firstName, shortDay } from './classJoinApi';
import {
  claimAuthHref, claimReturnTo, peekTeacherClaim, redeemTeacherClaim,
  type ClaimPeek, type ClaimRedeemStatus,
} from './teacherClaimApi';

const GENERIC = 'Something went wrong. Try again.';

type Step = 'loading' | 'retry' | 'closed' | 'open' | 'linked' | 'requested' | 'taken';

/** The same endings whether the link said so when it was opened or when it was tapped. */
const stepOfAnswer = (s: ClaimRedeemStatus): Step => (s === 'linked' || s === 'requested' || s === 'taken' ? s : 'closed');

/** /claim/teacher/:token, the organiser's invite. key: another link starts clean. */
export default function TeacherClaimPage() {
  const { token = '' } = useParams();
  return <InvitePage><TeacherClaim key={token} token={token} /></InvitePage>;
}

function TeacherClaim({ token }: { token: string }) {
  // Sign-in doors (flag): the email box signed out, kept up while its own code signs in (it leaves through /auth/callback).
  const [signingIn, setSigningIn] = useState(false);
  const { user, isLoading } = useAuth();
  const authLoading = isLoading && !signingIn;
  const [step, setStep] = useState<Step>('loading');
  const [peek, setPeek] = useState<ClaimPeek | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Two taps can land before the button greys out.
  const claiming = useRef(false);

  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    setStep('loading');
    peekTeacherClaim(token)
      .then((p) => {
        if (!live) return;
        setPeek(p);
        setStep(p.status === 'open' ? 'open' : stepOfAnswer(p.status));
      })
      .catch(() => { if (live) setStep('retry'); });
    return () => { live = false; };
  }, [token, attempt]);

  const claim = async () => {
    if (claiming.current) return;
    claiming.current = true;
    setBusy(true); setError(null);
    try {
      const r = await redeemTeacherClaim(token);
      setStep(stepOfAnswer(r.status));
    } catch {
      setError(GENERIC);
    } finally { claiming.current = false; setBusy(false); }
  };

  const open = step === 'open' && !authLoading;
  const door = useInviteTap({ link: claimReturnTo(token), signedIn: !!user && !signingIn, open, run: () => void claim() });
  // Setup state: the open claim screen and its email step only (not loading, retry, closed, linked or requested).
  useSetupScreen(open);

  if (step === 'loading' || authLoading) return <InviteWait />;
  if (step === 'retry') return <InviteBroke onAgain={() => setAttempt((n) => n + 1)} />;
  if (step === 'closed') return <LinkDead line="Ask the organiser to send you a new one." />;
  if (step === 'taken') return <AlreadyClaimed />;
  if (step === 'linked') return <InviteDone big={<>It&rsquo;s yours</>} line="Your teacher profile is now on your account." />;
  if (step === 'requested') return <TeachJoinShell icon={<Tick />} big="Thanks" line={<>We&rsquo;ll check it&rsquo;s you and link it within a day.</>} foot={<JoinGo to="/">Done</JoinGo>} />;
  if (door.asking) return <InviteEmail returnTo={claimReturnTo(token)} surface="teacher_claim" onChecking={setSigningIn} authHref={(mode) => claimAuthHref(token, mode)} busy={signingIn} onBack={door.forget} />;
  const name = firstName(peek?.displayName ?? null);
  const day = shortDay(peek?.nightDate ?? null);
  return (
    <TeachJoinShell
      bar="Your invite" face={{ name }} big={`Hi ${name}`}
      line={<>You&rsquo;re teaching at {peek?.eventName ?? 'the event'}{day ? ` on ${day}` : ''}. This is your teacher profile on Bachata Calendar.</>}
      foot={<>
        <JoinErr>{error}</JoinErr>
        <JoinGo onClick={door.tap} disabled={busy}>Claim my profile</JoinGo>
        <p className="tj-small tj-c">Use the email the organiser has for you, so we can match you.</p>
      </>}
    />
  );
}
