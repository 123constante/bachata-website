// Prototype only. Made-up data; nothing is sent anywhere. The screens are the app's own files.
import { answers } from './stub';
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import '@fontsource-variable/inter';
import '@/index.css';
import '@/modules/dancer-app/theme/dancer.css';
import '@/modules/dancer-app/theme/dancer-color.css';
import '@/modules/dancer-app/theme/gigPoster.css';
import { EmberWorld } from '@/modules/organiser/ui';
import { loadGigPosterFonts } from '@/modules/dancer-app/shell/gigPosterFlag';
import '@/modules/dancer-app/screens/onboarding/posterFonts.css';
import { PosterFrame } from '@/modules/dancer-app/screens/onboarding/PosterFrame';
import { PosterCity, PosterLead, PosterName, PosterPhoto } from '@/modules/dancer-app/screens/onboarding/PosterSteps';
import { MoreQuestionsFlow } from '@/modules/setup-profile/MoreQuestionsFlow';
import { YoureIn } from '@/modules/setup-profile/YoureIn';
import { EXTRAS, MUSTS, type MustKey } from '@/modules/setup-profile/questionOrder';
import face from './face.jpg';
import '@/modules/dancer-app/screens/tickets/tickets.css';
import '@/modules/teacher-way-in/teachWayIn.css';
import { TeachList, TeachYears } from '@/modules/teacher-way-in/views/Journey';
import { PrivateYesNo } from '@/modules/teacher-way-in/views/PrivateLessons';
import { ALSO_CALLED, STYLE_NAMES, styleGroups } from '@/modules/areas/shared/teachingStyles';
import { QuestionBox } from '../signup-after-nine/TicketQuestionBox';

const CASES = [
  { id: 'map', label: 'How it fits together', musts: [] as MustKey[], done: 'Carry on' },
  { id: 'dancer', label: 'New dancer', musts: MUSTS.filter((m) => m !== 'whatsapp') as MustKey[], done: 'Carry on' },
  { id: 'event', label: 'Came from "I\'m going"', musts: MUSTS.filter((m) => m !== 'whatsapp') as MustKey[], done: 'Back to the event' },
  { id: 'teacher', label: 'Teacher', musts: [...MUSTS] as MustKey[], done: 'Carry on' },
  { id: 'pro', label: 'DJ or organiser', musts: [...MUSTS] as MustKey[], done: 'Carry on' },
  { id: 'fail', label: 'A save that fails', musts: MUSTS.filter((m) => m !== 'whatsapp') as MustKey[], done: 'Carry on' },
  { id: 'half', label: 'Stopped half-way, has a ticket', musts: MUSTS.filter((m) => m !== 'whatsapp') as MustKey[], done: 'Carry on' },
] as const;
type Case = (typeof CASES)[number];
const STEPS = ['name', 'city', 'lead', 'photo', 'more', 'in'] as const;
const TEACHER_STEPS = ['name', 'city', 'lead', 'photo', 'more', 'teach', 'tyears', 'private', 'rest', 'in'] as const;
/** A teacher's dance styles and Instagram are asked in the teacher questions, so never twice. */
const TEACHER_EXTRAS = EXTRAS.filter((k) => k !== 'styles' && k !== 'instagram');
const HALF_STEPS = ['ticket', 'more', 'in'] as const;

// Drawing only: today's design and the shorter join, as one journey.
const MAP = [
  ['Now shorter', '1. Name, city, lead or follow, photo. This replaces today\u2019s nine screens.'],
  ['From today\u2019s design', '2. Where from, years dancing, partner, WhatsApp for teachers, DJs and organisers. No skip.'],
  ['From today\u2019s design', '3. Styles, bio and the rest. "Skip" or "Skip the rest".'],
  ['From today\u2019s design', '4. Stopped half-way? The ticket, Home and sign-in bring you back to what is left.'],
] as const;
function Map_() {
  return (
    <div style={{ padding: 16, font: '16px/1.45 system-ui', color: '#111', background: '#fff', minHeight: 'calc(100dvh - 44px)' }}>
      <h2 style={{ fontSize: 24, margin: '0 0 12px', color: '#111' }}>One sign-up, not two</h2>
      {MAP.map(([tag, text]) => (
        <div key={text} style={{ border: '2px solid #151311', borderRadius: 16, padding: 14, marginBottom: 10 }}>
          <b style={{ fontSize: 13, color: tag === 'Now shorter' ? '#c4301b' : '#555' }}>{tag}</b>
          <div>{text}</div>
        </div>
      ))}
      <p>Pick a case at the top to tap through it.</p>
    </div>
  );
}

