// Prototype only. Made-up data; nothing is sent anywhere. The question screens are the app's own files.
import { answers } from '../short-join/stub';
import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import '@fontsource-variable/inter';
import '@/index.css';
import '@/modules/dancer-app/theme/dancer.css';
import '@/modules/dancer-app/theme/dancer-color.css';
import '@/modules/dancer-app/theme/gigPoster.css';
import '@/modules/dancer-app/screens/onboarding/posterFonts.css';
import '@/modules/dancer-app/screens/tickets/tickets.css';
import '@/modules/teacher-way-in/teachWayIn.css';
import { EmberWorld } from '@/modules/organiser/ui';
import { loadGigPosterFonts } from '@/modules/dancer-app/shell/gigPosterFlag';
import { CreamPage, PosterBackAgain, SaveNote, PosterCity, PosterLead, PosterName, PosterPhoto, type CreamFrame } from '@/modules/dancer-app/screens/onboarding/PosterSteps';
import { PosterLoading } from '@/modules/dancer-app/screens/onboarding/PosterFrame';
import { creamCard } from '@/modules/dancer-app/screens/onboarding/modelV3';
import { ExtraScreen, PartnerScreen, WhatsAppScreen, YearScreen, CountryScreen } from '@/modules/dancer-app/screens/cream/Signup';
import { YoureInView } from '@/modules/setup-profile/YoureIn';
import { useCountryMark } from '@/modules/setup-profile/countryMark';
import { finishSaveError } from '@/modules/setup-profile/profileFinishApi';
import { toDancerError } from '@/modules/dancer-app/api/errors';
import { ProfileBox } from '@/modules/dancer-app/screens/tickets/TicketsScreen';
import { TeachCountry, TeachDanced } from '@/modules/teacher-way-in/views/JoinQuestions';
import face from '../short-join/face.jpg';

type Step = 'again' | 'ticket' | 'name' | 'city' | 'lead' | 'photo' | 'year' | 'partner' | 'whatsapp' | 'nation' | 'tnation' | 'tyear' | 'in' | 'gone';
const NEW: Step[] = ['name', 'city', 'lead', 'photo', 'year', 'partner'];
const CASES: { id: string; label: string; steps: Step[]; notNow?: boolean; done?: string; note: string }[] = [
  { id: 'new', label: 'New dancer', steps: [...NEW, 'nation', 'in'], note: 'Every question is required except the last one, the country.' },
  { id: 'event', label: 'New, from "I\'m going"', steps: [...NEW, 'nation', 'in'], done: 'Back to the event', note: 'Same questions, then back to the event.' },
  { id: 'pro', label: 'Teacher, DJ, organiser', steps: [...NEW, 'whatsapp', 'nation', 'in'], note: 'One more required question: WhatsApp.' },
  { id: 'member', label: 'Member with gaps', steps: ['photo', 'year', 'partner', 'in'], notNow: true, note: 'Asked at every sign-in. Only what is missing. "Not now" on each one.' },
  { id: 'buyer', label: 'Just bought a ticket', steps: ['ticket', ...NEW, 'nation', 'in'], note: 'The ticket comes first. Questions start only on "Start".' },
  { id: 'card', label: 'Dancers page card', steps: ['photo', 'year', 'partner', 'in'], notNow: true, done: 'Back to Dancers', note: 'Only what is missing. "Not now" goes back to Dancers.' },
  { id: 'reminder', label: 'From a reminder email', steps: ['again', 'photo', 'year', 'partner', 'in'], notNow: true, note: 'Photo reminder email: "Welcome back" first.' },
  { id: 'locked', label: 'New account leaves', steps: ['photo', 'year', 'partner', 'in'], notNow: true, note: 'A new account that leaves: the dancer area stays locked.' },
  { id: 'journey', label: "Teacher's own questions", steps: ['tyear', 'tnation', 'in'], note: 'No "I don\'t dance yet". The country can be skipped.' },
  { id: 'fail', label: 'A save that fails', steps: [...NEW, 'in'], note: 'The first save fails. What you typed stays.' },
  { id: 'failq', label: 'Save fails on a choice', steps: ['year', 'partner', 'in'], note: 'Pick a year, tap Continue: the first save fails.' },
  { id: 'oldname', label: 'Name refused', steps: ['name', 'city', 'in'], note: 'The server keeps the old name, so the screen says so.' },
  { id: 'expired', label: 'Sign-in ran out', steps: ['name', 'in'], note: 'The sign-in ended in the middle of the questions.' },
  { id: 'photobusy', label: 'Photo uploading', steps: ['photo', 'in'], note: 'Pick any photo. It stays uploading. Nothing is sent.' },
  { id: 'photofail', label: 'Photo fails', steps: ['photo', 'in'], note: 'Pick any photo. The upload fails. Nothing is sent.' },
  { id: 'loading', label: 'Loading', steps: ['name'], note: 'While the questions load.' },
];
const COUNTRIES = [['BR', 'Brazil'], ['CO', 'Colombia'], ['DO', 'Dominican Republic'], ['FR', 'France'], ['IN', 'India'], ['IT', 'Italy'], ['NG', 'Nigeria'], ['PL', 'Poland'], ['ES', 'Spain'], ['GB', 'United Kingdom']].map(([id, name]) => ({ id, name }));
const ROOTS = { k: 'nationality', title: 'Where are your roots?', sub: 'Pick one country. Type to search.', ph: 'Search countries', kind: 'search' as const, slot: 'your roots' };
const START = { first_name: null as string | null, display_name: null, city_name: null as string | null, based_city_id: null as string | null, dance_role: null as string | null, avatar_url: null as string | null };
const MEMBER = { ...START, first_name: 'Sam', city_name: 'London', based_city_id: 'London', dance_role: 'follower' };
const FAILED = 'We could not save that. Check your connection and try again.';

