import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import GlobalLayout from '@/components/layout/GlobalLayout';
import { CardSignInDoor } from '@/components/auth/CardSignInDoor';
import { useAuth } from '@/hooks/useAuth';
import { flags } from '@/lib/featureFlags';
import { useSetupScreen } from '@/lib/focusMode';
import { useSeo } from '@/lib/seo/useSeo';
import { useNoindexMeta } from '@/hooks/useNoindexMeta';
import { buildBreadcrumbs } from '@/lib/breadcrumbs';
import { DEFAULT_SIGNUP_ROLES, withClaimRoles } from '@/lib/auth-otp-routing';
import { EmailCodeProof, codeProofPlain } from '@/modules/organiser/shared/components/EmailCodeProof';
import { USED_SIGNED_OUT, linkState } from '@/modules/organiser/shared/singleUseLink';
import { journeyOn, openJourney } from '@/modules/teacher-way-in/journeyDoor';
import { teacherLinkReturnTo, type RedeemStatus } from './teacherAdminClaimApi';
import { areaForRoles, peekClaimLink, redeemClaimLink, type ClaimPeek, type ClaimRole } from './claimAnyoneApi';

// Claim link for anyone (switch VITE_ENABLE_CLAIM_ANYONE). Screens: plans/spec-claim/*.md, sizes in px.
const H1 = 'mb-[6px] text-[22px] font-bold leading-[30.8px] text-white';
const MUT = 'my-[14px] text-[14px] leading-[19.6px] text-[#ababab]';
const BAD = 'my-[14px] text-[14px] leading-[19.6px] text-[#f87171]';
const BTN = 'mt-[10px] flex h-[48px] w-full items-center justify-center rounded-[12px] bg-[#ffa600] px-[12px] text-[15px] font-semibold text-black disabled:opacity-50';
const GHOST = 'mt-[10px] flex h-[48px] w-full items-center justify-center rounded-[12px] border border-[#333] px-[12px] text-[15px] font-semibold text-white';
const CARD_LINE = 'my-[2px] text-[14px] leading-[19.6px] text-[#ababab]';
const DEAD = 'This link doesn’t work any more. Ask the person who sent it for a new one.';

type Dead = { title: string; text: string };
const DEAD_LINK: Dead = { title: 'Link not working', text: DEAD };
const OUTCOME: Partial<Record<RedeemStatus, Dead>> = {
  used: DEAD_LINK, revoked: DEAD_LINK, expired: DEAD_LINK, invalid: DEAD_LINK,
  taken: { title: 'Already claimed', text: 'This profile already has an owner.' },
  rate_limited: { title: 'Link not working', text: 'Too many tries. Try again in an hour.' },
  already_linked: { title: 'Profile already linked', text: 'Your account already has a profile. Ask the person who sent the link.' },
};
const ROLE_LABEL: Record<ClaimRole, string> = { teaching: 'Teacher', djing: 'DJ', dancing: 'Dancer' };

/** Card lines: big name (DJ name if set), display name under it, then roles and city. */
export function claimCardLines(p: Pick<ClaimPeek, 'displayName' | 'djName' | 'roles' | 'city'>): { name: string; sub: string | null; meta: string } {
  const name = p.djName ?? p.displayName ?? 'This person';
  const sub = p.djName && p.displayName && p.displayName.toLowerCase() !== p.djName.toLowerCase() ? p.displayName : null;
  const meta = [...p.roles.map((r) => ROLE_LABEL[r]), ...(p.city ? [p.city] : [])].join(' · ');
  return { name, sub, meta };
}

