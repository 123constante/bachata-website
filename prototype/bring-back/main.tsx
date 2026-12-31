// Prototype only. Made-up data; nothing is sent anywhere.
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import '@/index.css';
import { EmberWorld } from '@/modules/organiser/ui';
import '@/modules/dancer-app/theme/dancer.css';
import '@/modules/dancer-app/theme/dancer-color.css';
import '@/modules/dancer-app/theme/gigPoster.css';
import '../photo-nudge/fonts.css';
import '../photo-nudge/look.css';
import { PosterName, PosterLead } from '@/modules/dancer-app/screens/onboarding/PosterSteps';
import { GlobalHeader } from '@/components/GlobalHeader';
import { CityProvider } from '@/contexts/CityContext';
import { SearchProvider } from '@/components/search/SearchProvider';
import { AuthProvider } from '@/hooks/useAuth';
import { PosterFrame } from './PosterFrame';
import StopPhotoEmails from './StopPhotoEmails';
import { reminderEmail } from './reminderEmail';
import { WelcomeBack } from './WelcomeBack';
import { WALL, WALL_ALT } from './faces';
import { WrongAccount } from './WrongAccount';
import { dancer, state, type Mode } from './fake';

type Screen = 'email' | 'welcome' | 'resume' | 'stop' | 'daily';
const SCREENS: [Screen, string][] = [['email', 'Email'], ['welcome', 'Welcome back'], ['resume', 'Question'], ['stop', 'Stop page'], ['daily', 'Your daily email']];
const PICTURE = { src: WALL, alt: WALL_ALT };
type Case = 'first' | 'second' | 'third' | 'wrong' | 'last' | 'photo' | 'name' | 'lead' | 'fail' | 'ask' | 'offline' | 'bad' | 'normal' | 'zero' | 'halted' | 'nocounts';
const CASES: Record<Screen, [Case, string][]> = {
  email: [['first', 'After 1 day'], ['second', 'After 7 days'], ['third', 'A month after "remind me"'], ['photo', 'Only the photo missing']],
  welcome: [['name', 'Three things left'], ['photo', 'Only the photo left'], ['wrong', 'Signed in as someone else']],
  resume: [['name', 'Name missing'], ['lead', 'Dance role missing'], ['fail', 'Save fails']],
  stop: [['ask', 'From the email'], ['last', 'From the third email'], ['offline', 'Tap fails'], ['bad', 'Bad link']],
  daily: [['normal', 'A normal day'], ['zero', 'First morning'], ['halted', 'Sending stopped itself'], ['nocounts', 'Counts missing']],
};

const Email = ({ id, go }: { id: Case; go: (s: Screen, c: Case) => void }) => {
  const mail = reminderEmail('Maria', { nth: id === 'third' ? 3 : id === 'second' ? 2 : 1, photoOnly: id === 'photo' }, '#resume', '#stop', PICTURE);
  return (
    <div className="mail" onClick={(e) => {
      const to = (e.target as HTMLElement).closest('a')?.getAttribute('href');
      if (!to) return;
      e.preventDefault();
      if (to === '#stop') go('stop', id === 'third' ? 'last' : 'ask'); else go('welcome', id === 'photo' ? 'photo' : 'name');
    }}>
      <div className="subj">{mail.subject}</div>
      <div className="from"><span className="av">B</span><span><b>Bachata Calendar</b><small>to Maria</small></span></div>
      <div dangerouslySetInnerHTML={{ __html: mail.html }} />
    </div>
  );
};

const Resume = ({ id }: { id: Case }) => {
  const [left, setLeft] = useState(false);
  const [next, setNext] = useState(id === 'lead');
  const [error, setError] = useState<string | null>(null);
  if (left) return <div className="todo" style={{ background: '#f2ebdc', color: '#151311' }}><b>The event page you came from opens here</b><p>With no page to go back to, this is Home.</p><button type="button" onClick={() => setLeft(false)}>Back to the question</button></div>;
  const profile = { ...dancer, first_name: next ? 'Maria' : null, dance_role: null, based_city_id: 'made-up-city' };
  const Step = next ? PosterLead : PosterName;
  return (
    <EmberWorld data-profile="dancer" className="dancer-app" data-chrome="focus" data-look="poster">
      <div className="da-content">
        <PosterFrame n={next ? 4 : 2} onNotNow={() => setLeft(true)}>
          <Step profile={profile} busy={false} error={error} draftUser={null}
            onSubmit={() => (id === 'fail' ? setError('That did not save. Check your connection and try again.') : setNext(true))} />
        </PosterFrame>
      </div>
    </EmberWorld>
  );
};