function Drawing({ which }: { which: (typeof CASES)[number] }) {
  const [at, setAt] = useState(0);
  const [me, setMe] = useState(which.notNow || which.id === 'oldname' ? MEMBER : which.id === 'fail' ? { ...START, first_name: 'Sam' } : START);
  const [failed, setFailed] = useState(false);
  const [year, setYear] = useState('');
  const [tyear, setTyear] = useState<number | null>(null);
  const [partner, setPartner] = useState('');
  const [wa, setWa] = useState('');
  const [nation, setNation] = useState('');
  const [query, setQuery] = useState('');
  const step = which.steps[at];
  useEffect(() => { loadGigPosterFonts(); }, []);
  // The "You're in" card reads the answers.
  useEffect(() => { Object.assign(answers, me); }, [me]);
  useEffect(() => { window.scrollTo(0, 0); }, [at]);
  const next = () => setAt((n) => n + 1);
  // Demo bar "Next screen": walks on without answering.
  useEffect(() => {
    const jump = () => setAt((n) => Math.min(n + 1, which.steps.length - 1));
    window.addEventListener('demo-next', jump);
    return () => window.removeEventListener('demo-next', jump);
  }, [which]);
  const back = at > 0 ? () => setAt((n) => n - 1) : undefined;
  const mark = useCountryMark(step === 'nation');
  const [foot, setFoot] = useState<Element | null>(null);
  useEffect(() => { setFoot(step === 'nation' ? document.querySelector('.cream-signup .foot') : null); });
  const leave = which.notNow ? () => setAt(-1) : undefined;
  // The counter counts required questions only.
  const required = which.steps.filter((s) => !['again', 'ticket', 'nation', 'tnation', 'in'].includes(s));
  const frame: CreamFrame = { card: creamCard(me as never), count: required.includes(step) ? `${required.indexOf(step) + 1} of ${required.length}` : undefined, onBack: back, onNotNow: leave };
  const save = (delta: object) => {
    if (which.id === 'fail' && !failed) { setFailed(true); return; }
    setFailed(false);
    setMe((m) => ({ ...m, ...delta }));
    next();
  };
  const card = { profile: me as never, busy: false, error: failed ? FAILED : null, onSubmit: save, draftUser: `drawing-${which.id}` };
  const cream = (why: string, onNext: () => void) => ({ card: frame.card, count: frame.count, onBack: frame.onBack, onNext, why });
  const plain = (title: string, text: string, label: string, onTap: () => void) => (
    <div style={{ padding: 24, maxWidth: 420, margin: '0 auto', color: '#151311' }}>
      <h2 style={{ fontSize: 24, color: '#151311' }}>{title}</h2>
      <p style={{ margin: '8px 0 20px' }}>{text}</p>
      <button type="button" className="dt-go" onClick={onTap}>{label}</button>
    </div>
  );
  const world = (kids: ReactNode) => (
    <EmberWorld data-profile="dancer" className="dancer-app" data-chrome="focus" data-look="poster">{kids}</EmberWorld>
  );
  if (which.id === 'loading') return world(<PosterLoading />);
  if (at < 0 && which.id === 'locked') return world(
    <div className="dt-screen dt-poster" style={{ padding: 16, maxWidth: 420, margin: '0 auto', color: '#151311' }}>
      <div onClickCapture={() => setAt(0)}><ProfileBox left={{ kind: 'many', left: 3, next: 'Add your photo' } as never} /></div>
      <p style={{ marginTop: 12 }}>Stand-in: Home, Dancers, Nights and Me are locked for a new account. Account pages send them back to the first missing question.</p>
    </div>,
  );
  if (at === -2) return world(
    <CreamPage>
      <ExtraScreen extra={{ k: 'instagram', title: 'What is your Instagram?', sub: 'So dancers can follow you.', ph: '@yourname', kind: 'text', slot: 'your Instagram' } as never} card={frame.card} count="Extra 1 of 1" text={query} onText={setQuery} options={[]} picked={[]} onPick={() => {}} query="" onQuery={() => {}} added={[]} onAdd={() => {}} onRemove={() => {}} problem="" onBack={() => setAt(which.steps.length - 1)} onSkip={() => setAt(-1)} onNext={() => setAt(-1)} />
    </CreamPage>,
  );
  if (at === -1) return world(plain(which.done ?? 'You carry on', 'Stand-in: the page you were going to opens as before. You are asked again at your next sign-in.', 'Start again', () => setAt(0)));
  if (step === 'again') return world(<PosterBackAgain card={frame.card} n={1} total={required.length} onGo={next} onNotNow={() => setAt(-1)} />);
  if (step === 'ticket') return world(
    <div className="dt-screen dt-poster" style={{ padding: 16, maxWidth: 420, margin: '0 auto' }}>
      <div style={{ border: '2px solid #151311', borderRadius: 16, padding: 16, marginBottom: 12, textAlign: 'center', color: '#151311' }}>
        <b>Friday Social (made up)</b>
        <div style={{ width: 150, height: 150, margin: '12px auto', background: 'repeating-conic-gradient(#151311 0 25%, #fff 0 50%) 0 0/24px 24px' }} />
        <span>Stand-in for your ticket code</span>
      </div>
      <div onClickCapture={next}><ProfileBox left={{ kind: 'many', left: 6, next: 'Your first name' } as never} /></div>
    </div>,
  );
  if (step === 'gone') return null;
  if (step === 'in') return world(
    <YoureInView going={which.id === 'event'} leaveLabel={which.done ?? (which.id === 'pro' ? 'Carry on' : 'Go to Home')} onLeave={() => setAt(-1)} onAdd={() => setAt(-2)} onOrganiser={which.id === 'pro' ? undefined : () => setAt(-1)} />,
  );
  if (step === 'name') {
    const words = which.id === 'oldname' ? 'That name did not pass our rules, so we kept Sam. Try another.' : which.id === 'expired' ? finishSaveError(new Error('not_signed_in')) : null;
    return world(<PosterName {...card} {...(words ? { error: words, plain: true } : {})} frame={frame} />);
  }
  if (step === 'city') return world(<PosterCity {...card} frame={frame} onSubmit={(d: { based_city_id?: string | null }) => save({ ...d, city_name: d.based_city_id })} />);
  if (step === 'lead') return world(<PosterLead {...card} frame={frame} />);
  if (step === 'photo') return world(
    <PosterPhoto {...card} startWhy={which.notNow ? 'Add a photo so partners and organisers know you. You can do it later.' : undefined} frame={frame} photoUrl={me.avatar_url} send={which.id === 'photobusy' ? () => new Promise<void>(() => {}) : which.id === 'photofail' ? async () => { throw new Error('made up'); } : async () => save({ avatar_url: face })} onSignIn={() => {}} onStage={() => {}} onContinue={next} />,
  );
  if (step === 'year') return world(
    <CreamPage onNotNow={leave} radios=".rows" tags={{ '.rows .chip:first-child': { 'data-testid': 'poster-year-none' } }} note={failed && which.id === 'failq' ? <SaveNote error={toDancerError(null).message} /> : null}>
      <YearScreen step={{ ...cream(year ? '' : 'Pick one to continue.', () => { if (!year) return; if (which.id === 'failq' && !failed) { setFailed(true); return; } setFailed(false); next(); }), error: failed }} picked={year} now={new Date().getFullYear()} onPick={setYear} />
    </CreamPage>,
  );
  if (step === 'partner') return world(
    <CreamPage onNotNow={leave} radios=".rows">
      <PartnerScreen step={cream(partner ? '' : 'Pick one to continue.', () => partner && next())} picked={partner} onPick={setPartner} />
    </CreamPage>,
  );
  if (step === 'whatsapp') return world(
    <CreamPage onNotNow={leave}>
      <WhatsAppScreen step={cream(wa.replace(/\D/g, '').length >= 10 ? '' : 'Type your WhatsApp number.', () => wa.replace(/\D/g, '').length >= 10 && next())} value={wa} onChange={setWa} />
    </CreamPage>,
  );
  if (step === 'nation') return world(
    <CreamPage onNotNow={leave} tags={{ '.box': { 'aria-label': 'Search countries' } }}>
      <CountryScreen step={{ ...cream(nation ? '' : 'Pick a country to continue.', () => nation && next()), count: 'Last one, optional' }} query={query} onQuery={setQuery} options={COUNTRIES.filter((c) => c.name.toLowerCase().includes(query.trim().toLowerCase()))} picked={nation} pickedName={COUNTRIES.find((c) => c.id === nation)?.name ?? ''} onPick={setNation} mark={mark} />
      {foot ? createPortal(<button type="button" className="btn line" onClick={next}>Skip for now</button>, foot) : null}
    </CreamPage>,
  );
  // On the first one, Back goes to the page of the join before it.
  const ask = { n: `${at + 1} of 2`, onBack: back ?? (() => setAt(-1)), onNext: next };
  return world(
    <div className="teach-way">
      {step === 'tyear'
        ? <TeachDanced {...ask} year={tyear} notYet={false} onPick={setTyear} onNotYet={() => {}} onNext={() => tyear && next()} />
        : <TeachCountry {...ask} {...({ onSkip: next } as object)} title="Where are your roots?" line="Pick one country. Type to search." options={COUNTRIES as never} mark={() => null} picked={nation || null} loading={false} onPick={setNation} onNext={() => nation && next()} />}
    </div>,
  );
}

