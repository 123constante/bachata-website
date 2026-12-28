import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import GlobalLayout from '@/components/layout/GlobalLayout';
import { CardSignInDoor } from '@/components/auth/CardSignInDoor';
import { useAuth } from '@/hooks/useAuth';
import { flags } from '@/lib/featureFlags';
import { useSetupScreen } from '@/lib/focusMode';
import { useSeo } from '@/lib/seo/useSeo';
import { useNoindexMeta } from '@/hooks/useNoindexMeta';
import { buildBreadcrumbs } from '@/lib/breadcrumbs';
import { DEFAULT_SIGNUP_ROLES, withTeacherRole } from '@/lib/auth-otp-routing';
import { journeyOn, openJourney } from '@/modules/teacher-way-in/journeyDoor';
import { CLAIM_ANYONE_ENABLED } from './claimAnyoneFlag';
import ClaimAnyonePage from './ClaimAnyonePage';
import { EmailCodeProof } from '@/modules/organiser/shared/components/EmailCodeProof';
import { USED_SIGNED_OUT, linkState } from '@/modules/organiser/shared/singleUseLink';
import {
  peekTeacherAdminClaim, redeemTeacherAdminClaim, teacherLinkReturnTo, type PeekAnswer, type RedeemStatus,
} from './teacherAdminClaimApi';

const BTN = 'inline-flex w-full min-h-[48px] items-center justify-center rounded-xl bg-primary px-4 text-[15px] font-semibold text-primary-foreground disabled:opacity-50';
const GHOST = 'inline-flex w-full min-h-[48px] items-center justify-center rounded-xl border border-border px-4 text-[15px] font-semibold';
const DEAD = 'This link doesn\u2019t work any more. Ask the person who sent it for a new one.';
const OUTCOME_COPY: Partial<Record<RedeemStatus, string>> = {
  used: DEAD, revoked: DEAD, expired: DEAD, invalid: DEAD,
  taken: 'This profile already has an owner.',
  rate_limited: 'Too many tries. Wait a minute, then try again.',
  already_linked: 'Your account already has a profile. Ask the person who sent the link.',
};

/** /claim/teacher-link/:token (flag teacherAdminClaim). Switch CLAIM_ANYONE_ENABLED on: the claim screen for anyone. */
export default function TeacherLinkClaimPage() {
  return CLAIM_ANYONE_ENABLED ? <ClaimAnyonePage /> : <TeacherOnlyClaimPage />;
}

