import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { holdProps } from '@/lib/holdProps';
import GlobalLayout from '@/components/layout/GlobalLayout';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { DancerProfileGate } from '@/components/account/DancerProfileGate';
import { useProfileCompletion } from '@/hooks/useProfileCompletion';
import { supabase } from '@/integrations/supabase/client';
import { PROFILE_FIELDS, PROFILE_FIELD_LABEL, finishProfileHref } from '@/lib/profileCompletion';
import { useAuth } from '@/hooks/useAuth';
import { useNoindexMeta } from '@/hooks/useNoindexMeta';
import { buildBreadcrumbs } from '@/lib/breadcrumbs';
import { useSetupScreen } from '@/lib/focusMode';
import { ORGANISER_AREA_HOME_PATH, START_ORGANISER_PATH, dancerGate } from '@/lib/accountRouting';
import { DoorPanel } from '@/components/auth/DoorPanel';
import { BAD_EMAIL } from '@/lib/signInWords';
import { EmailCodeProof } from '@/modules/organiser/shared/components/EmailCodeProof';
import { searchCities, type CityResult } from '@/modules/organiser/home/onboarding/citySearch';
import AboutYouScreen, { type SavedAboutYou } from '@/modules/organiser/claim-link/AboutYouScreen';
import { markSentToFinish, resetStartOrganiserGate, wasSentToFinish } from './startOrganiserGate';
import { flags } from '@/lib/featureFlags';
import { acceptTerms, PRIVACY_PATH, TERMS_PATH } from '@/lib/termsConsent';

import NotFound from '@/pages/NotFound';
import SocialStep from './SocialStep';
import { fetchFlagOn, fetchNameMatches, onboardOrganiser } from './selfSignupApi';
import FirstEventStep from './FirstEventStep';
import {
  DEBOUNCE_MS, outcomeCopy, refusalView, shouldSearchMatches, GENERIC_FAILURE,
  type FirstEventInput, type NameMatch, type OnboardResult, type RefusalView,
} from './selfSignupModel';

const SITE_ORIGIN = 'https://bachatacalendar.co.uk';

async function sharePage(url: string) {
  try {
    if (typeof navigator !== 'undefined' && navigator.share) await navigator.share({ url });
    else await navigator.clipboard.writeText(url);
  } catch { /* cancelled or blocked: nothing to do */ }
}

const BTN = 'inline-flex w-full min-h-[48px] items-center justify-center rounded-xl bg-primary px-4 text-[15px] font-semibold text-primary-foreground disabled:opacity-50';
const GHOST = 'inline-flex w-full min-h-[44px] items-center justify-center rounded-xl border border-border px-4 text-[14px] font-medium';
// docs/design/organiser-gate specs: label 14px w500, input 44px / 16px / radius 12px / pad 0 12px.
const LABEL = 'block text-[14px] font-medium leading-[19.6px]';
const FIELD = 'h-[44px] rounded-xl border-border bg-background px-3 py-0 text-[16px] md:text-[16px]';
const MUTED = 'text-[14px] leading-[19.6px] text-muted-foreground';

export { resetStartOrganiserGate };

const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * startOrganiserTerms (P563): the email step shows the clickwrap line; tapping "Email me a code" marks that this
 * browser showed it to this address (localStorage, so the emailed link opened in a new tab still counts). Once the
 * email is proven (typed code, or the link back here signed in) the mark is spent and the consent recorded.
 * No mark (signed in on arrival, another browser, another address, older than a day) = no record.
 * acceptTerms never throws and is never awaited: it never holds the next step.
 */