function Join({ which }: { which: Case }) {
  const [at, setAt] = useState(0);
  const [failed, setFailed] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const steps: readonly string[] = which.id === 'half' ? HALF_STEPS : which.id === 'teacher' ? TEACHER_STEPS : STEPS;
  const [styles, setStyles] = useState<string[]>([]);
  const [years, setYears] = useState('');
  const [priv, setPriv] = useState<'yes' | 'no' | null>(null);
  const step = steps[at];
  const total = 4 + which.musts.length + (which.id === 'teacher' ? 1 : 0);
  const xn = (k: number) => `Extra ${k} of ${2 + TEACHER_EXTRAS.length}`;
  const teachWay = (kids: ReactNode) => <div className="teach-way">{kids}</div>;
  const next = () => setAt((n) => n + 1);
  const back = () => setAt((n) => Math.max(0, n - 1));
  useEffect(() => { window.scrollTo(0, 0); }, [at]);
  const card = {
    profile: { ...answers } as never,
    busy: false,
    error: which.id === 'fail' && failed ? 'We could not save that. Check your connection and try again.' : null,
    onSubmit: (delta: object) => {
      if (which.id === 'fail' && !failed) { setFailed(true); return; }
      setFailed(false);
      Object.assign(answers, delta);
      next();
    },
    draftUser: `drawing-${which.id}`,
  };
  // The live sign-up sits in the dancer app's poster world with no header or footer.
  const frame = (kids: ReactNode) => (
    <EmberWorld data-profile="dancer" className="dancer-app" data-chrome="focus" data-look="poster">
      <PosterFrame n={`${at + 1} of ${total}`} onBack={at > 0 ? back : undefined}>{kids}</PosterFrame>
    </EmberWorld>
  );
  const picture = (url: string) => { answers.avatar_url = url; setPhoto(url); };
  return (
    <>
      {step === 'ticket' && (
        <div data-profile="dancer" className="dancer-app" style={{ padding: 16 }}>
          <div className="dt-screen dt-poster">
            <p style={{ font: '14px system-ui', color: '#555' }}>Drawing only: their ticket and QR code sit here, above the box.</p>
            <QuestionBox left={which.musts.length} next="Where are your roots?" onStart={next} />
          </div>
        </div>
      )}
      {step === 'name' && frame(<PosterName {...card} />)}
      {step === 'city' && frame(<PosterCity {...card} onSubmit={(d: { based_city_id?: string | null }) => { answers.city_name = d.based_city_id ?? null; card.onSubmit(d); }} />)}
      {step === 'lead' && frame(<PosterLead {...card} />)}
      {step === 'photo' && frame(
        <>
          {!photo && <button type="button" style={proto} onClick={() => picture(face)}>Drawing only: use a made-up photo</button>}
          <PosterPhoto {...card} photoUrl={photo} send={async (blob) => { picture(URL.createObjectURL(blob)); next(); }} onSignIn={() => {}} onStage={() => {}} onContinue={next} />
        </>,
      )}
      {step === 'more' && <MoreQuestionsFlow missing={which.musts} extras={which.id === 'teacher' ? [] : [...EXTRAS]} before={4} teacher={which.id === 'teacher'} after={which.id === 'teacher' ? 1 : 0} onDone={next} onLeave={back} />}
      {step === 'teach' && teachWay(<TeachList n={`${total} of ${total}`} title="What do you teach?" line="Tick everything you teach." options={STYLE_NAMES} groups={styleGroups([])} also={ALSO_CALLED} picked={styles} onToggle={(v) => setStyles((s) => (s.includes(v) ? s.filter((x) => x !== v) : [...s, v]))} onNext={next} onBack={back} />)}
      {step === 'tyears' && teachWay(<TeachYears n={xn(1)} value={years} onChange={setYears} onNext={next} onSkip={next} onBack={back} />)}
      {step === 'private' && teachWay(<PrivateYesNo n={xn(2)} answer={priv} onAnswer={setPriv} onNext={() => { if (priv === 'yes') setNote('Here the private lesson screens open, as in today\u2019s teacher sign-up.'); next(); }} onSkip={next} onBack={back} />)}
      {step === 'rest' && <MoreQuestionsFlow missing={[]} extras={TEACHER_EXTRAS} before={total} extraBefore={2} teacher onDone={next} onLeave={back} />}
      {step === 'in' && (
        <YoureIn carryOnLabel={which.done} onCarryOn={() => setNote(which.id === 'event' ? 'Here the event opens again, with you marked as going.' : 'Here you go back to the page you came from.')} onMore={() => setNote('Here "Your areas" opens, to add teacher, DJ or organiser.')} />
      )}
      {note && <p role="status" style={proto}>{note}</p>}
    </>
  );
}

const proto: CSSProperties = { display: 'block', width: '100%', minHeight: 44, padding: '10px 14px', border: '1px dashed #888', background: '#fff', color: '#333', font: '13px/1.4 system-ui' };

function App() {
  const [id, setId] = useState<Case['id']>('map');
  const [run, setRun] = useState(0);
  const which = CASES.find((c) => c.id === id)!;
  return (
    <>
      <div style={{ ...proto, display: 'flex', gap: 8, alignItems: 'center', minHeight: 0, padding: '4px 10px' }}>
        <span>Drawing</span>
        <select aria-label="Who is joining" value={id} style={{ flex: 1, minHeight: 34 }} onChange={(e) => { setId(e.target.value as Case['id']); setRun((n) => n + 1); }}>
          {CASES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </select>
        <button type="button" style={{ minHeight: 34 }} onClick={() => { sessionStorage.clear(); Object.assign(answers, { first_name: null, city_name: null, based_city_id: null, dance_role: null, avatar_url: null }); setRun((n) => n + 1); }}>Start again</button>
      </div>
      {/* The drawing bar takes 44px, so the screens are that much shorter. */}
      <style>{'.spf,.spf.pq{height:calc(100dvh - 44px)!important;min-height:0!important}'}</style>
      {id === 'map' ? <Map_ /> : <Join key={`${id}-${run}`} which={which} />}
    </>
  );
}

loadGigPosterFonts();
createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={new QueryClient()}>
    <MemoryRouter>
      <App />
    </MemoryRouter>
  </QueryClientProvider>,
);
