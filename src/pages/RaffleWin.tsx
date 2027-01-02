// Raffle winner page /raffle/win/:token: a small orchestrator over src/modules/raffle-win/**.
// ISOLATION: no import from @/modules/dancer-app (see scripts/dancer-area-isolation-allowlist.json).
import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { QueryClientContext } from '@tanstack/react-query';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { fetchRaffleBoard } from '@/hooks/useRaffleBoard';
import { getSupabase } from '@/integrations/supabase/getSupabase';
import { rpcLoose } from '@/integrations/supabase/rpcLoose';
import { flags } from '@/lib/featureFlags';
import {
  BEEN_THANKS, LOCK_LINES, parseBeenBefore, parseClaim, parseLock, screenForClaim, winAuthHref, winReturnTo, type BeenOrganiser, type OpenNight, type WinScreen,
} from '@/modules/raffle-win/model';
import { missingProfileFields, type ProfileField } from '@/modules/raffle-win/profileFields';
import { applyRefusal, type PickSelection } from '@/modules/raffle-win/pick/pickModel';
import { FALLBACK_TITLE, type PickRefusal, type ShownRefusal } from '@/modules/raffle-win/pick/pickCopy';
import { PickScreen } from '@/modules/raffle-win/pick/PickScreen';
import SetupPromptCard from '@/modules/setup-profile/SetupPromptCard';
import type { ProfileValues } from '@/modules/raffle-win/profile/ProfileSteps';
import { WinnerFlow } from '@/modules/raffle-win/profile/WinnerFlow';
import { readProfileFinish, type WinnerKey } from '@/modules/setup-profile/profileFinishApi';
import { ExtraSteps } from '@/modules/raffle-win/profile/ExtraSteps';
import { extrasFrom, type ExtraField } from '@/modules/raffle-win/profile/extraFields';
import BeenBeforeTickList from '@/modules/raffle-win/screens/BeenBeforeTickList';
import GateScreen from '@/modules/raffle-win/screens/GateScreen';
import { GateWithFriend, GiveGone, KeepMeIn, PickGiveLink, WonWithFriend } from '@/modules/raffle-win/screens/GiveStates';
import { GiveFlow, GiveWaitingBox } from '@/modules/raffle-win/give/GiveFlow';
import { markGoneSeen, NO_GIFT_TOKEN, readClaimGive, readOffer, type Give } from '@/modules/raffle-win/give/giveApi';
import HonestySheet, { nightParts } from '@/modules/raffle-win/screens/HonestySheet';
import NewerWinScreen from '@/modules/raffle-win/screens/NewerWinScreen';
import StatusScreen from '@/modules/raffle-win/screens/StatusScreen';
import WonScreen from '@/modules/raffle-win/screens/WonScreen';
import { ShareStep } from '@/modules/raffle-win/share/ShareStep';
import { posterText } from '@/modules/raffle-win/sharePoster';

const FROM_AUTH_KEY = 'raffle_win_from_auth';
// Same value as RAFFLE_FRESH_KEY in dancer-app/screens/home/raffleWinModel.ts (not imported: isolation).
const FRESH_KEY = 'raffle_win_fresh';

type Step = WinScreen | 'profile' | 'setup' | 'extras' | 'gone';
const ALL_FIELDS: ProfileField[] = ['avatar_url', 'first_name', 'dance_role', 'based_city_id', 'nationality', 'languages'];

// Optional, after the lock. Everything else is required before it (WinnerFlow).
const AFTER_LOCK: readonly ExtraField[] = ['looking_for_partner'];

const readFromAuth = (): boolean => { try { return sessionStorage.getItem(FROM_AUTH_KEY) === '1'; } catch { return false; } };
const markFromAuth = () => { try { sessionStorage.setItem(FROM_AUTH_KEY, '1'); } catch { /* storage blocked */ } };
const clearFromAuth = () => { try { sessionStorage.removeItem(FROM_AUTH_KEY); } catch { /* storage blocked */ } };
const setFresh = () => { try { sessionStorage.setItem(FRESH_KEY, '1'); } catch { /* storage blocked */ } };

