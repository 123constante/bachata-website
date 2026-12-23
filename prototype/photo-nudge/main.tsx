// Prototype only. Made-up data; nothing is sent anywhere.
import { useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import '@/index.css';
import { EmberWorld } from '@/modules/organiser/ui';
import '@/modules/dancer-app/theme/dancer.css';
import '@/modules/dancer-app/theme/dancer-color.css';
import '@/modules/dancer-app/theme/gigPoster.css';
import '@/modules/dancer-app/screens/home/homeErrorPoster.css';
import { NEXT_STEP } from '@/modules/dancer-app/api/nextStep';
import { DANCER_HOME, DANCER_TICKETS } from '@/modules/dancer-app/shell/routes';
import './fonts.css';
import './look.css';
import PosterHomePlain from './PosterHomePlain';
import { RsvpBlock } from './RsvpBlock';
import DancerAppShell from './DancerAppShell';
import TicketsScreen from './TicketsScreen';
import PhotoScreen from './PhotoScreen';
import { EmailView, OwnerEmail, STOP_PATH, StopPage } from './part5';
import { photoScreenDeps } from '@/modules/dancer-app/screens/photo/photoScreenDeps';
import { DancerApiError } from '@/modules/dancer-app/api/errors';
import { me, state, type Mode } from './fake';
import { resetPhotoNudge, setSafeWayBack } from './photoNudge';

type Screen = 'home' | 'tickets' | 'event' | 'photo' | 'email' | 'stop' | 'daily';

/** Where each screen of the bar starts. Home and Tickets sit inside the real app frame. */
const START: Record<Screen, string> = { home: DANCER_HOME, tickets: DANCER_TICKETS, event: '/event', photo: `${NEXT_STEP.photo.path}?return=${encodeURIComponent(DANCER_HOME)}`, email: '/email', stop: STOP_PATH, daily: '/owner-email' };

const SCREENS: [Screen, string][] = [
  ['home', 'Home'],
  ['tickets', 'Tickets'],
  ['event', 'Event page'],
  ['photo', 'Photo screen'],
  ['email', 'Email'],
  ['stop', 'Stop page'],
  ['daily', 'Your daily email'],
];

const CASES: Record<Screen, [Mode, string][]> = {
  email: [
    ['one', 'Signed in'],
    ['signedout', 'Signed out'],
  ],
  stop: [
    ['one', 'From the email'],
    ['loading', 'Still waiting'],
    ['error', 'Bad or old link'],
    ['offline', 'Tap fails'],
    ['slow', 'Slow phone'],
  ],
  daily: [
    ['one', 'A normal day'],
    ['zero', 'First morning'],
    ['error', 'A step is missing'],
  ],
  photo: [
    ['one', 'From a door'],
    ['loading', 'Still waiting'],
    ['refused', 'Photo refused'],
    ['error', 'Save fails'],
    ['offline', 'Offline'],
    ['ended', 'Signed out'],
    ['closed', 'Area closed'],
    ['slow', 'Slow phone'],
  ],
  home: [
    ['one', 'Photo missing'],
    ['loading', 'Still waiting'],
    ['error', 'Home won\u2019t load'],
    ['slow', 'Slow phone'],
  ],
  // The locked-tab sheet has no row of its own: tap a locked tab on Home or Tickets.
  tickets: [
    ['one', 'Photo missing'],
    ['loading', 'Still waiting'],
    ['error', 'Profile won\u2019t load'],
    ['slow', 'Slow phone'],
  ],
  event: [
    ['one', 'Photo missing'],
    ['loading', 'Still waiting'],
    ['error', 'No safe way back'],
    ['signedout', 'Signed out'],
    ['slow', 'Slow phone'],
  ],
};

/** A made-up night in the future, so the box offers "I'm going". */
const NIGHT = { startsAt: '2027-03-06T20:00:00', endsAt: '2027-03-07T01:00:00', isCancelled: false };

/** The dancer app's own world (cream, Gig Poster). The event page sits outside it, on the dark site. */
const AppWorld = ({ children }: { children: ReactNode }) => (
  <EmberWorld data-profile="dancer" className="dancer-app" data-chrome="full" data-look="poster">
    <div className="da-content">{children}</div>
  </EmberWorld>
);

/**
 * The public event page: only today's "Who's going" box is real here (plus the card under it). The wrapper is the
 * event page's own column (BentoPage.tsx), so the box is as wide as on the live page.
 */
const EventPage = () => (
  <div className="ev-page">
    <div className="mx-auto w-full max-w-[430px] px-2 pt-4">
      <p className="ev-note">The event&rsquo;s poster, name and details sit here, as today</p>
      {/* eslint-disable-next-line @typescript-eslint/no-explicit-any -- prototype only: a made-up night, not a full snapshot */}
      <RsvpBlock publicEventId="made-up-event" occurrenceId="made-up-night" occurrence={NIGHT as any} seriesLifecycle="live" />
      <p className="ev-note">The rest of the event page sits here, as today</p>
    </div>
  </div>
);

/** A screen this part does not draw: say so, with a way back. */
const Elsewhere = () => {
  const { pathname } = useLocation();
  const back = useNavigate();
  const signIn = pathname === '/auth';
  const closed = pathname === '/account';
  return (
    <div className="todo">
      <b>{signIn ? 'Sign-in opens here' : closed ? 'Today\u2019s account page opens here' : 'Another screen opens here'}</b>
      <p>{signIn ? 'After it, you are back on the photo screen.' : 'It is not part of this mockup.'}</p>
      <button type="button" onClick={() => back(-1)}>Back</button>
    </div>
  );
};

// Made-up saving and face check: nothing is sent, and no real photo is needed.
const wait = (ms: number) => new Promise((ok) => { setTimeout(ok, ms); });
photoScreenDeps.flow = {
  upload: async () => { await wait(50); return 'made-up.jpg'; },
  save: async (_url, current) => {
    if (state.mode === 'error') throw new Error('made-up: the save failed');
    if (state.mode === 'ended') throw new DancerApiError('not_signed_in');
    return current;
  },
  deleteOld: async () => {},
  log: () => {},
};
photoScreenDeps.frame = async () => (state.mode === 'refused' ? { kind: 'refused', reason: 'far' } : { kind: 'ok' });
Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => state.mode !== 'offline' });