const Daily = ({ id }: { id: Case }) => (
  <div className="mail">
    <div className="subj">Bachata morning 8 Jan: one thing to do</div>
    <p className="cut">DO TODAY and NEW ORGANISERS sit here, as today</p>
    <p>SIGN-UPS<br />Yesterday: 3 new, 1 finished their profile.<br />This week so far, from 4 Jan: 4 of 6 finished (67%).</p>
    <p className="new">
      {id === 'halted' && <>REMINDERS STOPPED: 2 bounced or 1 spam complaint in the last batch. Nothing more is sent. Ask me to restart.<br /></>}
      {id === 'zero' ? 'Reminders yesterday: 0 sent. Old accounts: 0 of 77 reached.' : 'Reminders yesterday: 20 sent, 3 finished after one. Old accounts: 40 of 77 reached.'}<br />
      {id === 'nocounts' ? 'Question counts unavailable.' : id === 'zero'
        ? 'Questions yesterday (answered of shown): Roles 0 of 0, Name 0 of 0, City 0 of 0, Dance role 0 of 0, Styles 0 of 0, Years 0 of 0, Partner 0 of 0, Photo 0 of 0, Bio 0 of 0.'
        : 'Questions yesterday (answered of shown): Roles 9 of 10, Name 8 of 9, City 7 of 8, Dance role 7 of 7, Styles 6 of 7, Years 6 of 6, Partner 5 of 6, Photo 4 of 5, Bio 2 of 4.'}
    </p>
    <p className="cut">MAIL sits here, as today</p>
  </div>
);

const App = () => {
  const [screen, setScreen] = useState<Screen>('email');
  const [at, setAt] = useState<Case>('first');
  const [run, setRun] = useState(0);
  state.mode = (at === 'offline' ? 'offline' : 'one') as Mode;
  const go = (s: Screen, c: Case) => { window.scrollTo(0, 0); setScreen(s); setAt(c); setRun((n) => n + 1); };
  return (
    <>
      <div id="bar">
        <span>Screen:</span>
        {SCREENS.map(([k, l]) => <button key={k} type="button" data-screen={k} aria-pressed={screen === k} onClick={() => go(k, CASES[k][0][0])}>{l}</button>)}
        <i />
        <span>Case:</span>
        {CASES[screen].map(([k, l]) => <button key={k} type="button" data-case={k} aria-pressed={at === k} onClick={() => go(screen, k)}>{l}</button>)}
      </div>
      <div key={run}>
        {screen === 'email' && <Email id={at} go={go} />}
        {screen === 'welcome' && at === 'wrong' && (
          <WrongAccount signedInAs="sam@example.com" hint={'m\u2022\u2022\u2022@example.com'} onSwitch={() => go('welcome', 'name')} onHome={() => go('email', 'first')} />
        )}
        {screen === 'welcome' && at !== 'wrong' && (
          <WelcomeBack firstName="Maria" wall={PICTURE} left={at === 'photo' ? ['your photo'] : ['lead or follow', 'your styles', 'your photo']}
            onStep={() => { if (at !== 'photo') go('resume', 'lead'); }} onNotNow={() => go('resume', 'name')} />
        )}
        {screen === 'resume' && <MemoryRouter><Resume id={at} /></MemoryRouter>}
        {screen === 'stop' && (
          <MemoryRouter initialEntries={[at === 'bad' ? '/stop-photo-emails' : at === 'last' ? '/stop-photo-emails?t=made-up&last=1' : '/stop-photo-emails?t=made-up']}>
            <div style={{ transform: 'translateZ(0)', paddingTop: 60 }}><AuthProvider><CityProvider><SearchProvider><GlobalHeader />
            <StopPhotoEmails /></SearchProvider></CityProvider></AuthProvider></div>
          </MemoryRouter>
        )}
        {screen === 'daily' && <Daily id={at} />}
      </div>
    </>
  );
};

createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={new QueryClient()}><App /></QueryClientProvider>,
);
