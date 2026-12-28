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

const CASES = [
  { id: 'dancer', label: 'New dancer', musts: MUSTS.filter((m) => m !== 'whatsapp') as MustKey[], done: 'Carry on' },
  { id: 'event', label: 'Came from "I\'m going"', musts: MUSTS.filter((m) => m !== 'whatsapp') as MustKey[], done: 'Back to the event' },
  { id: 'pro', label: 'Teacher, DJ or organiser', musts: [...MUSTS] as MustKey[], done: 'Carry on' },
  { id: 'fail', label: 'A save that fails', musts: MUSTS.filter((m) => m !== 'whatsapp') as MustKey[], done: 'Carry on' },
] as const;
type Case = (typeof CASES)[number];
const STEPS = ['name', 'city', 'lead', 'photo', 'more', 'in'] as const;

function Join({ which }: { which: Case }) {
  const [at, setAt] = useState(0);
  const [failed, setFailed] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const step = STEPS[at];
  const total = 4 + which.musts.length;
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
      {step === 'name' && frame(<PosterName {...card} />)}
      {step === 'city' && frame(<PosterCity {...card} onSubmit={(d: { based_city_id?: string | null }) => { answers.city_name = d.based_city_id ?? null; card.onSubmit(d); }} />)}
      {step === 'lead' && frame(<PosterLead {...card} />)}
      {step === 'photo' && frame(
        <>
          {!photo && <button type="button" style={proto} onClick={() => picture(face)}>Drawing only: use a made-up photo</button>}
          <PosterPhoto {...card} photoUrl={photo} send={async (blob) => { picture(URL.createObjectURL(blob)); next(); }} onSignIn={() => {}} onStage={() => {}} onContinue={next} />
        </>,
      )}
      {step === 'more' && <MoreQuestionsFlow missing={which.musts} extras={[...EXTRAS]} before={4} onDone={next} onLeave={back} />}
      {step === 'in' && (
        <YoureIn carryOnLabel={which.done} onCarryOn={() => setNote(which.id === 'event' ? 'Here the event opens again, with you marked as going.' : 'Here you go back to the page you came from.')} onMore={() => setNote('Here "Your areas" opens, to add teacher, DJ or organiser.')} />
      )}
      {note && <p role="status" style={proto}>{note}</p>}
    </>
  );
}

const proto: CSSProperties = { display: 'block', width: '100%', minHeight: 44, padding: '10px 14px', border: '1px dashed #888', background: '#fff', color: '#333', font: '13px/1.4 system-ui' };

function App() {
  const [id, setId] = useState<Case['id']>('dancer');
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
      <Join key={`${id}-${run}`} which={which} />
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