const asRow = (d: unknown): Record<string, unknown> | null =>
  typeof d === 'object' && d !== null && !Array.isArray(d) && typeof (d as Record<string, unknown>).profile_id === 'string'
    ? (d as Record<string, unknown>) : null;

/** Read the signed-in person's profile row; on failure ensure it exists and retry once. `hidden`: still no_profile after ensure. */
async function readProfileState(): Promise<{ row: Record<string, unknown> | null; hidden: boolean }> {
  const attempt = async () => {
    try {
      const r = await rpcLoose('my_dancer_edit_v1');
      return { row: r.error ? null : asRow(r.data), hidden: /(^|[^a-z_])no_profile([^a-z_]|$)/.test(String(r.error?.message ?? '')) };
    } catch { return { row: null, hidden: false }; }
  };
  const first = await attempt();
  if (first.row) return first;
  try { await rpcLoose('ensure_my_dancer_profile_v1'); } catch { /* fall through */ }
  return attempt();
}
const readProfile = async () => (await readProfileState()).row;

const initialFrom = (row: Record<string, unknown> | null): Partial<ProfileValues> => {
  const s = (v: unknown) => (typeof v === 'string' ? v : '');
  return {
    avatar_url: s(row?.avatar_url), first_name: s(row?.first_name), dance_role: s(row?.dance_role),
    based_city_id: s(row?.based_city_id), nationality: s(row?.nationality),
    languages: Array.isArray(row?.languages) ? (row.languages as unknown[]).filter((x): x is string => typeof x === 'string') : [],
  };
};

const REFUSALS: readonly string[] = ['spot_taken', 'already_been_to_event', 'night_not_open', 'role_not_fit', 'honesty_required'];
const refusalKey = (reason: string): PickRefusal | null => (REFUSALS.includes(reason) ? (reason as PickRefusal) : null);

/** The claim and keep-in-state replies for a link whose person has a newer win. `broken`: no token to go to. */
type Newer = { kind: 'new'; token: string } | { kind: 'kept' | 'broken' };
const parseNewer = (d: unknown): Newer | null => {
  const r = d as { ok?: unknown; reason?: unknown; newer_token?: unknown } | null;
  if (r?.ok !== false) return null;
  if (r.reason === 'newer_win_kept') return { kind: 'kept' };
  if (r.reason !== 'newer_win') return null;
  return typeof r.newer_token === 'string' && r.newer_token ? { kind: 'new', token: r.newer_token } : { kind: 'broken' };
};

// Keyed by token: nothing carries over between two links in one tab.
export default function RaffleWin() {
  const { token = '' } = useParams();
  return <RaffleWinLink key={token} token={token} />;
}

