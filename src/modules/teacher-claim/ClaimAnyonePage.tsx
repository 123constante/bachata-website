import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { useSetupScreen } from '@/lib/focusMode';
import { useSeo } from '@/lib/seo/useSeo';
import { useNoindexMeta } from '@/hooks/useNoindexMeta';
import { DEFAULT_SIGNUP_ROLES, withClaimRoles } from '@/lib/auth-otp-routing';
import { EmailCodeProof, type CodeProofLook } from '@/modules/organiser/shared/components/EmailCodeProof';
import { linkState } from '@/modules/organiser/shared/singleUseLink';
import { journeyOn, openJourney } from '@/modules/teacher-way-in/journeyDoor';
import { useInviteTap } from '@/modules/teacher-way-in/useInviteTap';
import { AlreadyClaimed, HasProfile, InviteBroke, InviteEmail, InvitePage, InviteWait, LinkDead, LinkUsed, TooManyTries } from '@/modules/teacher-way-in/views/InviteScreens';
import { JoinErr, JoinGo, TeachJoinShell } from '@/modules/teacher-way-in/views/TeachJoinShell';
import { teacherLinkReturnTo, type RedeemStatus } from './teacherAdminClaimApi';
import { areaForRoles, peekClaimLink, redeemClaimLink, type ClaimPeek, type ClaimRole } from './claimAnyoneApi';

// Claim link for anyone (switch VITE_ENABLE_CLAIM_ANYONE), and with the switch off the teacher-only link: the same screens.
const PROOF: CodeProofLook = { box: '', text: 'tj-line', label: 'tj-label', input: 'tj-f', main: 'tj-go', resend: 'tj-quiet', bad: 'tj-err' };

/** Every refusal we have words for. Anything else is a dead link. */
const ended = (status: RedeemStatus | null) => (status === 'taken' ? <AlreadyClaimed />
  : status === 'rate_limited' ? <TooManyTries />
    : status === 'already_linked' ? <HasProfile />
      : <LinkDead line="Ask the person who sent it for a new one." />);
const ROLE_LABEL: Record<ClaimRole, string> = { teaching: 'Teacher', djing: 'DJ', dancing: 'Dancer' };

/** Card lines: big name (DJ name if set), display name under it, then roles and city. */
export function claimCardLines(p: Pick<ClaimPeek, 'displayName' | 'djName' | 'roles' | 'city'>): { name: string; sub: string | null; meta: string } {
  const name = p.djName ?? p.displayName ?? 'This person';
  const sub = p.djName && p.displayName && p.displayName.toLowerCase() !== p.djName.toLowerCase() ? p.displayName : null;
  const meta = [...p.roles.map((r) => ROLE_LABEL[r]), ...(p.city ? [p.city] : [])].join(' · ');
  return { name, sub, meta };
}

type Claim = {
  token: string;
  /** The two database calls of this link. */
  peekLink: (token: string) => Promise<ClaimPeek>;
  redeemLink: (token: string) => Promise<{ status: RedeemStatus; ok: boolean; roles: ClaimRole[] }>;
  surface: 'claim_anyone' | 'teacher_link_claim';
};
// claim-unproven: the same "Check your email" screen for a new claim and for the owner's own used link.
export function CheckEmail({ returnTo, email, onProven }: { returnTo: string; email: string | undefined; onProven: () => void }) {
  // First code send failed: the "sign in with the email code first" line stays hidden until a send works.
  const [sendFailed, setSendFailed] = useState(false);
  return (
    <TeachJoinShell bar="Check your email">
      {!sendFailed && <p className="tj-line" data-testid="claim-unproven">Please sign in with the email code first, so we know it is you.</p>}
      <EmailCodeProof look={PROOF} onSendFailed={setSendFailed} email={email ?? ''} returnTo={returnTo} onProven={onProven} />
    </TeachJoinShell>
  );
}

