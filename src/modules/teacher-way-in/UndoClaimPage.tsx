// /teacher-claim/undo/:id: opened from the owner's email about a claim, flag on or off. Nothing is undone before the tap.
import { useRef, useState } from 'react';
import { Navigate, useLocation, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { shouldRedirectToAuth } from '@/lib/authResolution';
import { buildSignInHref } from '@/lib/authRouting';
import { PosterFrame, PosterLoading } from '@/modules/dancer-app/screens/onboarding/PosterFrame';
import '@/modules/dancer-app/theme/dancer-color.css';
import '@/modules/dancer-app/theme/gigPoster.css';
import './teachWayIn.css';
import { adminUndoClaim, readAdminClaim } from './api';
import { UndoClaim } from './views/Journey';

const FAILED = 'That did not work. Check your connection and try again.';

export default function UndoClaimPage() {
  const { id = '' } = useParams();
  const { pathname } = useLocation();
  const queryClient = useQueryClient();
  const { user, authStatus, retryAuth } = useAuth();
  const uid = user && !user.is_anonymous ? user.id : null;
  const key = ['teacher-claim-undo', id, uid] as const;
  const claim = useQuery({ queryKey: key, queryFn: () => readAdminClaim(id), enabled: !!uid, retry: 1, networkMode: 'always', refetchOnWindowFocus: false });
  const [end, setEnd] = useState<'done' | 'already' | 'denied' | 'missing' | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const acting = useRef(false);

  const undo = async () => {
    if (acting.current) return;
    acting.current = true;
    setBusy(true);
    setFailed(false);
    try {
      setEnd(await adminUndoClaim(id));
      void queryClient.invalidateQueries({ queryKey: ['teacher-page-state'] });
    } catch {
      setFailed(true);
    } finally {
      acting.current = false;
      setBusy(false);
    }
  };

  if (shouldRedirectToAuth(authStatus, uid)) return <Navigate to={buildSignInHref(pathname)} replace />;
  const poster = (kids: React.ReactNode) => <div className="dancer-app" data-look="poster">{kids}</div>;
  const screen = () => {
    const noSession = !uid && authStatus === 'unavailable';
    if (!noSession && (!uid || claim.isPending)) return poster(<PosterLoading />);
    if (!claim.data) return poster(
      <PosterFrame>
        <h1>One moment</h1>
        <p className="poster-signup-err" role="alert">{FAILED}</p>
        <button type="button" className="poster-signup-go" disabled={claim.isFetching} onClick={() => (noSession ? retryAuth() : void claim.refetch())}>Try again</button>
      </PosterFrame>,
    );
    const at = end ?? claim.data.state;
    if (at === 'missing') return poster(<PosterFrame><h1>No claim here</h1><p>This link does not match a claim. Open the newest email again.</p></PosterFrame>);
    const { email, teacherName } = 'email' in claim.data ? claim.data : { email: '', teacherName: '' };
    return (
      <UndoClaim
        teacher={{ id, name: teacherName, city: '' }}
        email={email}
        state={at === 'claimed' ? 'ask' : at === 'undone' ? 'already' : at}
        busy={busy}
        extra={failed ? <p className="poster-signup-err" role="alert">{FAILED}</p> : null}
        onUndo={() => void undo()}
      />
    );
  };
  return <div className="teach-way">{screen()}</div>;
}