function RaffleWinLink({ token }: { token: string }) {
  const navigate = useNavigate();
  // ?again=1 = "Choose another night" for a signed-in winner: straight to the list, no "You won!" again.
  const [params, setParams] = useSearchParams();
  const again = params.get('again') === '1';
  // ?give=1 = "Give it to a friend" (also the way back from sign-in). Its own address, so phone Back works.
  const wantGive = params.get('give') === '1';
  const [give, setGive] = useState<Give | null>(null);
  const [giveNote, setGiveNote] = useState('');
  /** Signed out, the win cannot be read. The gate offers a friend only once the server answers for friend links at all. */
  const [friendGate, setFriendGate] = useState<boolean | null>(null);
  const { user, isLoading } = useAuth();
  const signedIn = !!user && !user.is_anonymous;
  const [step, setStep] = useState<Step>('loading');
  const [winId, setWinId] = useState('');
  const [nights, setNights] = useState<OpenNight[]>([]);
  const [selection, setSelection] = useState<PickSelection>(null);
  const [banner, setBanner] = useState<ShownRefusal | null>(null);
  const [bannerText, setBannerText] = useState<string | null>(null);
  const [photoNote, setPhotoNote] = useState(false);
  const photoChecked = useRef(false);
  const [night, setNight] = useState<OpenNight | null>(null);
  const [ticked, setTicked] = useState(false);
  const [nudge, setNudge] = useState(false);
  const [busy, setBusy] = useState(false);
  const [afterLock, setAfterLock] = useState(false);
  const [firstName, setFirstName] = useState<string | null>(null);
  const [daysLeft, setDaysLeft] = useState<number | null>(null);
  const [missing, setMissing] = useState<ProfileField[]>([]);
  /** The partner question has no answer yet, by the server's list (the profile row cannot tell a No from never asked). */
  const [partnerOpen, setPartnerOpen] = useState(true);
  const [winnerExtras, setWinnerExtras] = useState<WinnerKey[]>([]);
  const [isNew, setIsNew] = useState(false);
  const [initial, setInitial] = useState<Partial<ProfileValues>>({});
  const [dancers, setDancers] = useState<number | null>(null);
  const [extrasRow, setExtrasRow] = useState<Record<string, unknown> | null>(null);
  const profileDone = useRef(false);
  // Switch raffleBeenHereWinner: the two-button question and its "which organiser?" list.
  const [answering, setAnswering] = useState<'yes' | 'no' | null>(null);
  const inFlight = useRef(false);
  const [beenFailed, setBeenFailed] = useState(false);
  const [which, setWhich] = useState<BeenOrganiser[] | null>(null);
  const [whichTicked, setWhichTicked] = useState<string[]>([]);
  const resetBeen = () => { setBeenFailed(false); setWhich(null); setWhichTicked([]); };

  // Tell the board the winner opened the link: once per mount, fire and forget.
  // The RPC ships in admin PR #2427 (not in generated types yet), hence rpcLoose.
  const openedSent = useRef(false);
  useEffect(() => {
    if (!token || openedSent.current) return;
    openedSent.current = true;
    try { void rpcLoose('raffle_win_link_opened_v1', { p_link_token: token }).catch(() => {}); } catch { /* swallowed */ }
  }, [token]);

  // A link whose win ended with no night picked: one tap back into the draw, signed in or out.
  // Asked before anything else; any answer but "ended" leaves the page as it was.
  // Ended, not paused, and kept = the person came back after Keep me in (P861), on this device or another (P904):
  // the win is cancelled, so claiming it would only fail. Without kept an old ended link may be someone not in the draw.
  // Kept with its token: an answer for another link never counts for this one.
  const [keepFor, setKeepFor] = useState<{ token: string; is: 'off' | 'ask' | 'failed' | 'kept' } | null>(null);
  const keep = keepFor?.token === token ? keepFor.is : 'checking';
  const keeping = useRef(false);
  const [newer, setNewer] = useState<Newer | null>(null);
  const [asked, setAsked] = useState(0); // bumped by "Check again": ask both questions afresh
  useEffect(() => {
    let live = true;
    void (async () => {
      let is: 'off' | 'ask' | 'kept' = 'off';
      try {
        const res = await rpcLoose('raffle_win_keep_in_state_v1', { p_link_token: token });
        const d = res.data as { ok?: unknown; ended?: unknown; paused?: unknown; kept?: unknown } | null;
        const n = res.error ? null : parseNewer(d);
        if (live && n) setNewer(n);
        if (!res.error && d?.ok === true && d.ended === true) is = d.paused === true ? 'ask' : d.kept === true ? 'kept' : 'off';
      } catch { /* the page as it was */ }
      if (live) setKeepFor({ token, is });
    })();
    return () => { live = false; };
  }, [token, asked]);

  const checkAgain = () => { setNewer(null); setKeepFor(null); setStep('loading'); setAsked((a) => a + 1); };

  const keepMeIn = async () => {
    if (keeping.current) return;
    keeping.current = true; setKeepFor({ token, is: 'ask' });
    let ok = false;
    try {
      const res = await rpcLoose('raffle_win_keep_in_v1', { p_link_token: token });
      ok = !res.error && (res.data as { ok?: unknown } | null)?.ok === true;
    } catch { /* band below */ }
    keeping.current = false;
    setKeepFor({ token, is: ok ? 'kept' : 'failed' });
  };

  const claim = useCallback(async () => {
    setStep('loading');
    const fromAuth = readFromAuth();
    let r;
    let g: Give | null = null;
    try {
      const res = await rpcLoose('raffle_win_claim_link_v1', { p_link_token: token });
      const n = res.error ? null : parseNewer(res.data);
      if (n) { setNewer(n); return; }
      if (!res.error) g = readClaimGive(res.data);
      r = res.error ? ({ kind: 'error' } as const) : parseClaim(res.data);
    } catch { r = { kind: 'error' } as const; }
    clearFromAuth();
    if (r.kind === 'ok') { setWinId(r.winId); setNights(r.nights); setFirstName(r.firstName); setDaysLeft(r.daysLeft); setSelection(null); setBanner(null); setTicked(false); }
    setGive(g);
    if (g?.givenTo) { setStep('gone'); return; }
    setAfterLock(false);
    setStep(screenForClaim(r, { fromAuth: fromAuth || again }));
  }, [token, again]);

  /** Has a friend taken it? Asked without the loading screen; no answer changes nothing. */
  const rereadGive = async () => {
    try {
      const res = await rpcLoose('raffle_win_claim_link_v1', { p_link_token: token });
      const n = res.error ? null : parseNewer(res.data);
      if (n) { setNewer(n); return; }
      const g = res.error ? null : readClaimGive(res.data);
      if (g) { setGive(g); if (g.givenTo) setStep('gone'); }
    } catch { /* the page as it was */ }
  };
  const queryClient = useContext(QueryClientContext);

  const canGive = !!give && (give.canGive || give.waiting);
  const giving = wantGive && canGive && signedIn && (step === 'won' || step === 'pick' || step === 'none' || step === 'qr');
  // A picked night lives on the dashboard, unless the winner came here to give it away.
  useEffect(() => { if (step === 'qr' && !giving) navigate('/app/home', { replace: true }); }, [step, giving, navigate]);

  useEffect(() => {
    if (isLoading || signedIn || !token) return;
    let live = true;
    // The win link's token is not a gift token, so ask about no gift at all.
    void readOffer(NO_GIFT_TOKEN).then((o) => { if (live) setFriendGate((was) => was ?? o !== null); });
    // Signing in never needs this answer: after 2.5 seconds, today's gate.
    const slow = window.setTimeout(() => { if (live) setFriendGate((was) => was ?? false); }, 2500);
    return () => { live = false; window.clearTimeout(slow); };
  }, [isLoading, signedIn, token]);

  useEffect(() => {
    if (keep !== 'off' || isLoading) return;
    if (!signedIn) { setStep('claim'); return; }
    if (newer) { clearFromAuth(); return; }
    void claim();
  }, [keep, isLoading, signedIn, claim, newer]);

  const openGive = () => setParams((p) => { const n = new URLSearchParams(p); n.set('give', '1'); return n; });
  const closeGive = () => setParams((p) => { const n = new URLSearchParams(p); n.delete('give'); return n; }, { replace: true });

  // Photo notice: first time the pick list shows, peek at the profile (fire and forget).
  useEffect(() => {
    if (step !== 'pick' || photoChecked.current) return;
    photoChecked.current = true;
    void (async () => {
      try {
        const row = await readProfile();
        if (typeof row?.avatar_url === 'string' && row.avatar_url !== '') setPhotoNote(true);
      } catch { /* no note */ }
    })();
  }, [step]);

  useEffect(() => {
    if (step !== 'share') return;
    let live = true;
    fetchRaffleBoard().then((b) => { if (live) setDancers(b.poolCount > 0 ? b.poolCount : null); }).catch(() => undefined);
    return () => { live = false; };
  }, [step]);

  // Onboarding can newly link "been to" events: re-read the open nights so the list is honest again.
  const reloadAfterProfile = async () => {
    profileDone.current = true;
    setStep('loading');
    let r;
    try {
      const res = await rpcLoose('raffle_win_claim_link_v1', { p_link_token: token });
      const n = res.error ? null : parseNewer(res.data);
      if (n) { setNewer(n); return; }
      r = res.error ? ({ kind: 'error' } as const) : parseClaim(res.data);
    } catch { r = { kind: 'error' } as const; }
    if (r.kind !== 'ok') { setStep('honest'); return; }
    const next = screenForClaim(r, { fromAuth: true });
    if (next === 'qr') { navigate('/app/home', { replace: true }); return; }
    if (next !== 'pick') { setAfterLock(false); setStep(next); return; }
    setNights(r.nights); setFirstName(r.firstName); setDaysLeft(r.daysLeft);
    const fresh = night ? r.nights.find((n) => n.occurrenceId === night.occurrenceId) : undefined;
    if (fresh) { setNight(fresh); setTicked(false); setStep('honest'); return; }
    if (night) {
      // The night can go for reasons the page cannot tell apart, so no reason is claimed (hunt_w3_b73_fixed).
      setBannerText(LOCK_LINES.night_not_open);
      setBanner(null);
    } else setBanner(null);
    setNight(null); setSelection(null); setTicked(false);
    setStep('pick');
  };

  const onLockTap = async (n: OpenNight) => {
    setNight(n); setTicked(false); setNudge(false); setBannerText(null); resetBeen();
    if (profileDone.current) { setStep('honest'); return; }
    setStep('loading');
    const { row, hidden } = await readProfileState();
    if (hidden) { setStep('setup'); return; }
    // Not known = not asked for by guessing: the error screen has a retry.
    let extras: WinnerKey[];
    try { const a = await readProfileFinish(); extras = a.winner; setPartnerOpen(a.more.includes('partner')); } catch { setStep('error'); return; }
    setWinnerExtras(extras);
    const miss = row ? missingProfileFields(row) : ALL_FIELDS;
    setInitial(initialFrom(row)); setMissing(miss); setIsNew(miss.length === ALL_FIELDS.length);
    if (miss.length === 0 && extras.length === 0) { profileDone.current = true; setStep('honest'); } else setStep('profile');
  };

  const sendEmail = (id: string) => {
    void (async () => {
      try { const sb = await getSupabase(); await sb.functions.invoke('raffle-win-email', { body: { win_id: id } }); } catch { /* never blocks */ }
    })();
  };

  /** `answered`: the "Yes, first time" tap is the honesty answer (no tick box). */
  const confirm = async (answered = false) => {
    if (busy || !night) return;
    const needsTick = night.needsTick !== false;
    if (needsTick && !ticked && !answered) { setNudge(true); return; }
    setBusy(true);
    let out;
    try {
      const res = await rpcLoose('raffle_win_lock_v2', { p_win_id: winId, p_occurrence_id: night.occurrenceId, p_never_been: needsTick });
      out = res.error ? ({ kind: 'error' } as const) : parseLock(res.data);
    } catch { out = { kind: 'error' } as const; }
    setBusy(false);
    if (out.kind === 'back-to-pick' && out.reason === 'honesty_required') {
      setTicked(false); setNudge(true);
      if (night.needsTick === false) setNight({ ...night, needsTick: true });
      setStep('honest'); return;
    }
    if (out.kind === 'qr') {
      const won = out.night ?? night;
      setNight(won); if (out.firstName) setFirstName(out.firstName);
      setFresh(); sendEmail(winId);
      // After the lock, before the QR: the one optional question (dance partner), if not answered yet.
      // A failed read or nothing to ask goes straight to the QR; the lock is never at risk.
      setBusy(true);
      let row: Record<string, unknown> | null = null;
      try { row = await readProfile(); } catch { row = null; }
      setBusy(false);
      if (row && partnerOpen && extrasFrom(row).missing.some((f) => AFTER_LOCK.includes(f))) { setExtrasRow(row); setStep('extras'); } else setStep('share');
      return;
    }
    if (out.kind === 'back-to-pick') {
      const key = refusalKey(out.reason);
      let left = nights;
      if (key) {
        const a = applyRefusal(nights, key, night); left = a.nights; setNights(a.nights); setSelection(a.selection);
        setBanner(key === 'already_been_to_event' ? null : key); // that one is silent
        if (key !== 'already_been_to_event') setBannerText(null);
      }
      setStep(left.length === 0 ? 'none' : 'pick'); return;
    }
    if (out.kind === 'profile') { profileDone.current = false; setMissing(out.missing); setWinnerExtras([]); setIsNew(false); setStep('profile'); return; }
    if (out.kind === 'screen') { setStep(out.screen); return; }
    setAfterLock(true); setStep('error');
  };

  const firstTime = async () => {
    if (inFlight.current || !night) return;
    inFlight.current = true; setAnswering('yes'); setBeenFailed(false);
    try { await confirm(true); } finally { inFlight.current = false; setAnswering(null); }
  };

  /** "No, I've been before": never locks. `ids` null = let the RPC mark the night's only organiser. */
  const beenBefore = async (ids: string[] | null) => {
    if (inFlight.current || !night) return;
    inFlight.current = true; setAnswering('no'); setBeenFailed(false);
    let out;
    try {
      const res = await rpcLoose('raffle_win_been_before_v1', { p_win_id: winId, p_occurrence_id: night.occurrenceId, p_organiser_ids: ids });
      out = res.error ? ({ kind: 'error' } as const) : parseBeenBefore(res.data);
    } catch { out = { kind: 'error' } as const; }
    inFlight.current = false; setAnswering(null);
    if (out.kind === 'error') { setBeenFailed(true); return; }
    if (out.kind === 'which') { setWhich(out.organisers); setWhichTicked([]); return; }
    if (out.kind === 'screen') { resetBeen(); setStep(out.screen); return; }
    const marked = out.kind === 'marked';
    const a = applyRefusal(nights, marked ? 'already_been_to_event' : 'night_not_open', night);
    setNights(a.nights); setSelection(a.selection);
    setBanner(marked ? null : 'night_not_open'); setBannerText(marked ? BEEN_THANKS : null);
    resetBeen(); setNight(null);
    try { window.scrollTo(0, 0); } catch { /* jsdom */ } // the thanks / banner line sits at the top of the list
    setStep(a.nights.length === 0 ? 'none' : 'pick');
  };

  const backToDates = () => { resetBeen(); setStep('pick'); };

  let body;
  // Waiting for a friend: today's screens with the band above them. Otherwise the ones with the friend button.
  const offerFriend = canGive && !give?.waiting;
  // Signed out keeps today's sign-in gate first. Asked before the keep-in branch.
  const showNewer = signedIn ? newer : null;
  if (showNewer?.kind === 'new') {
    body = <NewerWinScreen kind="new" onAction={() => navigate(`${winReturnTo(encodeURIComponent(showNewer.token))}?again=1`)} />;
  } else if (showNewer?.kind === 'kept') {
    body = <NewerWinScreen kind="kept" onAction={checkAgain} />;
  } else if (showNewer) {
    body = <StatusScreen kind="error" onAction={checkAgain} />;
  } else if (keep !== 'off' && keep !== 'checking') {
    body = <KeepMeIn kept={keep === 'kept'} failed={keep === 'failed'} onKeep={() => void keepMeIn()} onHome={() => navigate('/')} />;
  } else if (giving && give) {
    body = <GiveFlow winId={winId} night={give.night} onBack={closeGive} onRefused={() => void rereadGive()} />;
  } else if (step === 'gone' && give) {
    body = <GiveGone friend={give.givenTo ?? ''} night={give.night} onHome={() => { markGoneSeen(give.winId); queryClient?.removeQueries({ queryKey: ['raffle-my-wins'] }); navigate('/app/home', { replace: true }); }} />;
  } else if (keep === 'checking' || step === 'loading' || step === 'qr' || (step === 'claim' && friendGate === null)) {
    body = <div className="flex min-h-[100dvh] items-center justify-center bg-[#150a1c] text-[15px] text-[#f7ecd9]">Loading&hellip;</div>;
  } else if (step === 'claim' && friendGate) {
    body = <GateWithFriend signInHref={winAuthHref(token)} onSignIn={markFromAuth} onGive={() => navigate(`/auth?returnTo=${encodeURIComponent(`${winReturnTo(token)}?give=1`)}`)} />;
  } else if (step === 'claim') body = <GateScreen token={token} />;
  else if (step === 'won' && offerFriend) body = <WonWithFriend onChoose={() => setStep('pick')} onGive={openGive} daysLeft={daysLeft} />;
  else if (step === 'won') body = <WonScreen onChoose={() => setStep('pick')} daysLeft={daysLeft} />;
  else if (step === 'pick') {
    const list = <PickScreen daysLeft={daysLeft} nights={nights} selection={selection} banner={banner} bannerText={bannerText} photoNote={photoNote} onSelect={setSelection} onLock={(n) => void onLockTap(n)} />;
    body = offerFriend ? <div style={{ background: '#150a1c' }}><PickGiveLink onGive={openGive} />{list}</div> : list;
  } else if (step === 'setup') {
    body = (
      <div className="flex min-h-[100dvh] flex-col justify-center gap-3 bg-[#150a1c] p-3 text-[#f7ecd9]">
        <SetupPromptCard />
        <Link to="/" className="flex min-h-[48px] items-center justify-center rounded-xl border border-[#f7ecd9]/30 px-4 text-sm font-semibold">Back to the calendar</Link>
      </div>
    );
  } else if (step === 'profile' && user) {
    body = (
      <WinnerFlow missing={missing} extras={winnerExtras} isNewAccount={isNew} userId={user.id} initial={initial}
        night={night ? { date: nightParts(night.startLocal).long, title: night.title } : null}
        onDone={() => void reloadAfterProfile()} onBackToPick={() => setStep('pick')} />
    );
  } else if (step === 'extras' && night) {
    body = <ExtraSteps row={extrasRow} only={AFTER_LOCK} night={{ date: (() => { const p = nightParts(night.startLocal); return `${p.long.slice(0, 3)} ${p.d} ${p.mon}`; })(), title: night.title }} onDone={() => setStep('share')} />;
  } else if (step === 'honest' && night && flags.raffleBeenHereWinner && which) {
    body = <BeenBeforeTickList organisers={which} ticked={whichTicked} busy={answering !== null} saveFailed={beenFailed}
      onToggle={(id) => setWhichTicked((t) => (t.includes(id) ? t.filter((x) => x !== id) : [...t, id]))}
      onDone={() => void beenBefore(whichTicked)} onBack={backToDates} />;
  } else if (step === 'honest' && night) {
    const been = flags.raffleBeenHereWinner
      ? { onFirstTime: () => void firstTime(), onBeenBefore: () => void beenBefore(null), answering, saveFailed: beenFailed }
      : {};
    body = <HonestySheet night={night} ticked={ticked} busy={busy} nudge={nudge} {...been}
      onTick={() => { setTicked((t) => !t); setNudge(false); }} onConfirm={() => void confirm()} onBack={flags.raffleBeenHereWinner ? backToDates : () => setStep('pick')} />;
  } else if (step === 'share' && night) {
    const link = posterText({ firstName, night, poolCount: dancers, origin: window.location.origin }).link;
    body = <ShareStep night={night} dancersInDraw={dancers} link={link} firstName={firstName} onDone={() => navigate('/app/home', { replace: true })} />;
  } else if (step === 'none') body = <StatusScreen kind="none" daysLeft={daysLeft} onAction={() => void claim()} />;
  else if (step === 'other' || step === 'cancel' || step === 'ended') body = <StatusScreen kind={step} />;
  else body = <StatusScreen kind="error" afterLock={afterLock} onAction={() => void claim()} />;

  const picking = !showNewer && !giving && signedIn && keep === 'off' && (step === 'won' || step === 'pick' || step === 'none');
  const band = picking && give?.waiting
    ? <GiveWaitingBox give={give} onChanged={(how) => { if (how !== 'cancelled') { void rereadGive(); return; } setGiveNote('Cancelled. Your night is still yours.'); void claim(); }} />
    : picking && giveNote ? <p role="status" className="bg-[#150a1c] px-5 pt-3 text-center text-[15px] font-semibold text-[#f7ecd9]">{giveNote}</p> : null;

  return (<><meta name="robots" content="noindex,nofollow" />{band}{body}</>);
}