const TERMS_SEEN_KEY = 'start_organiser_terms_seen_v1';
const markTermsSeen = (email: string) => {
  try { localStorage.setItem(TERMS_SEEN_KEY, JSON.stringify({ email: email.trim().toLowerCase(), at: Date.now() })); } catch { /* no storage: no record */ }
};
/** How long the mark counts: a day, so a code sent again from the code step (which does not renew it) still records. */
const TERMS_MARK_LIFETIME_MS = 24 * 60 * 60 * 1000;
const recordStartOrganiserTerms = (provenEmail: string | null | undefined) => {
  try {
    const raw = localStorage.getItem(TERMS_SEEN_KEY);
    if (!raw) return;
    const seen = JSON.parse(raw) as { email?: unknown; at?: unknown } | null;
    const fresh = typeof seen?.at === 'number' && Date.now() - seen.at < TERMS_MARK_LIFETIME_MS;
    if (!fresh) { localStorage.removeItem(TERMS_SEEN_KEY); return; }
    // Another account signed in here: the mark stays for the address it was shown to.
    if (!provenEmail || seen?.email !== provenEmail.trim().toLowerCase()) return;
    localStorage.removeItem(TERMS_SEEN_KEY);
  } catch { return; }
  void acceptTerms();
};

/** spec-rare-refusal.md: the server said profile_incomplete after the gate let them through. Never the generic failure. */
function FinishFirst() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { missing, refetch } = useProfileCompletion();
  // The page may think the profile is complete from a stale cache while the server refused: ask the server
  // once per refusal. refetch() keeps the cached data, so no skeleton and nothing typed is lost.
  const refetchedOnce = useRef(false);
  const [checking, setChecking] = useState(false);
  const goFinish = () => { markSentToFinish(user?.id); navigate(finishProfileHref(START_ORGANISER_PATH)); };
  const onFinish = async () => {
    if (refetchedOnce.current) { goFinish(); return; }
    refetchedOnce.current = true;
    setChecking(true);
    const fresh = await refetch();
    setChecking(false);
    // Still "complete" although the server refused: stay on this screen (a second tap goes on). Else go to Finish.
    if (fresh.status !== 'complete') goFinish();
  };
  // The client thought the profile was done (the gate passed): when it lists nothing, show all four.
  const todo = missing.length > 0 ? missing : PROFILE_FIELDS;
  return (
    <div className="flex flex-col gap-3" data-testid="signup-finish-first">
      <h1 className="text-[22px] font-bold leading-[26.4px]">Finish your dancer profile first</h1>
      <p className={MUTED}>Then you can set up your organiser page.</p>
      <p className={LABEL}>Still to add</p>
      <div className="rounded-2xl border border-border bg-[#121212] px-[14px] py-[6px]" data-testid="signup-still-to-add">
        {todo.map((f) => (
          <div key={f} className="flex items-center gap-[10px] border-b border-border py-[11px] text-[15px] leading-[21px] last:border-b-0">
            <span className="block h-[22px] w-[22px] shrink-0 rounded-full border-2 border-[#666]" aria-hidden="true" />
            {sentence(PROFILE_FIELD_LABEL[f])}
          </div>
        ))}
      </div>
      <button type="button" className={BTN} disabled={checking} onClick={() => void onFinish()} data-testid="signup-finish-profile">Finish my profile</button>
      <p className="text-[13px] leading-[18.2px] text-muted-foreground">You will come back here to create your page. You may need to type your details again.</p>
    </div>
  );
}

const EMAIL_SHAPE = /^\S+@\S+\.\S+$/;

type Step = 'email' | 'code' | 'who' | 'working' | 'result' | 'refused' | 'about' | 'done' | 'event' | 'social';

