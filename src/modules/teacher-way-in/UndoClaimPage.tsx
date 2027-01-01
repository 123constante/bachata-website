// /teacher-claim/undo/:id: opened from the owner's email about a claim, flag on or off. Nothing is undone before the tap.
import { useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { shouldRedirectToAuth } from '@/lib/authResolution';
import { buildSignInHref } from '@/lib/authRouting';
import { TEACHER_LISTING_MESSAGE, dancerMessageUsUrl } from '@/lib/contactLinks';
import { PosterLoading } from '@/modules/dancer-app/screens/onboarding/PosterFrame';
import '@/modules/dancer-app/theme/dancer-color.css';
import '@/modules/dancer-app/theme/gigPoster.css';
import './teachWayIn.css';
import { adminUndoClaim, readAdminClaim } from './api';
import { MessageUs, UndoClaim } from './views/JoinScreens';
import { JoinGo, TeachJoinShell } from './views/TeachJoinShell';

const FAILED = 'That did not work. Check your connection and try again.';

export default function UndoClaimPage() {
  const { id = '' } = useParams();
  const { pathname } = useLocation();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { user, authStatus, retryAuth, signOut } = useAuth();
  const uid = user && !user.is_anonymous ? user.id : null;
  const key = ['teacher-claim-undo', id, uid] as const;
  const claim = useQuery({ queryKey: key, queryFn: () => readAdminClaim(id), enabled: !!uid, retry: 1, networkMode: 'always', refetchOnWindowFocus: false });
  const [end, setEnd] = useState<'done' | 'already' | 'denied' | 'missing' | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const acting = useRef(false);

  const run = async (work: () => Promise<void>) => {
    if (acting.current) return;
    acting.current = true;
    setBusy(true);
    setFailed(false);
    try {
      await work();
    } catch {
      setFailed(true);
    } finally {
      acting.current = false;
      setBusy(false);
    }
  };

  const undo = () => run(async () => {
    setEnd(await adminUndoClaim(id));
    void queryClient.invalidateQueries({ queryKey: ['teacher-page-state'] });
  });
  /** Out first: while this browser still holds the other account, /auth sends the person straight back. */
  const signInAgain = () => run(async () => {
    if ((await signOut()) === 'failed') throw new Error('sign_out_failed');
    navigate(buildSignInHref(pathname), { replace: true });
  });

  if (shouldRedirectToAuth(authStatus, uid)) return <Navigate to={buildSignInHref(pathname)} replace />;
  const screen = () => {
    const noSession = !uid && authStatus === 'unavailable';
    if (!noSession && (!uid || claim.isPending)) return <div className="dancer-app" data-look="poster"><PosterLoading /></div>;
    if (!claim.data) return (
      <TeachJoinShell
        big="One moment" line={<span role="alert">{FAILED}</span>}
        foot={<JoinGo disabled={claim.isFetching} onClick={() => (noSession ? retryAuth() : void claim.refetch())}>Try again</JoinGo>}
      />
    );
    const at = end ?? claim.data.state;
    const { email, teacherName } = 'email' in claim.data ? claim.data : { email: '', teacherName: '' };
    return (
      <UndoClaim
        state={at === 'claimed' ? 'ask' : at === 'undone' ? 'already' : at}
        email={email} teacher={teacherName} busy={busy} error={failed ? FAILED : null}
        help={<MessageUs href={dancerMessageUsUrl(TEACHER_LISTING_MESSAGE)} />}
        onUndo={() => void undo()} onSignIn={() => void signInAgain()}
      />
    );
  };
  return <div className="teach-way">{screen()}</div>;
}