/** A drawn stick person, handed to the screen as if picked from the phone. */
const pickDrawnPhoto = (input: HTMLInputElement) => {
  const c = document.createElement('canvas');
  c.width = c.height = 900;
  const g = c.getContext('2d')!;
  g.fillStyle = '#d9cdb8';
  g.fillRect(0, 0, 900, 900);
  g.strokeStyle = '#2b2b2b';
  g.lineWidth = 24;
  g.beginPath();
  g.arc(450, 340, 170, 0, Math.PI * 2);
  g.moveTo(450, 510);
  g.lineTo(450, 660);
  g.moveTo(230, 860);
  g.quadraticCurveTo(450, 560, 670, 860);
  g.stroke();
  c.toBlob((blob) => {
    const files = new DataTransfer();
    files.items.add(new File([blob!], 'made-up.jpg', { type: 'image/jpeg' }));
    input.files = files.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, 'image/jpeg');
};
document.addEventListener('click', (e) => {
  const t = e.target as HTMLElement;
  // The event pop-up's button remembers the "I'm going" tap; the card's button does not.
  if (t.closest('[role="dialog"] a[href*="me/photo"]')) state.intent = true;
  const input = t.closest('label')?.querySelector<HTMLInputElement>('[data-testid^="photo-input"]');
  if (!input || t === input) return;
  e.preventDefault();
  pickDrawnPhoto(input);
}, true);

/**
 * Today's "Home did not load" screen, word for word from HomeScreen.tsx (HomeErrorPoster, which that file keeps to itself).
 * The card reads the profile Home already has, so this is the only way Home can fail to know: no card, nothing new.
 */
const HomeLoadError = ({ onRetry }: { onRetry: () => void }) => (
  <div className="hep" data-testid="home-error-poster" role="alert">
    <div className="top" />
    <div className="mid">
      <h1>Home</h1>
      <p>We could not load your Home.</p>
      <p className="err">Check your connection and try again.</p>
    </div>
    <button type="button" className="go" onClick={onRetry}>Try again</button>
    <div className="why" />
  </div>
);

/** Draws Home when it is reached, so a save on the photo screen shows at once. */
const HomeNow = ({ draw }: { draw: () => ReactNode }) => <>{draw()}</>;

const App = () => {
  const [screen, setScreen] = useState<Screen>('home');
  const [at, setAt] = useState<Mode>('one');
  const [run, setRun] = useState(0);
  state.mode = at;
  // The event page's "No safe way back" case: the door keeps today's link and shows no card.
  setSafeWayBack(!(screen === 'event' && at === 'error'));
  const draw = (s: Screen, id: Mode) => { state.saved = false; state.intent = false; window.scrollTo(0, 0); setScreen(s); setAt(id); setRun((n) => n + 1); };
  // Picking a case or "Start again" forgets a "Not now" tap. Picking a screen keeps it: one "Not now" hides the card everywhere.
  const start = (id: Mode) => { resetPhotoNudge(); draw(screen, id); };
  const home = () => (screen === 'home' && at === 'error'
    ? <HomeLoadError onRetry={() => start('one')} />
    : <PosterHomePlain profile={me()} went={0} night={null} goingCount={0} focusLoading={false} rate={null} />);
  return (
    <>
      <div id="bar">
        <span>Screen:</span>
        {SCREENS.map(([k, l]) => <button key={k} type="button" data-screen={k} aria-pressed={screen === k} onClick={() => draw(k, 'one')}>{l}</button>)}
        <i />
        <span>Case:</span>
        {CASES[screen].map(([k, l]) => <button key={k} type="button" data-case={k} aria-pressed={at === k} onClick={() => start(k)}>{l}</button>)}
        <button type="button" data-case="again" onClick={() => start(at)}>Start again</button>
      </div>
      <div id="stage">
        <QueryClientProvider key={run} client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <MemoryRouter initialEntries={screen === 'photo' ? [DANCER_HOME, at === 'closed' ? '/account' : START.photo] : [START[screen]]} initialIndex={screen === 'photo' ? 1 : 0}>
            <Routes>
              <Route path="/event" element={<EventPage />} />
              <Route path="/email" element={<EmailView />} />
              <Route path={STOP_PATH} element={<StopPage />} />
              <Route path="/owner-email" element={<OwnerEmail />} />
              {/* The real app frame (header, tab strip, the locked-tab sheet) around Home and Tickets. */}
              <Route element={<DancerAppShell />}>
                <Route path={DANCER_HOME} element={<HomeNow draw={home} />} />
                <Route path={NEXT_STEP.photo.path} element={<PhotoScreen />} />
                <Route path={DANCER_TICKETS} element={<TicketsScreen />} />
              </Route>
              <Route path="*" element={<AppWorld><Elsewhere /></AppWorld>} />
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>
      </div>
    </>
  );
};

createRoot(document.getElementById('root')!).render(<App />);