/** /start-organiser. Unlisted, noindex. The DB flag organiser_onboarding_v2 off = the not-found page. */
export default function SelfSignupPage() {
  useNoindexMeta(true);
  const [flagOn, setFlagOn] = useState(false);
  const completion = useProfileCompletion();
  const { user: gateUser } = useAuth();

  // Sign-out: forget the flag so the next person on this tab never sees "Your dancer profile is done".
  useEffect(() => { if (!gateUser) resetStartOrganiserGate(); }, [gateUser]);

  // Flag gate on load: the page renders only once organiser_onboarding_v2 is confirmed on. Fail closed.
  useEffect(() => {
    let live = true;
    void fetchFlagOn().then((on) => { if (live) setFlagOn(on); });
    return () => { live = false; };
  }, []);

  if (!flagOn) return <NotFound />;
  // The gate is about to send them to the Finish screen: on return the who step says the profile is done.
  if (dancerGate(completion.status) === 'gate') markSentToFinish(gateUser?.id);
  return (
    <DancerProfileGate
      fallback={(
        <GlobalLayout breadcrumbs={buildBreadcrumbs('organiser.start')}>
          <div className="mx-auto w-full max-w-md space-y-3 px-4 pt-3" aria-busy="true" data-testid="dancer-gate-checking">
            <Skeleton className="h-24 w-full rounded-xl" />
            <Skeleton className="h-20 w-full rounded-xl" />
          </div>
        </GlobalLayout>
      )}
    >
      <SignupFlow />
    </DancerProfileGate>
  );
}