/** Today's page, unchanged (switch off). */
function TeacherOnlyClaimPage() {
  useNoindexMeta(true);
  useSeo({ title: 'Claim your profile', description: 'Make your teacher profile yours on Bachata Calendar.' });
  const { token = '' } = useParams<{ token: string }>();
  // Sign-in doors (flag): the email box signed out, kept up while its own code signs in (it leaves through /auth/callback).
  const [signingIn, setSigningIn] = useState(false);
  const { user, authStatus } = useAuth();
  const signedOut = !user || signingIn;
  const resolving = authStatus === 'resolving' && !signingIn;
  const navigate = useNavigate();
  const uid = user?.id;
  const [peek, setPeek] = useState<PeekAnswer | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<RedeemStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    peekTeacherAdminClaim(token).then((p) => { if (live) setPeek(p); }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [token]);

  /** A teacher with a compulsory blank: the questions first, then the teacher area. */
  const goArea = useCallback(async (live: () => boolean = () => true) => {
    const href = !journeyOn() ? null : await openJourney({ uid, way: 'link', back: '/account/t', next: '/account/t' });
    if (!live()) return;
    if (href) navigate(href, { replace: true });
    else navigate('/account/t');
  }, [uid, navigate]);

  // False once they press Back: a slow read must not pull them on.
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  // A signed-in owner tapping their own used link: the database answers already_linked + ok, so send them on.
  const link = peek && linkState(peek.status, !signedOut);
  const usedByMe = link === 'check_owner';
  useEffect(() => {
    if (!usedByMe) return;
    let live = true;
    redeemTeacherAdminClaim(token).then((r) => { if (live && r.status === 'already_linked' && r.ok) return goArea(() => live); }).catch(() => {});
    return () => { live = false; };
  }, [usedByMe, token, goArea]);

  const redeem = async () => {
    setBusy(true); setError(null);
    try {
      const r = await redeemTeacherAdminClaim(token);
      if (r.status === 'redeemed' || (r.status === 'already_linked' && r.ok)) await goArea(() => mounted.current);
      else setOutcome(r.status);
    } catch { setError('Something went wrong. Try again.'); } finally { setBusy(false); }
  };

  // Setup states: "Is this you?" and the email-code proof. Not loading, failed or dead-link states.
  useSetupScreen(!failed && !!peek && !resolving && peek.status === 'open' && (!outcome || outcome === 'email_unproven'));

  const authHref = (mode: 'signup' | 'signin') => `/auth?mode=${mode}&returnTo=${encodeURIComponent(teacherLinkReturnTo(token))}`;
  let body: JSX.Element;
  if (failed) {
    body = <><h1 className="text-[22px] font-bold">Something went wrong</h1><p className="text-[14px] text-muted-foreground">Check your connection and open the link again.</p></>;
  } else if (!peek || resolving) {
    body = <p className="text-[14px] text-muted-foreground" role="status">One moment&hellip;</p>;
  } else if (link === 'sign_in') {
    body = <><h1 className="text-[22px] font-bold">{USED_SIGNED_OUT.title}</h1><p className="text-[14px] text-muted-foreground" data-testid="claim-used">{USED_SIGNED_OUT.body}</p><Link to={authHref('signin')} className={BTN}>{USED_SIGNED_OUT.button}</Link></>;
  } else if (peek.status !== 'open' || (outcome && outcome !== 'email_unproven')) {
    const msg = (outcome && OUTCOME_COPY[outcome]) || DEAD;
    body = <><h1 className="text-[22px] font-bold">{outcome === 'taken' ? 'Already claimed' : outcome === 'already_linked' ? 'Profile already linked' : 'Link not working'}</h1><p className="text-[14px] text-muted-foreground" data-testid="claim-dead">{msg}</p><Link to="/" className={BTN}>Go to Bachata Calendar</Link></>;
  } else if (outcome === 'email_unproven') {
    body = (
      <>
        <h1 className="text-[22px] font-bold">Check your email</h1>
        {outcome === 'email_unproven' && <p className="text-[14px] text-muted-foreground" data-testid="claim-unproven">Please sign in with the email code first, so we know it is you.</p>}
        <EmailCodeProof email={user?.email ?? ''} returnTo={teacherLinkReturnTo(token)} onProven={() => { setOutcome(null); void redeem(); }} />
      </>
    );
  } else {
    body = (
      <>
        {signedOut ? (
          // Mockup D card (signed out). No city yet (older peek answer): just "Teacher".
          <>
            <h1 className="-mx-4 -mt-3 border-b border-border px-[14px] py-[10px] text-[13px] font-bold">Is this you?</h1>
            <div className="flex items-center gap-[10px] rounded-[10px] border border-border p-2" data-testid="claim-card">
              <span aria-hidden="true" className="h-[38px] w-[38px] flex-none rounded-full border-2 border-dashed border-muted-foreground" />
              <div>
                <p className="text-[13px] font-bold" data-testid="claim-name">{peek.displayName ?? 'This teacher'}</p>
                <p className="text-[12px] text-muted-foreground" data-testid="claim-role">{peek.city ? <>Teacher &middot; {peek.city}</> : 'Teacher'}</p>
              </div>
            </div>
          </>
        ) : (
          <>
            <h1 className="text-[22px] font-bold">Is this you?</h1>
            <p className="text-[18px] font-semibold" data-testid="claim-name">{peek.displayName ?? 'This teacher'}</p>
          </>
        )}
        <p className="text-[14px] text-muted-foreground">{signedOut && flags.signinDoors ? 'Add your email. We send you a code. This link works once.' : !user ? 'Create an account to take over this page. You can add your photo next.' : 'Sign in with your email. We send you a code. This link works once.'}</p>
        {error && <p role="alert" className="text-[14px] text-destructive">{error}</p>}
        {!signedOut ? (
          <button type="button" className={BTN} disabled={busy} onClick={() => void redeem()}>This is me</button>
        ) : flags.signinDoors ? (
          // The roles /auth?mode=signup stores for a new account from this link.
          <CardSignInDoor returnTo={teacherLinkReturnTo(token)} surface="teacher_link_claim" mode="signup" onChecking={setSigningIn}
            signUpRole={{ role: 'dancer', roles: withTeacherRole(DEFAULT_SIGNUP_ROLES) }} />
        ) : (
          <>
            <Link to={authHref('signup')} className={BTN}>Create account</Link>
            <Link to={authHref('signin')} className={GHOST}>I already have an account &middot; Sign in</Link>
          </>
        )}
      </>
    );
  }
  return (
    <GlobalLayout breadcrumbs={buildBreadcrumbs('claim.teacherLink')}>
      <main className="mx-auto flex w-full max-w-md flex-col gap-3 px-4 pb-6 pt-3" data-testid="teacher-link-claim">{body}</main>
    </GlobalLayout>
  );
}