export function ClaimScreen({ token, peekLink, redeemLink, surface }: Claim) {
  // Sign-in doors (flag): the email box signed out, kept up while its own code signs in (it leaves through /auth/callback).
  const [signingIn, setSigningIn] = useState(false);
  const { user, authStatus } = useAuth();
  const signedOut = !user || signingIn;
  const resolving = authStatus === 'resolving' && !signingIn;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  // After a claim: clear cached reads (the claim can merge profiles), and replace so Back does not redeem again.
  const uid = user?.id;
  const alive = useRef(true);
  const goArea = useCallback(async (roles: ClaimRole[]) => {
    void queryClient.invalidateQueries();
    const area = areaForRoles(roles);
    // A teacher with a compulsory blank: the questions first, then the teacher area.
    const href = roles.includes('teaching') && journeyOn() ? await openJourney({ uid, way: 'link', back: area, next: area }) : null;
    if (alive.current) navigate(href ?? area, { replace: true });
  }, [queryClient, navigate, uid]);
  const [peek, setPeek] = useState<ClaimPeek | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  // Two taps can land before the button greys out.
  const redeeming = useRef(false);
  const [outcome, setOutcome] = useState<RedeemStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Used link, signed in: 'refused' = not theirs, so it has an owner; 'error' a thrown call (retryable, never "Link not working"),
  // 'unproven' a session without an email code (Google or password): prove the email, then redeem again.
  const [mine, setMine] = useState<'wait' | 'refused' | 'many' | 'error' | 'unproven'>('wait');
  const [mineTry, setMineTry] = useState(0);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  useEffect(() => {
    let live = true;
    setFailed(false);
    peekLink(token).then((p) => { if (live) setPeek(p); }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [token, attempt, peekLink]);

  // Own used link: the database answers already_linked + ok for the owner, so send them to their area.
  const link = peek && linkState(peek.status, !signedOut);
  const usedByMe = link === 'check_owner';
  useEffect(() => {
    if (!usedByMe) return;
    redeemLink(token)
      .then((r) => {
        if (!alive.current) return;
        if (r.status === 'already_linked' && r.ok) void goArea(r.roles);
        else setMine(r.status === 'email_unproven' ? 'unproven' : r.status === 'rate_limited' ? 'many' : 'refused');
      })
      .catch(() => { if (alive.current) setMine('error'); });
  }, [usedByMe, token, goArea, mineTry, redeemLink]);

  const redeem = useCallback(async () => {
    if (redeeming.current) return;
    redeeming.current = true;
    setBusy(true); setError(null);
    try {
      const r = await redeemLink(token);
      if (!alive.current) return;
      if (r.status === 'redeemed' || (r.status === 'already_linked' && r.ok)) await goArea(r.roles);
      else setOutcome(r.status);
    } catch {
      if (alive.current) setError('Something went wrong. Try again.');
    } finally {
      redeeming.current = false;
      if (alive.current) setBusy(false);
    }
  }, [token, goArea, redeemLink]);

  // Setup states: "Is this you?" and the email-code proof (new claim, or the owner's own used link). Not loading, failed or dead-link states.
  useSetupScreen(
    !failed && !!peek && !resolving
      && (usedByMe ? mine === 'unproven' : peek.status === 'open' && (!outcome || outcome === 'email_unproven')),
  );

  const open = !failed && !resolving && peek?.status === 'open' && !outcome;
  const door = useInviteTap({ link: teacherLinkReturnTo(token), signedIn: !signedOut, open, run: () => void redeem() });
  const authHref = (mode: 'signup' | 'signin') => `/auth?mode=${mode}&returnTo=${encodeURIComponent(teacherLinkReturnTo(token))}`;

  const mineAgain = () => { setMine('wait'); setMineTry((n) => n + 1); };

  if (failed) return <InviteBroke onAgain={() => setAttempt((n) => n + 1)} />;
  if (!peek || resolving) return <InviteWait />;
  if (usedByMe) return mine === 'error' ? <InviteBroke onAgain={mineAgain} /> : mine === 'unproven' ? <CheckEmail returnTo={teacherLinkReturnTo(token)} email={user?.email} onProven={mineAgain} /> : mine === 'refused' ? <AlreadyClaimed /> : mine === 'many' ? <TooManyTries /> : <InviteWait />;
  if (link === 'sign_in') return <LinkUsed signIn={authHref('signin')} />;
  if (peek.status !== 'open') return ended(null);
  if (outcome === 'email_unproven') return <CheckEmail returnTo={teacherLinkReturnTo(token)} email={user?.email} onProven={() => { setOutcome(null); void redeem(); }} />;
  if (outcome) return ended(outcome);
  if (door.asking) return (
    // The roles /auth?mode=signup stores for a new account from this link: Dancer plus the profile's own.
    <InviteEmail
      returnTo={teacherLinkReturnTo(token)} surface={surface} onChecking={setSigningIn} signUpRole={{ role: 'dancer', roles: withClaimRoles(DEFAULT_SIGNUP_ROLES, peek.roles) }}
      authHref={authHref} busy={signingIn} onBack={door.forget}
    />
  );

  const { name, sub, meta } = claimCardLines(peek);
  return (
    <TeachJoinShell
      bar="Your page" face={{ name, photo: peek.photoUrl }} big="Is this you?"
      line={<>
        <b data-testid="claim-name">{name}</b><br />
        {sub && <><span data-testid="claim-sub">{sub}</span><br /></>}
        {meta && <><span data-testid="claim-role">{meta}</span><br /></>}
        <br />{signedOut ? 'Add your email. We send you a code. This link works once.' : 'This link works once.'}
      </>}
      foot={<><JoinErr>{error}</JoinErr><JoinGo onClick={door.tap} disabled={busy}>This is me</JoinGo></>}
    />
  );
}

/** /claim/teacher-link/:token with CLAIM_ANYONE_ENABLED on: dancer, DJ or teacher. */
export default function ClaimAnyonePage() {
  useNoindexMeta(true);
  useSeo({ title: 'Claim your profile', description: 'Claim your profile on Bachata Calendar.' });
  const { token = '' } = useParams<{ token: string }>();
  return (
    <InvitePage testId="claim-anyone">
      {/* key: a new token starts clean, so a late answer for the old one never shows. */}
      <ClaimScreen key={token} token={token} peekLink={peekClaimLink} redeemLink={redeemClaimLink} surface="claim_anyone" />
    </InvitePage>
  );
}