function ClaimScreen({ token }: { token: string }) {
  // Sign-in doors (flag): the email box signed out, kept up while its own code signs in (it leaves through /auth/callback).
  const [signingIn, setSigningIn] = useState(false);
  const { user, authStatus } = useAuth();
  const signedOut = !user || signingIn;
  const resolving = authStatus === 'resolving' && !signingIn;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  // After a claim: clear cached reads (the claim can merge profiles), and replace so Back does not redeem again.
  const uid = user?.id;
  const goArea = useCallback(async (roles: ClaimRole[]) => {
    void queryClient.invalidateQueries();
    const area = areaForRoles(roles);
    // A teacher with a compulsory blank: the questions first, then the teacher area.
    const href = roles.includes('teaching') && journeyOn() ? await openJourney({ uid, way: 'link', back: area, next: area }) : null;
    if (alive.current) navigate(href ?? area, { replace: true });
  }, [queryClient, navigate, uid]);
  const [peek, setPeek] = useState<ClaimPeek | null>(null);
  const alive = useRef(true);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<RedeemStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Own used link: 'refused' is a real refusal answer, 'error' a thrown call (retryable, never "Link not working"),
  // 'unproven' a session without an email code (Google or password): prove the email, then redeem again.
  const [mine, setMine] = useState<'wait' | 'refused' | 'error' | 'unproven'>('wait');
  const [mineTry, setMineTry] = useState(0);
  // First code send failed: the "sign in with the email code first" line stays hidden until a send works.
  const [sendFailed, setSendFailed] = useState(false);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  useEffect(() => {
    peekClaimLink(token).then((p) => { if (alive.current) setPeek(p); }).catch(() => { if (alive.current) setFailed(true); });
  }, [token]);

  // Own used link: the database answers already_linked + ok for the owner, so send them to their area.
  const link = peek && linkState(peek.status, !signedOut);
  const usedByMe = link === 'check_owner';
  useEffect(() => {
    if (!usedByMe) return;
    redeemClaimLink(token)
      .then((r) => {
        if (!alive.current) return;
        if (r.status === 'already_linked' && r.ok) void goArea(r.roles);
        else setMine(r.status === 'email_unproven' ? 'unproven' : 'refused');
      })
      .catch(() => { if (alive.current) setMine('error'); });
  }, [usedByMe, token, goArea, mineTry]);

  const redeem = useCallback(async () => {
    setBusy(true); setError(null);
    try {
      const r = await redeemClaimLink(token);
      if (!alive.current) return;
      if (r.status === 'redeemed' || (r.status === 'already_linked' && r.ok)) await goArea(r.roles);
      else setOutcome(r.status);
    } catch {
      if (alive.current) setError('Something went wrong. Try again.');
    } finally {
      if (alive.current) setBusy(false);
    }
  }, [token, goArea]);

  // Setup states: "Is this you?" and the email-code proof (new claim, or the owner's own used link). Not loading, failed or dead-link states.
  useSetupScreen(
    !failed && !!peek && !resolving
      && (usedByMe ? mine === 'unproven' : peek.status === 'open' && (!outcome || outcome === 'email_unproven')),
  );

  const authHref = (mode: 'signup' | 'signin') => `/auth?mode=${mode}&returnTo=${encodeURIComponent(teacherLinkReturnTo(token))}`;
  const wait = <p className={MUT} role="status">One moment&hellip;</p>;
  const dead = (d: Dead) => (
    <>
      <h1 className={H1}>{d.title}</h1>
      <p className={MUT} data-testid="claim-dead">{d.text}</p>
      <Link to="/" className={BTN}>Go to Bachata Calendar</Link>
    </>
  );

  // claim-unproven: the same "Check your email" screen for a new claim and for the owner's own used link.
  const checkEmail = (onProven: () => void) => (
    <>
      <h1 className={H1}>Check your email</h1>
      {!sendFailed && <p className={MUT} data-testid="claim-unproven">Please sign in with the email code first, so we know it is you.</p>}
      <EmailCodeProof look={codeProofPlain} onSendFailed={setSendFailed} email={user?.email ?? ''} returnTo={teacherLinkReturnTo(token)} onProven={onProven} />
    </>
  );

  if (failed) {
    return <><h1 className={H1}>Something went wrong</h1><p className={MUT}>Check your connection and open the link again.</p></>;
  }
  if (!peek || resolving) return wait;
  if (usedByMe && mine === 'error') {
    return (
      <>
        <h1 className={H1}>Something went wrong</h1>
        <p className={MUT} data-testid="claim-mine-error">Check your connection and try again.</p>
        <button type="button" className={BTN} onClick={() => { setMine('wait'); setMineTry((n) => n + 1); }}>Try again</button>
      </>
    );
  }
  if (usedByMe && mine === 'unproven') return checkEmail(() => { setMine('wait'); setMineTry((n) => n + 1); });
  if (usedByMe) return mine === 'refused' ? dead(DEAD_LINK) : wait;
  if (link === 'sign_in') {
    return (
      <>
        <h1 className={H1}>{USED_SIGNED_OUT.title}</h1>
        <p className={MUT} data-testid="claim-used">{USED_SIGNED_OUT.body}</p>
        <Link to={authHref('signin')} className={BTN}>{USED_SIGNED_OUT.button}</Link>
      </>
    );
  }
  if (peek.status !== 'open') return dead(DEAD_LINK);
  if (outcome === 'email_unproven') return checkEmail(() => { setOutcome(null); void redeem(); });
  if (outcome) return dead(OUTCOME[outcome] ?? DEAD_LINK);

  const { name, sub, meta } = claimCardLines(peek);
  const line = !signedOut ? 'This link works once.'
    : flags.signinDoors ? 'Add your email. We send you a code. This link works once.'
    : peek.photoUrl ? 'Create an account to take over this page. This link works once.'
    : 'Create an account to take over this page. You can add your photo next. This link works once.';
  return (
    <>
      <h1 className={H1}>Is this you?</h1>
      <div className="mb-[12px] mt-[10px] rounded-[16px] border border-[#333] bg-[#121212] px-[12px] py-[20px] text-center" data-testid="claim-card">
        {peek.photoUrl
          ? <img src={peek.photoUrl} alt="" className="mx-auto mb-[10px] block h-[112px] w-[112px] rounded-full object-cover" data-testid="claim-photo" />
          : <span aria-hidden="true" className="mx-auto mb-[10px] block h-[112px] w-[112px] rounded-full border-2 border-dashed border-[#777]" data-testid="claim-nophoto" />}
        <p className="break-words text-[22px] font-bold leading-[30.8px] text-white" data-testid="claim-name">{name}</p>
        {sub && <p className={CARD_LINE} data-testid="claim-sub">{sub}</p>}
        {meta && <p className={CARD_LINE} data-testid="claim-role">{meta}</p>}
      </div>
      <p className={MUT}>{line}</p>
      {error && <p role="alert" className={BAD}>{error}</p>}
      {!signedOut ? (
        <button type="button" className={BTN} disabled={busy} onClick={() => void redeem()}>This is me</button>
      ) : flags.signinDoors ? (
        // The roles /auth?mode=signup stores for a new account from this link: Dancer plus the profile's own.
        <CardSignInDoor returnTo={teacherLinkReturnTo(token)} surface="claim_anyone" mode="signup" onChecking={setSigningIn}
          signUpRole={{ role: 'dancer', roles: withClaimRoles(DEFAULT_SIGNUP_ROLES, peek.roles) }} />
      ) : (
        <>
          <Link to={authHref('signup')} className={BTN}>Create account</Link>
          <Link to={authHref('signin')} className={GHOST}>I already have an account &middot; Sign in</Link>
        </>
      )}
    </>
  );
}

/** /claim/teacher-link/:token with CLAIM_ANYONE_ENABLED on: dancer, DJ or teacher. */
export default function ClaimAnyonePage() {
  useNoindexMeta(true);
  useSeo({ title: 'Claim your profile', description: 'Claim your profile on Bachata Calendar.' });
  const { token = '' } = useParams<{ token: string }>();
  return (
    <GlobalLayout breadcrumbs={buildBreadcrumbs('claim.teacherLink')}>
      <main className="mx-auto w-full max-w-md px-[16px] pb-[80px] pt-[12px] text-[14px] leading-[19.6px] text-white" data-testid="claim-anyone">
        {/* key: a new token starts clean, so a late answer for the old one never shows. */}
        <ClaimScreen key={token} token={token} />
      </main>
    </GlobalLayout>
  );
}