const BAR = 30;

function App() {
  const [id, setId] = useState('new');
  const which = CASES.find((c) => c.id === id)!;
  return (
    <>
      <div data-demo style={{ display: 'flex', gap: 4, overflowX: 'auto', boxSizing: 'border-box', height: BAR, padding: '3px 6px', background: '#222' }}>
        <button type="button" data-jump onClick={() => window.dispatchEvent(new Event('demo-next'))} style={{ flex: 'none', padding: '0 10px', borderRadius: 99, border: '1px solid #ffd54a', font: '12px system-ui', background: 'none', color: '#ffd54a' }}>Next screen &rsaquo;</button>
        {CASES.map((c) => (
          <button key={c.id} type="button" data-case={c.id} title={c.note} onClick={() => setId(c.id)} style={{ flex: 'none', padding: '0 10px', borderRadius: 99, border: 0, font: '12px system-ui', background: c.id === id ? '#ffd54a' : '#fff', color: '#111' }}>{c.label}</button>
        ))}
      </div>
      {/* The "not yet" answer goes: a beginner picks "Less than a year". The screens give up the demo bar's height. */}
      <style>{`[data-testid='poster-year-none']{display:none!important}
      .dc:has(.corner) .count{right:112px!important}
      .dancer-app{min-height:calc(100dvh - ${BAR}px)!important}
      .dancer-app:not(:has(.teach-way)){padding:12px 12px 16px;box-sizing:border-box}
      .dancer-app .poster-signup:has(.poster-signup-foot){min-height:calc(100dvh - ${18 + BAR}px)!important}
      .dancer-app .poster-signup:has(.poster-signup-rows){height:calc(100dvh - ${18 + BAR}px)!important;min-height:0!important}
      .dancer-app .cream-signup,.dancer-app .teach-way{min-height:calc(100dvh - ${BAR}px)!important}
      @media(min-width:768px){.cream-signup,.poster-signup{max-width:480px;margin-left:auto!important;margin-right:auto!important}}`}</style>
      <Drawing key={id} which={which} />
    </>
  );
}

createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={new QueryClient()}>
    <MemoryRouter><App /></MemoryRouter>
  </QueryClientProvider>,
);
