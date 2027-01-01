// The sent link /claim/:token in the front door's look (cases 35 to 40, flags.organiserDoor): email, code, take the page, get paid.
// The server's answers are claim-link/claimLinkModel's; today's page (switch off) is claim-link/ClaimLinkPage.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import GlobalLayout from '@/components/layout/GlobalLayout';
import { DoorPanel } from '@/components/auth/DoorPanel';
import { useAuth } from '@/hooks/useAuth';
import { useSetupScreen } from '@/lib/focusMode';
import { flags } from '@/lib/featureFlags';
import { acceptTerms } from '@/lib/termsConsent';
import { buildBreadcrumbs } from '@/lib/breadcrumbs';
import { WHATSAPP_GET_LISTED_URL } from '@/lib/contactLinks';
import NotFound from '@/pages/NotFound';
import { PEEK_TIMEOUT_MS, peekClaimLink, redeemClaimLink } from '../claim-link/claimLinkApi';
import AboutYouScreen from '../claim-link/AboutYouScreen';
import { CLAIM_TOKEN_RE, REFUSAL_SCREENS, type ClaimOutcome } from '../claim-link/claimLinkModel';
import { ResendClock } from '../shared/components/EmailCodeProof';
import { isPlausibleEmail } from '../shared/emailShape';
import { ORGANISER_HOME_KEY, fetchOrganiserHome } from '../shared/selfServeApi';
import { withTimeout } from '@/lib/codeStep';
import { P3_PATHS } from '../p3/shell/paths';
import { useStartOnboarding } from '../p3/tickets/data';
import { NOT_SWITCHED_ON } from '../tickets/ticketModel';
import './look.css';
import { LOOKED_AFTER, SECOND_EMAIL } from './accessWords';
import { refusalRow } from './doorModel';
import { CodeStep, Err, Field, Frame, Line, M, Main, T } from './screens';

type Step = 'start' | 'email' | 'code' | 'peek' | 'confirm' | 'working' | 'result' | 'about' | 'paid';
/** The typed email and "a code went to it", for a reload while the person reads their email. Never the link's own token. */
const KEEP_KEY = 'bc.claim-door.v1';
const readKept = (): { email: string; sentTo: string } => {
  try {
    const k = JSON.parse(sessionStorage.getItem(KEEP_KEY) ?? 'null') as { email?: unknown; sentTo?: unknown } | null;
    return { email: typeof k?.email === 'string' ? k.email : '', sentTo: typeof k?.sentTo === 'string' ? k.sentTo : '' };
  } catch { return { email: '', sentTo: '' }; }
};
const same = (x: string) => x.trim().toLowerCase();
/** When Resend opens again. It outlives the code box, which case 37 draws a second time. */
const resendClock = () => {
  let opensAt = 0;
  return { secondsLeft: () => Math.max(0, Math.ceil((opensAt - Date.now()) / 1000)), start: (seconds: number) => { opensAt = Date.now() + seconds * 1000; } };
};
const whatsapp = () => { window.open(WHATSAPP_GET_LISTED_URL, '_blank', 'noopener,noreferrer'); };

/** Case 38. Where the organiser comes back from Stripe is the hook's own rule. */
function GetPaidStep({ organiserId, onSkip }: { organiserId: string; onSkip: () => void }) {
  const { go, busy, note, switchedOff } = useStartOnboarding(organiserId);
  const running = useRef(false);
  const connect = () => { if (running.current) return; running.current = true; void go().catch(() => undefined).finally(() => { running.current = false; }); };
  return (
    <Frame p={{ dir: 'fwd', back: onSkip }} id="getpaid" foot={<><Main busy={busy} onClick={connect}>Connect Stripe</Main><Line onClick={onSkip}>Not now</Line></>}>
      <T>Get paid for your tickets</T>
      <M>What Stripe will ask you:</M>
      <div className="d-card">Your name and date of birth<br />Your bank details, so it can pay you<br />A few words on what you sell</div>
      <M>Stripe asks. We never see it.</M>
      {(note || switchedOff) && <Err>{note ?? NOT_SWITCHED_ON}</Err>}
    </Frame>
  );
}