function SignupFlow() {
  const { user, authStatus } = useAuth();
  const [email, setEmail] = useState('');
  const [step, setStep] = useState<Step>('email');
  const [name, setName] = useState('');
  const [cityQuery, setCityQuery] = useState('');
  const [cityResults, setCityResults] = useState<CityResult[]>([]);
  const [city, setCity] = useState<CityResult | null>(null);
  const [matches, setMatches] = useState<NameMatch[]>([]);
  const [claimTarget, setClaimTarget] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [result, setResult] = useState<Extract<OnboardResult, { kind: 'success' }> | null>(null);
  const [refusal, setRefusal] = useState<RefusalView | null>(null);
  const [eventDraft, setEventDraft] = useState<FirstEventInput>({ name: '', date: '' });
  const [eventError, setEventError] = useState<string | null>(null);
  // What the last save actually sent, so "Try again" never resends an event the person skipped.
  const [sentEvent, setSentEvent] = useState<FirstEventInput | null>(null);
  const [pendingEvent, setPendingEvent] = useState<FirstEventInput | null>(null);
  const [socialDraft, setSocialDraft] = useState('');
  const [sentSocial, setSentSocial] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  // flags.facePhoto (or facePhoto2): the About-you photo is checked or uploading; "Save later" would leave and lose it.
  const [photoBusy, setPhotoBusy] = useState(false);
  // True only between the tap on "Email me a code" and the send it starts: one tap, one code.
  const [sendNow, setSendNow] = useState(false);
  const [badEmail, setBadEmail] = useState(false);
  // The name and photo the person gave earlier in this sign-up, for About you.
  const { profileId } = useProfileCompletion();
  const [saved, setSaved] = useState<SavedAboutYou | null>(null);
  const seq = useRef(0);
  // One save at a time: a double tap must never send organiser_onboard_v1 twice.
  const inFlight = useRef(false);

  // Signed in on arrival: skip the email screen. The server refuses email_not_proven if the mailbox is not proven.
  useEffect(() => {
    if (authStatus === 'ready' && user && (step === 'email' || step === 'code')) setStep('who');
  }, [authStatus, user, step]);
  // startOrganiserTerms: signed in with this browser's mark (the emailed link, or the typed code): record once.
  useEffect(() => {
    if (authStatus === 'ready' && user) recordStartOrganiserTerms(user.email);
  }, [authStatus, user]);

  useEffect(() => {
    if (step !== 'about') return;
    let live = true;
    void (async () => {
      // A failed read leaves both blank: whatever the person then types or uploads is still written.
      let row: { first_name: string | null; avatar_url: string | null } | null = null;
      try {
        if (profileId) row = (await supabase.from('dancer_profiles').select('first_name, avatar_url').eq('id', profileId).maybeSingle()).data;
      } catch { /* blank */ }
      if (live) setSaved({ firstName: row?.first_name?.trim() ?? '', avatarUrl: row?.avatar_url?.trim() ?? '' });
    })();
    return () => { live = false; };
  }, [step, profileId]);

  useEffect(() => {
    if (city || cityQuery.trim().length < 2) { setCityResults([]); return; }
    const t = setTimeout(() => { searchCities(cityQuery).then(setCityResults).catch(() => setCityResults([])); }, DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [cityQuery, city]);

  useEffect(() => {
    if (step !== 'who' || !shouldSearchMatches(name, city?.id ?? null) || !city) { setMatches([]); return; }
    const mine = ++seq.current;
    const t = setTimeout(() => {
      void fetchNameMatches(name, city.id).then((m) => { if (mine === seq.current) setMatches(m); });
    }, DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [name, city, step]);

  // Setup steps (email, code, who, result, refused, about, event, social) hide the site nav; not loading, not-found or finished.
  useSetupScreen(!notFound && authStatus !== 'resolving' && step !== 'working' && step !== 'done');

  const shell = (body: React.ReactNode, footer = false) => (
    <GlobalLayout breadcrumbs={buildBreadcrumbs('organiser.start')}>
      <div className="mx-auto flex w-full max-w-md flex-col gap-3 px-4 pb-10 pt-3" data-testid="signup-step" data-step={step}>
        {body}
        {footer && <Link to={ORGANISER_AREA_HOME_PATH} className={GHOST} {...holdProps(photoBusy)} data-testid="signup-save-later">Save later</Link>}
      </div>
    </GlobalLayout>
  );

  if (notFound) return <NotFound />;
  if (authStatus === 'resolving') return shell(<p className="text-[14px] text-muted-foreground">One moment&hellip;</p>);

  const submit = async (firstEvent: FirstEventInput | null, social: string | null) => {
    if (!city || inFlight.current) return;
    inFlight.current = true;
    setStep('working');
    setEventError(null);
    setSentEvent(firstEvent);
    setSentSocial(social);
    const res = await onboardOrganiser(name, city.id, claimTarget, firstEvent, social).finally(() => { inFlight.current = false; });
    if (res.kind === 'success') { setResult(res); setStep('result'); return; }
    if (res.kind === 'signed_out') { setStep('email'); return; }
    const view = res.kind === 'refused' ? refusalView(res.reason) : { action: 'retry' as const, message: GENERIC_FAILURE };
    if (view.action === 'not_found') { setNotFound(true); return; }
    if (view.action === 'back_to_email') { setStep('code'); return; }
    if (view.action === 'back_to_event') { setEventError(view.message); setStep('event'); return; }
    setRefusal(view);
    setStep('refused');
  };

  if (step === 'working') return shell(<p className="text-[14px] text-muted-foreground" role="status">Creating your page&hellip;</p>);

  if (step === 'refused' && refusal?.action === 'finish_profile') return shell(<FinishFirst />);

  if (step === 'refused' && refusal) {
    return shell(
      <>
        <p className="text-[15px]" data-testid="signup-refusal">{refusal.message}</p>
        {refusal.action === 'own_page' && <Link to={ORGANISER_AREA_HOME_PATH} className={BTN} data-testid="signup-own-page">Open my page</Link>}
        {refusal.action === 'retry' && <button type="button" className={BTN} onClick={() => void submit(sentEvent, sentSocial)} data-testid="signup-retry">Try again</button>}
        <button type="button" className={GHOST} onClick={() => setStep('who')} data-testid="signup-back">Back</button>
      </>,
      true,
    );
  }

  if (step === 'result' && result) {
    return shell(
      <>
        <h1 className="text-[22px] font-bold leading-tight" data-testid="signup-outcome">{outcomeCopy(result.outcome, result.displayName)}</h1>
        <button type="button" className={BTN} onClick={() => setStep('about')} data-testid="signup-continue">Continue</button>
        <button type="button" className={GHOST} onClick={() => setStep('who')} data-testid="signup-back">Back</button>
      </>,
      true,
    );
  }

  if (step === 'about' && user) {
    return shell(
      <AboutYouScreen saved={saved} userId={user.id} signInEmail={user.email ?? null} onSaved={() => setStep('done')} onSkip={() => setStep('done')} onBack={() => setStep('result')} onBusyChange={flags.facePhoto || flags.facePhoto2 ? setPhotoBusy : undefined} />,
      true,
    );
  }

  if (step === 'done') {
    return shell(
      <>
        <div className="flex justify-center" aria-hidden="true" data-testid="signup-done-tick"><span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#2f7d4f] text-[36px] font-bold leading-none text-white">&#10003;</span></div>
        <h1 className="text-[26px] font-bold leading-tight" data-testid="signup-done-line">You&rsquo;re all set</h1>
        <p className="text-[14px] text-muted-foreground" data-testid="signup-done-sub">{result?.outcome === 'created_claim_waiting' ? 'Your claim is in.' : 'Your page is live. Welcome aboard.'}</p>
        {result?.slug && <p className="text-[14px] font-medium break-all" data-testid="signup-page-link">bachatacalendar.co.uk/organisers/{result.slug}</p>}
        {result?.slug && <button type="button" className={BTN} onClick={() => void sharePage(`${SITE_ORIGIN}/organisers/${result.slug}`)} data-testid="signup-share">Share your page</button>}
        {result?.slug && <Link to={`/organisers/${result.slug}`} className={GHOST} data-testid="signup-open-page">See my page</Link>}
        <Link to={ORGANISER_AREA_HOME_PATH} className={GHOST} data-testid="signup-open-home">Go to organiser home</Link>
      </>,
    );
  }

  if (step === 'social') {
    return shell(
      <SocialStep
        initial={socialDraft}
        onContinue={(t) => { setSocialDraft(t); void submit(pendingEvent, t); }}
        onSkip={() => void submit(pendingEvent, null)}
        onBack={(t) => { setSocialDraft(t); setStep(claimTarget ? 'who' : 'event'); }}
      />,
      true,
    );
  }

  if (step === 'event') {
    return shell(
      <FirstEventStep
        initial={eventDraft}
        error={eventError}
        onContinue={(e) => { setEventDraft(e); setPendingEvent(e); setStep('social'); }}
        onSkip={() => { setPendingEvent(null); setStep('social'); }}
        onBack={(e) => { setEventDraft(e); setEventError(null); setStep('who'); }}
      />,
      true,
    );
  }

  if (step === 'who') {
    const visible = matches.filter((m) => !dismissed.includes(m.organiserId));
    return shell(
      <>
        <h1 className="text-[22px] font-bold leading-[26.4px]">Who is running it?</h1>
        {user && wasSentToFinish(user.id) && <p className={MUTED} data-testid="signup-profile-done">Your dancer profile is done.</p>}
        <label htmlFor="signup-name" className={LABEL}>What do you call your events?</label>
        <Input id="signup-name" value={name} onChange={(e) => { setName(e.target.value); setClaimTarget(null); setDismissed([]); }} className={FIELD} placeholder="For example: Latin Nights" aria-label="What do you call your events?" data-testid="signup-name" />
        {visible.map((m) => (
          <div key={m.organiserId} className="rounded-xl border-2 border-primary p-3" data-testid="signup-match-card">
            <p className="text-[15px] font-semibold">Looks like it is already here: {m.displayName} &middot; {m.city}</p>
            {m.emailMatch && <p className="mt-1 text-[14px] text-muted-foreground">Its contact email matches yours.</p>}
            <div className="mt-2 flex flex-col gap-2">
              <button type="button" className={claimTarget === m.organiserId ? BTN : GHOST} onClick={() => setClaimTarget(m.organiserId)} data-testid="signup-yes">Yes, this is me</button>
              <button type="button" className={GHOST} onClick={() => { if (claimTarget === m.organiserId) setClaimTarget(null); setDismissed((d) => [...d, m.organiserId]); }} data-testid="signup-no">No, mine is different</button>
            </div>
          </div>
        ))}
        {city ? (
          <>
            <p className={LABEL}>City</p>
            <div className="flex items-center justify-between rounded-xl border border-border p-3 text-[15px]">
              <span data-testid="signup-city-chosen">{city.label}</span>
              <button type="button" className="text-[14px] underline" onClick={() => { setCity(null); setClaimTarget(null); setDismissed([]); }}>Change</button>
            </div>
          </>
        ) : (
          <>
            <label htmlFor="signup-city" className={LABEL}>City</label>
            <Input id="signup-city" value={cityQuery} onChange={(e) => setCityQuery(e.target.value)} className={FIELD} aria-label="City" data-testid="signup-city" />
            {cityResults.map((c) => (
              <button key={c.id} type="button" className={GHOST} onClick={() => { setCity(c); setCityResults([]); }} data-testid="signup-city-option">{c.label}</button>
            ))}
          </>
        )}
        <button type="button" className={BTN} disabled={name.trim().length < 2 || !city} onClick={() => (claimTarget ? (setPendingEvent(null), setStep('social')) : setStep('event'))} data-testid="signup-submit">Create my page</button>
        {!user && <button type="button" className={GHOST} onClick={() => setStep('code')} data-testid="signup-back">Back</button>}
      </>,
      true,
    );
  }

  const address = user?.email ?? email.trim();
  if (step === 'code' && flags.signinDoors) {
    return shell(
      <EmailCodeProof
        email={address} returnTo="/start-organiser" createUser autoSend={sendNow} onAutoSent={() => setSendNow(false)}
        cream={user ? {} : { title: 'What\u2019s your email?', onOtherEmail: () => setStep('email') }}
        onProven={() => { recordStartOrganiserTerms(address); setStep('who'); }}
      />,
      true,
    );
  }
  if (step === 'code') {
    return shell(
      <>
        <h1 className="text-[22px] font-bold leading-tight">Check your email</h1>
        <EmailCodeProof email={address} returnTo="/start-organiser" createUser autoSend={sendNow} onAutoSent={() => setSendNow(false)} onProven={() => { recordStartOrganiserTerms(address); setStep('who'); }} />
        <button type="button" className={GHOST} key="back" onClick={() => setStep('email')} data-testid="signup-back">Back</button>
      </>,
      true,
    );
  }

  const sendCode = () => { markTermsSeen(email); setSendNow(true); setStep('code'); };
  const terms = (
    <p className="text-[13px] leading-[18.2px] text-muted-foreground" data-testid="auth-consent">
      By continuing you accept our <a href={TERMS_PATH} target="_blank" rel="noopener noreferrer" className="underline">Terms</a> and{' '}
      <a href={PRIVACY_PATH} target="_blank" rel="noopener noreferrer" className="underline">Privacy</a>.
    </p>
  );
  if (flags.signinDoors) {
    return shell(
      <>
        <DoorPanel step="email" title="What&rsquo;s your email?" button="Email me a code" email={email} onEmail={(v) => { setBadEmail(false); setEmail(v); }} onSend={() => { if (EMAIL_SHAPE.test(email.trim())) sendCode(); else setBadEmail(true); }} busy={false} error={badEmail ? BAD_EMAIL : null} />
        {terms}
      </>,
    );
  }
  return shell(
    <>
      <h1 className="text-[22px] font-bold leading-tight">What&rsquo;s your email?</h1>
      <Input type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="min-h-[48px] text-[16px]" aria-label="Your email" data-testid="signup-email" />
      {terms}
      <button type="button" className={BTN} disabled={!EMAIL_SHAPE.test(email.trim())} key="send" onClick={sendCode} data-testid="signup-send">Email me a code</button>
    </>,
  );
}
