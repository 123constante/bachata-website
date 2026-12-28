// Prototype only. Made-up data; nothing is sent anywhere. The screens are the app's own files.
import './stub';
import { useState, type CSSProperties } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import '@fontsource-variable/inter';
import '@/index.css';
import '@/modules/dancer-app/theme/dancer.css';
import '@/modules/organiser/theme.css';
import '@/modules/areas/shared/look/teacherArea.css';
import { GlobalFooter } from '@/components/layout/GlobalFooter';
import { DjProfileAsk, TeacherAreaWithCheck } from '@/modules/areas/teacherProfileCheck/TeacherProfileCheck';
import { TeacherDetails } from '@/modules/areas/shared/screens/TeacherDetails';
import { SECTIONS, measure, type Draft } from '@/modules/areas/shared/look/words';
import type { ProfileField } from '@/lib/profileCompletion';
import { setMissing } from './mockCompletion';
import { PersonScreens } from '@/modules/organiser/p3/onboarding/PersonFlow';
import { ObShell } from '@/modules/organiser/p3/onboarding/ObShell';
import { EMPTY_DRAFT } from '@/modules/organiser/p3/onboarding/personModel';
import { OrganiserShell } from '@/modules/organiser/shell';
import { ProgressBar } from '@/modules/organiser/wizard/LevelTrack';
import { doYouDjStep, djWizardSteps } from '@/modules/areas/dj/wizardSteps';
import face from './face.jpg';

const CASES: [string, string, ProfileField[]][] = [
  ['setup', 'Organiser set-up: Do you DJ?', ['avatar_url', 'based_city_id']],
  ['steps', 'Profile steps: Do you DJ?', ['based_city_id']],
  ['both', 'New: no photo, no city', ['avatar_url', 'based_city_id']],
  ['photo', 'No photo', ['avatar_url']],
  ['city', 'No city', ['based_city_id']],
  ['done', 'Details screen', []],
];
const DRAFT: Draft = { photo: face, city: 'London', dj_name: 'DJ Sam', genres: ['Bachata'] };
const noop = () => {};

const Details = () => {
  const sections = SECTIONS.dj.withPicker;
  const [draft, setDraft] = useState<Draft>(DRAFT);
  return (
    <div className="th" data-look="pale" data-role="dj">
      <TeacherDetails role="dj" state="ready" back="DJ" name="Sam Rivera" photo={face} sections={sections} draft={draft} measure={{ ...measure(sections, draft), pageLive: true }}
        dirty={false} saving={false} saveError={null} errors={{}} shake={false} fromDancer={false} lessons={null} uploading={false}
        onChange={(k, v) => setDraft((d) => ({ ...d, [k]: v }))} onSave={noop} onBack={noop} onPhoto={noop} onLessons={noop} onRetry={noop} onSignIn={noop} onFinishDancer={noop} />
    </div>
  );
};

/** The card's colours on the light set-up screen. */
const LIGHT = Object.fromEntries(Object.entries({ background: '35 100% 98%', foreground: '220 24% 16%', card: '0 0% 100%', 'card-foreground': '220 24% 16%', popover: '0 0% 100%', 'popover-foreground': '220 24% 16%', muted: '35 60% 95%', 'muted-foreground': '220 18% 40%', secondary: '200 70% 94%', 'secondary-foreground': '220 24% 20%', border: '220 20% 90%', input: '220 20% 90%' }).map(([k, v]) => ['--' + k, v])) as CSSProperties;

type Phase = 'question' | 'ask' | 'next';

/** Organiser set-up: the app's own question, then the ask, then the app's next question. */
const Setup = () => {
  const [phase, setPhase] = useState<Phase>('question');
  if (phase === 'ask') {
    return (
      <ObShell screen="djprofile" dir="fwd" percent={90} onBack={() => setPhase('question')} backLabel="Back" onEscape={() => setPhase('question')} theme="light" foot={null}>
        <h1 className="p3-ob-t" tabIndex={-1}>Your DJ profile</h1>
        <div className="text-foreground" style={LIGHT}><DjProfileAsk onSaved={() => setPhase('next')} /></div>
      </ObShell>
    );
  }
  return (
    <PersonScreens key={phase} held={{ ...EMPTY_DRAFT, dj: phase === 'next' ? 'yes' : null }} organiser={null} userId="p" theme="light" onExit={noop} onDone={noop}
      initialStep={phase === 'next' ? 'djgenres' : 'dj'} lastLabel="Continue" percentOf={() => (phase === 'next' ? 95 : 85)}
      writes={{ run: async (cmd) => { if (cmd.kind === 'dj' && cmd.yes) setPhase('ask'); }, skipAbout: async () => {} }} />
  );
};

/** Profile steps: the app's own step cards inside the app's frame. */
const Steps = () => {
  const [phase, setPhase] = useState<Phase>('question');
  const Question = doYouDjStep.Component;
  const Next = djWizardSteps[0].Component;
  return (
    <OrganiserShell title="Your profile" testId="org-page-wizard">
      <div className="space-y-[20px]">
        <ProgressBar percent={60} requiredLeft={1} />
        {phase === 'question' && <h2 className="text-[20px] font-bold leading-[26px] text-[var(--fg)]">{doYouDjStep.title}</h2>}
        {phase === 'question' && <Question value={undefined} saving={false} error={null} required={false} onAnswer={(v) => setPhase(v === true ? 'ask' : 'question')} onSkip={noop} />}
        {phase === 'ask' && <DjProfileAsk onSaved={() => setPhase('next')} />}
        {phase === 'next' && <Next value={undefined} saving={false} error={null} required={false} onAnswer={noop} onSkip={noop} />}
      </div>
    </OrganiserShell>
  );
};

const App = () => {
  const [at, setAt] = useState(0);
  const [kase, , missing] = CASES[at];
  setMissing(missing);
  return (
    <>
      <select aria-label="Screen" style={{ width: '100%', minHeight: 44, fontSize: 16 }} value={at} onChange={(e) => setAt(Number(e.target.value))}>
        {CASES.map(([k, l], i) => <option key={k} value={i}>{l}</option>)}
      </select>
      <QueryClientProvider client={new QueryClient()} key={kase}>
        {kase === 'setup' ? <Setup /> : kase === 'steps' ? <Steps /> : <TeacherAreaWithCheck role="dj"><Details /></TeacherAreaWithCheck>}
      </QueryClientProvider>
      {kase === 'done' ? <GlobalFooter /> : null}
    </>
  );
};

createRoot(document.getElementById('root')!).render(<MemoryRouter initialEntries={['/account/dj']}><App /></MemoryRouter>);
