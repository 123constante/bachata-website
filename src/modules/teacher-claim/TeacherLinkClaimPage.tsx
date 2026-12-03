import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import GlobalLayout from '@/components/layout/GlobalLayout';
import { useAuth } from '@/hooks/useAuth';
import { useNoindexMeta } from '@/hooks/useNoindexMeta';
import { buildBreadcrumbs } from '@/lib/breadcrumbs';
import { EmailCodeProof } from '@/modules/organiser/shared/components/EmailCodeProof';
import {
  peekTeacherAdminClaim, redeemTeacherAdminClaim, teacherLinkReturnTo, type PeekStatus, type RedeemStatus,
} from './teacherAdminClaimApi';

const BTN = 'inline-flex w-full min-h-[48px] items-center justify-center rounded-xl bg-primary px-4 text-[15px] font-semibold text-primary-foreground disabled:opacity-50';
const DEAD = 'This link doesn’t work any more. Ask the person who sent it for a new one.';
const OUTCOME_COPY: Partial<Record<RedeemStatus, string>> = {
  used: DEAD, revoked: DEAD, expired: DEAD, invalid: DEAD,
  taken: 'This profile already has an owner.',
  rate_limited: 'Too many tries. Wait a minute, then try again.',
};

/** /claim/teacher-link/:token (flag teacherAdminClaim). */
export default function TeacherLinkClaimPage() {
  useNoindexMeta(true);
  const { token = '' } = useParams<{ token: string }>();
  const { user, authStatus } = useAuth();
  const navigate = useNavigate();
  const [peek, setPeek] = useState<{ status: PeekStatus; displayName: string | null } | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<RedeemStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [proving, setProving] = useState(false);

  useEffect(() => {
    let live = true;
    peekTeacherAdminClaim(token).then((p) => { if (live) setPeek(p); }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [token]);

  const redeem = async () => {
    setBusy(true); setError(null);
    try {
      const s = await redeemTeacherAdminClaim(token);
      if (s === 'redeemed' || s === 'already_linked') navigate('/account/t');
      else { setOutcome(s); setProving(false); }
    } catch { setError('Something went wrong. Try again.'); } finally { setBusy(false); }
  };

  let body: JSX.Element;
  if (failed) {
    body = <><h1 className="text-[22px] font-bold">Something went wrong</h1><p className="text-[14px] text-muted-foreground">Check your connection and open the link again.</p></>;
  } else if (!peek || authStatus === 'resolving') {
    body = <p className="text-[14px] text-muted-foreground" role="status">One moment&hellip;</p>;
  } else if (peek.status !== 'open' || (outcome && outcome !== 'email_unproven')) {
    const msg = (outcome && OUTCOME_COPY[outcome]) || DEAD;
    body = <><h1 className="text-[22px] font-bold">{outcome === 'taken' ? 'Already claimed' : 'Link not working'}</h1><p className="text-[14px] text-muted-foreground" data-testid="claim-dead">{msg}</p><Link to="/" className={BTN}>Go to Bachata Calendar</Link></>;
  } else if (proving || outcome === 'email_unproven') {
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
        <h1 className="text-[22px] font-bold">Is this you?</h1>
        <p className="text-[18px] font-semibold" data-testid="claim-name">{peek.displayName ?? 'This teacher'}</p>
        <p className="text-[14px] text-muted-foreground">Sign in with your email. We send a 6-digit code. This link works once.</p>
        {error && <p role="alert" className="text-[14px] text-destructive">{error}</p>}
        {user ? (
          <button type="button" className={BTN} disabled={busy} onClick={() => void redeem()}>This is me</button>
        ) : (
          <Link to={`/auth?mode=signin&returnTo=${encodeURIComponent(teacherLinkReturnTo(token))}`} className={BTN}>Sign in with email code</Link>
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