export default function ClaimDoor({ token }: { token: string }) {
  const { user, authStatus, signOut } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const goodToken = CLAIM_TOKEN_RE.test(token);
  const [kept, setKept] = useState(readKept);
  const [step, setStep] = useState<Step>('start');
  const [dir, setDir] = useState<'fwd' | 'back'>('fwd');
  const [outcome, setOutcome] = useState<ClaimOutcome | null>(null);
  const [badEmail, setBadEmail] = useState(false);
  /** The code was typed here: case 37 then draws its line under the code box. */
  const [byCode, setByCode] = useState(false);
  const [signOutFailed, setSignOutFailed] = useState(false);
  /** The organiser page the link is for, once the look has answered. */
  const [pageName, setPageName] = useState<string | null>(null);
  const running = useRef(false);
  const [clock, setClock] = useState(resendClock);
  useEffect(() => { try { sessionStorage.setItem(KEEP_KEY, JSON.stringify(kept)); } catch { /* this sitting still works */ } }, [kept]);

  const home = useCallback(() => navigate(P3_PATHS.home, { replace: true }), [navigate]);
  const getPaid = useCallback((organiserId: string | null) => { if (flags.organiserTicketing && organiserId) setStep('paid'); else home(); }, [home]);
  const answered = useCallback((r: Awaited<ReturnType<typeof redeemClaimLink>>, email?: string | null) => {
    running.current = false;
    setOutcome(r);
    if (r.kind === 'signed_out') { setKept((k) => ({ email: email || k.email, sentTo: '' })); setStep('email'); return; }
    if (r.kind !== 'success') { setStep('result'); return; }
    setKept({ email: '', sentTo: '' });
    void qc.invalidateQueries({ queryKey: ORGANISER_HOME_KEY });
    if (r.aboutYouNeeded) setStep('about'); else getPaid(r.organiserId);
  }, [qc, getPaid]);
  const redeem = (email?: string | null) => {
    if (running.current) return;
    running.current = true;
    setDir('fwd'); setStep('working');
    void redeemClaimLink(token).then((r) => answered(r, email));
  };
  /** "Use a different email": this phone signs out, then the email step. The link stays unused. */
  const otherEmail = async () => {
    if (running.current) return;
    running.current = true;
    setSignOutFailed(false);
    let out: Awaited<ReturnType<typeof signOut>>;
    try { out = await signOut(); } catch { out = 'failed'; }
    running.current = false;
    if (out === 'failed') { setSignOutFailed(true); return; }
    setKept({ email: '', sentTo: '' }); setDir('fwd'); setStep('email');
  };

  // Signed in on arrival (the emailed link too): look, then ask (B93). A sign-in through the code box takes the page.
  const ready = authStatus !== 'resolving' && goodToken;
  const [opened, setOpened] = useState(false);
  if (ready && !opened) {
    setOpened(true);
    setStep(user ? 'peek' : kept.sentTo && kept.sentTo === same(kept.email) ? 'code' : 'email');
  }
  // The look uses nothing: only "Make this mine" (or a typed code) redeems.
  const peeked = useRef(false);
  useEffect(() => {
    if (step !== 'peek' || peeked.current) return;
    peeked.current = true;
    void peekClaimLink(token).then(async (r) => {
      if (r?.kind === 'refused') { setOutcome(r); setStep('result'); return; }
      if (r?.kind === 'mine') {
        // The look does not say which page it is: one page can only be this one; otherwise their home lists them.
        const pages = await withTimeout(async () => (await fetchOrganiserHome()).organisers, [], PEEK_TIMEOUT_MS);
        const organiserId = pages.length === 1 ? pages[0].id : null;
        setOutcome({ kind: 'success', organiserId, aboutYouNeeded: false });
        getPaid(organiserId);
        return;
      }
      setPageName(r?.name ?? null); setStep('confirm');
    });
  }, [step, token, getPaid]);
  useSetupScreen(goodToken && step === 'about');

  const back = () => { setClock(resendClock()); setDir('back'); setOutcome(null); setStep('email'); };
  const p = { dir, back };
  const draw = (body: React.ReactNode) => <div className="org-door">{body}</div>;
  const dead = (heading: string, body: string) => draw(<Frame p={p} id="deadlink" foot={<Main onClick={whatsapp}>Message us on WhatsApp</Main>}><T>{heading}</T><M>{body}</M></Frame>);
  const codeStep = (err?: string) => draw(
    <ResendClock.Provider value={clock}><CodeStep
      p={p} id="sentcode" email={kept.email} returnTo={`/claim/${token}`} createUser={!user} door="organiser_claim" err={err}
      code={{
        autoSend: kept.sentTo !== same(kept.email), sent: kept.sentTo === same(kept.email),
        onAutoSent: () => setKept((k) => ({ ...k, sentTo: same(k.email) })),
        onSend: (failed) => setKept((k) => ({ ...k, sentTo: failed ? '' : same(k.email) })),
        onProven: () => { setByCode(true); void acceptTerms(); redeem(kept.email); },
      }}
    /></ResendClock.Provider>,
  );

  if (!goodToken) return dead(REFUSAL_SCREENS.invalid.heading, 'Check you copied all of it.');
  if (step === 'email' || (step === 'confirm' && !user)) {
    const next = () => { if (!isPlausibleEmail(kept.email)) { setBadEmail(true); return; } setDir('fwd'); setOutcome(null); setStep('code'); };
    const typed = (email: string) => { setBadEmail(false); setKept((k) => ({ ...k, email })); };
    const bad = badEmail ? refusalRow({ reason: 'email_invalid' }).line : null;
    if (flags.signinDoors) {
      return draw(
        <Frame p={p} id="sent">
          <T>Your page is ready</T>
          <M>We set up your page for you.</M>
          <DoorPanel step="email" title="What&rsquo;s your email?" button="Email me a code" email={kept.email} onEmail={typed} onSend={next} busy={false} error={bad} />
        </Frame>,
      );
    }
    return draw(
      <Frame p={p} id="sent" foot={<Main onClick={next}>Email me a code</Main>}>
        <T>Your page is ready</T>
        <M>We set up your page for you.</M>
        <Field label="Your email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" value={kept.email} onChange={typed} onEnter={next} placeholder="you@example.com" />
        {bad && <Err>{bad}</Err>}
      </Frame>,
    );
  }
  if (step === 'code') return codeStep();
  if (step === 'confirm' && user) {
    return draw(
      <Frame p={p} id="confirm" foot={<><Main onClick={() => redeem(user.email)}>Make this mine</Main><Line onClick={() => void otherEmail()}>Use a different email</Line></>}>
        <T>Is this you?</T>
        <div className="d-card" style={{ overflowWrap: 'anywhere' }}><b>{pageName || 'this page'}</b></div>
        <p className="p3-ob-m" style={{ overflowWrap: 'anywhere' }}>You are signed in as <b>{user.email}</b></p>
        {signOutFailed && <Err>We could not sign you out. Try again.</Err>}
      </Frame>,
    );
  }
  const organiserId = outcome?.kind === 'success' ? outcome.organiserId : null;
  if (step === 'about' && user) {
    const on = () => getPaid(organiserId);
    return (
      <GlobalLayout breadcrumbs={buildBreadcrumbs('invite.redeem')}>
        <div className="mx-auto flex w-full max-w-md flex-col gap-3 px-4 pb-6 pt-3" data-testid="claim-step" data-step="about">
          <AboutYouScreen userId={user.id} signInEmail={user.email ?? null} onSaved={on} onSkip={on} />
        </div>
      </GlobalLayout>
    );
  }
  if (step === 'paid' && organiserId) return draw(<GetPaidStep organiserId={organiserId} onSkip={home} />);
  if (step === 'result' && outcome) {
    const again = () => { if (user) redeem(user.email); else back(); };
    if (outcome.kind === 'second_email') return draw(<Frame p={p} id="line"><T>Something went wrong</T><Err>{SECOND_EMAIL}</Err></Frame>);
    if (outcome.kind !== 'refused') return draw(<Frame p={p} id="line" foot={<Main onClick={again}>Try again</Main>}><T>Something went wrong</T><M>We could not claim the page. Please try again.</M></Frame>);
    const { reason } = outcome;
    const words = REFUSAL_SCREENS[reason];
    if (reason === 'feature_off') return <NotFound />;
    if (reason === 'invalid') return dead(words.heading, 'Check you copied all of it.');
    if (reason === 'used' || reason === 'revoked' || reason === 'expired') return dead(words.heading, 'Ask us for a new one.');
    // Case 37 is drawn under the code box. Someone who never saw a code box gets the same words without a box about a code nobody sent.
    if (reason === 'already_owned') return byCode ? codeStep(LOOKED_AFTER) : dead('Someone already looks after this page', 'Message us on WhatsApp.');
    const prove = () => { setKept({ email: user?.email ?? kept.email, sentTo: '' }); setDir('fwd'); setOutcome(null); setStep('code'); };
    return draw(<Frame p={p} id="line" foot={reason === 'email_unproven' ? <Main onClick={prove}>Try again</Main> : undefined}><T>{words.heading}</T><M>{words.body}</M></Frame>);
  }
  return draw(<Frame p={p} id="wait"><span className="p3-ob-sr" role="status">Loading</span></Frame>);
}
