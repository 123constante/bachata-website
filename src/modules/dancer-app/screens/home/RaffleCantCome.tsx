// /dashboard/cant-come?win=&night= : "I can't come", from the email link or the dashboard card (raffle job 2).
// Opening it only reads (mail scanners open links). The one write is the red button.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { rpcLoose } from '@/integrations/supabase/rpcLoose';
import { buildSignInHref } from '@/lib/authRouting';
import StatusScreen from '@/modules/raffle-win/screens/StatusScreen';
import { CantCome, CantNotNow } from './raffleNightCards';
import { findWin, longDate } from './raffleWinModel';
import { fetchMyRaffleWins, myRaffleWinsKey } from './useMyRaffleWins';

const HOME = '/app/home';

type View =
  | { kind: 'loading' | 'error' | 'other' | 'home' | 'passed' | 'scanned' | 'used' }
  | { kind: 'ask'; night: string; title: string };

/** What this link shows now. The link is bound to its night: an old one never offers a newer night. */
function viewFor(data: unknown, winId: string, nightId: string): View {
  const w = findWin(data, winId);
  if (!w) return { kind: 'other' };
  // Already given back or cancelled: Home has the pick card.
  if (w.pickAgain) return { kind: 'home' };
  if (w.occurrenceId && w.occurrenceId !== nightId) return { kind: 'home' };
  if (w.attended) return { kind: 'scanned' };
  if (w.nightStarted) return { kind: 'passed' };
  if (w.state === 'contacted') return { kind: 'home' };
  if (w.state !== 'locked') return { kind: 'passed' };
  // The server does not send the field yet: leave today's screens.
  if (w.canGiveBack === undefined || !w.night || w.nightCancelled) return { kind: 'home' };
  if (!w.canGiveBack) return { kind: 'used' };
  return { kind: 'ask', night: longDate(w.night.dateKey), title: w.night.title };
}

export default function RaffleCantCome() {
  const { user, isLoading, authStatus, retryAuth } = useAuth();
  const signedIn = !!user && !user.is_anonymous;
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const winId = params.get('win') ?? '';
  const nightId = params.get('night') ?? '';
  const [view, setView] = useState<View>({ kind: 'loading' });
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<boolean | 'unsure'>(false);
  const inFlight = useRef(false);
  const userId = user?.id;

  // Always a new read, never Home's cached one: this page decides something that cannot be undone.
  const load = useCallback(() => fetchMyRaffleWins().then(
    (data) => setView(viewFor(data, winId, nightId)),
    () => setView({ kind: 'error' }),
  ), [winId, nightId]);

  useEffect(() => { if (signedIn) void load(); }, [signedIn, userId, load]);

  const giveBack = async () => {
    if (inFlight.current) return;
    inFlight.current = true; setBusy(true); setFailed(false);
    let status = '';
    let answered = false;
    try {
      const { data, error } = await rpcLoose('raffle_win_cant_come_v1', { p_win_id: winId, p_occurrence_id: nightId });
      answered = !error && !!data && typeof data === 'object';
      if (!error && data && typeof data === 'object') status = String((data as { status?: unknown }).status ?? '');
    } catch { status = ''; }
    // The ticket Home remembers has stopped working, or may have (no answer): Home must ask again, not keep it.
    if (!answered || status === 'reopened' || status === 'cancelled') queryClient.removeQueries({ queryKey: myRaffleWinsKey(userId) });
    if (status === 'reopened') {
      let path = HOME;
      try { path = findWin(await fetchMyRaffleWins(), winId)?.pickAgain?.pickPath ?? HOME; } catch { /* Home has the card */ }
      navigate(path, { replace: true });
      return;
    }
    inFlight.current = false; setBusy(false);
    if (status === 'passed') setView({ kind: 'passed' });
    else if (status === 'checked_in') setView({ kind: 'scanned' });
    else if (status === 'used') setView({ kind: 'used' });
    else if (status === 'not_yours') setView({ kind: 'other' });
    else if (status === 'cancelled') setView({ kind: 'home' });
    else setFailed(answered ? true : 'unsure'); // no answer: it may or may not have saved
  };

  const home = () => navigate(HOME);

  if (authStatus === 'unavailable') return <StatusScreen kind="error" onAction={retryAuth} />;
  if (!isLoading && !signedIn) return <Navigate to={buildSignInHref(`${location.pathname}${location.search}`)} replace />;

  let body;
  if (view.kind === 'ask') body = <CantCome night={view.night} title={view.title} failed={failed} busy={busy} onYes={() => void giveBack()} onKeep={home} />;
  else if (view.kind === 'passed' || view.kind === 'scanned' || view.kind === 'used') body = <CantNotNow why={view.kind} onBack={home} />;
  else if (view.kind === 'home') body = <Navigate to={HOME} replace />;
  else if (view.kind === 'other') body = <StatusScreen kind="other" />;
  else if (view.kind === 'error') body = <StatusScreen kind="error" onAction={() => { setView({ kind: 'loading' }); void load(); }} />;
  else body = <main className="rtl-d rtl-cc" aria-busy="true"><div className="in"><p className="lead">Loading&hellip;</p></div></main>;

  return (<><meta name="robots" content="noindex,nofollow" />{body}</>);
}
