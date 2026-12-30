// /raffle/gift/:token : a friend opens the link a winner sent. Opening it only reads; the one write is accepting.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { buildSignInHref } from '@/lib/authRouting';
import { acceptGift, readOffer } from '@/modules/raffle-win/give/giveApi';
import { FriendNumber, FriendOffer, GiveDead, type DeadKind } from '@/modules/raffle-win/screens/GiveScreens';
import StatusScreen from '@/modules/raffle-win/screens/StatusScreen';

type View = { kind: 'loading' | 'error' | 'offer' | 'number' } | { kind: 'dead'; why: DeadKind };

// "Get my free night" was tapped while signed out: finish it once, on the way back from sign-in. Holds the link's token.
const TAPPED_KEY = 'raffle_gift_tapped';
// Counts for 30 minutes and is forgotten on "No thanks": an old tap must never accept for someone who only came to look.
const TAPPED_FOR = 30 * 60_000;
const markTapped = (token: string) => { try { sessionStorage.setItem(TAPPED_KEY, `${Date.now()} ${token}`); } catch { /* the button is still there */ } };
const forgetTapped = () => { try { sessionStorage.removeItem(TAPPED_KEY); } catch { /* storage blocked */ } };
const takeTapped = (token: string): boolean => {
  try {
    const [at, of] = (sessionStorage.getItem(TAPPED_KEY) ?? '').split(' ');
    if (of !== token) return false;
    forgetTapped();
    return Date.now() - Number(at) < TAPPED_FOR;
  } catch { return false; }
};

export default function RaffleGift() {
  const { token = '' } = useParams();
  const navigate = useNavigate();
  const { user, isLoading, authStatus, retryAuth } = useAuth();
  const signedIn = !!user && !user.is_anonymous;
  const userId = signedIn ? user.id : null;
  const [view, setView] = useState<View>({ kind: 'loading' });
  const [from, setFrom] = useState('A friend');
  const [phone, setPhone] = useState('');
  const [problem, setProblem] = useState<'failed' | 'bad_phone' | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  /** Goes up on Retry: the offer is read again. */
  const [attempt, setAttempt] = useState(0);

  const accept = useCallback(async (typed: string | null) => {
    if (inFlight.current) return;
    inFlight.current = true; setBusy(true); setProblem(null);
    const r = await acceptGift(token, typed);
    inFlight.current = false; setBusy(false);
    if (r.kind === 'ok') navigate(r.winToken ? `/raffle/win/${encodeURIComponent(r.winToken)}` : '/app/home', { replace: true });
    else if (r.kind === 'phone') { setView({ kind: 'number' }); setProblem(r.bad ? 'bad_phone' : null); }
    else if (r.kind === 'dead') setView({ kind: 'dead', why: r.why });
    else setProblem('failed');
  }, [token, navigate]);

  useEffect(() => {
    if (isLoading) return;
    let live = true;
    void (async () => {
      const offer = await readOffer(token);
      if (!live) return;
      if (!offer) { setView({ kind: 'error' }); return; }
      if (offer.from) setFrom(offer.from);
      if (offer.dead === 'used' && userId) {
        // The friend who already accepted it opens the link again: on to their own free night.
        const mine = await acceptGift(token, null);
        if (!live) return;
        if (mine.kind === 'ok') { navigate(mine.winToken ? `/raffle/win/${encodeURIComponent(mine.winToken)}` : '/app/home', { replace: true }); return; }
        if (mine.kind === 'failed') { setView({ kind: 'error' }); return; } // not known: never "someone else got it"
      }
      if (offer.dead) { setView({ kind: 'dead', why: offer.dead }); return; }
      setView({ kind: 'offer' });
      if (userId && takeTapped(token)) void accept(null);
    })();
    return () => { live = false; };
  }, [isLoading, attempt, token, userId, navigate, accept]);

  const get = () => {
    if (signedIn) { void accept(null); return; }
    markTapped(token);
    navigate(buildSignInHref(`/raffle/gift/${encodeURIComponent(token)}`));
  };
  const home = () => navigate('/');

  let body;
  if (authStatus === 'unavailable') body = <StatusScreen kind="error" onAction={retryAuth} />;
  else if (view.kind === 'offer') body = <FriendOffer from={from} signedOut={!signedIn} failed={problem !== null} busy={busy} onAccept={get} onNo={() => { forgetTapped(); home(); }} />;
  else if (view.kind === 'number') body = <FriendNumber phone={phone} onPhone={setPhone} problem={problem} busy={busy} onContinue={() => void accept(phone.trim())} onBack={() => { setProblem(null); setView({ kind: 'offer' }); }} />;
  else if (view.kind === 'dead') body = <GiveDead kind={view.why} onHome={home} />;
  else if (view.kind === 'error') body = <StatusScreen kind="error" onAction={() => { setView({ kind: 'loading' }); setAttempt((n) => n + 1); }} />;
  else body = <main className="rtl-d rtl-cc" aria-busy="true"><div className="in"><p className="lead">Loading&hellip;</p></div></main>;

  return (<><meta name="robots" content="noindex,nofollow" />{body}</>);
}
