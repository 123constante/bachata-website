// Prototype only. Made-up data; nothing is sent anywhere.
import { useEffect, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import '@/index.css';
import { EmberWorld } from '@/modules/organiser/ui';
import '@/modules/dancer-app/theme/dancer.css';
import '@/modules/dancer-app/theme/dancer-color.css';
import '@/modules/dancer-app/theme/gigPoster.css';
import { loadGigPosterFonts } from '@/modules/dancer-app/shell/gigPosterFlag';
import { PickScreen } from '@/modules/raffle-win/pick/PickScreen';
import type { PickSelection } from '@/modules/raffle-win/pick/pickModel';
import './fonts.css';
import './look.css';
import HomeRaffleWin from './homeRaffleWin';
import { PastDateSheet } from './PastSheets';
import { CantCome, CantNotNow, PickAgainCard } from './raffleNightCards';
import { RaffleEmail, type EmailKind } from './emails';
import { OPEN_NIGHTS, state } from './fake';

type Screen = 'home' | 'cant' | 'pick' | 'organiser' | 'email';
const SCREENS: [Screen, string][] = [['home', 'Winner\u2019s home'], ['cant', 'Giving back'], ['pick', 'Pick a night'], ['organiser', 'Organiser'], ['email', 'Emails']];
const CASES: Record<Screen, [string, string][]> = {
  home: [['ticket', 'Has a ticket'], ['cancelled', 'Night cancelled'], ['gaveback', 'Gave it back'], ['new', 'Picked again']],
  cant: [['ask', 'Asks once'], ['failed', 'Save fails'], ['passed', 'Night passed'], ['scanned', 'Checked in'], ['off', 'Night cancelled']],
  pick: [['pick', 'Open nights']],
  organiser: [['past', 'Past night'], ['two', 'Two winners'], ['saved', 'Answered before'], ['viewonly', 'View only'], ['cancelled', 'Cancelled night']],
  email: [['cancelled', 'Night cancelled'], ['daybefore', 'Day before'], ['newticket', 'New ticket']],
};
const FIRST = { startLocal: '2027-01-05T20:00', title: 'Tuesday Bachata Social', venue: 'The Salsa Room, Soho' };

const AppWorld = ({ children }: { children: ReactNode }) => (
  <EmberWorld data-profile="dancer" className="dancer-app" data-chrome="full" data-look="poster">
    <div className="da-content">{children}<p className="rest">The rest of Home sits here, as today</p></div>
  </EmberWorld>
);

function App() {
  const [at, setAt] = useState<{ screen: Screen; kase: string; run: number }>({ screen: 'home', kase: 'ticket', run: 0 });
  const [selection, setSelection] = useState<PickSelection>(null);
  const go = (screen: Screen, kase: string = CASES[screen][0][0]) => {
    if (screen === 'home' && kase === 'ticket') Object.assign(state, FIRST);
    if (screen === 'home' && kase === 'new') Object.assign(state, { startLocal: '2027-01-10T18:00', title: 'Sensual Sundays', venue: 'Club Aquarium, Old Street' });
    setSelection(null);
    setAt((a) => ({ screen, kase, run: a.run + 1 }));
    window.scrollTo(0, 0);
  };
  useEffect(() => { loadGigPosterFonts(); }, []);
  useEffect(() => {
    const cant = () => go('cant');
    window.addEventListener('proto:cant-come', cant);
    return () => window.removeEventListener('proto:cant-come', cant);
  });
  const { screen, kase } = at;
  return (
    <>
      <div id="bar">
        {SCREENS.map(([k, l]) => <button key={k} type="button" data-screen={k} aria-pressed={screen === k} onClick={() => go(k)}>{l}</button>)}
        <i />
        {CASES[screen].map(([k, l]) => <button key={k} type="button" data-case={k} aria-pressed={kase === k} onClick={() => go(screen, k)}>{l}</button>)}
      </div>
      <div id="stage" key={at.run}>
        {screen === 'home' && (
          <AppWorld>
            {kase === 'ticket' || kase === 'new'
              ? <HomeRaffleWin canGiveBack={kase !== 'new'} />
              : <PickAgainCard why={kase === 'cancelled' ? 'cancelled' : 'gave-back'} night={kase === 'cancelled' ? 'Tuesday 22 December' : 'Tuesday 5 January'} chooseBy="Monday 22 February" onChoose={() => go('pick')} />}
          </AppWorld>
        )}
        {(screen === 'cant' && (kase === 'passed' || kase === 'scanned')) && <CantNotNow why={kase} onBack={() => go('home', 'ticket')} />}
        {screen === 'cant' && kase === 'off' && <AppWorld><PickAgainCard why="cancelled" night="Tuesday 5 January" chooseBy="Monday 22 February" onChoose={() => go('pick')} /></AppWorld>}
        {screen === 'cant' && (kase === 'ask' || kase === 'failed') && <CantCome night="Tuesday 5 January" title="Tuesday Bachata Social" failed={kase === 'failed'} onYes={() => go(kase === 'failed' ? 'cant' : 'pick', kase === 'failed' ? 'failed' : 'pick')} onKeep={() => go('home', 'ticket')} />}
        {screen === 'pick' && <PickScreen daysLeft={60} nights={OPEN_NIGHTS} selection={selection} banner={null} onSelect={setSelection} onLock={() => go('home', 'new')} />}
        {screen === 'organiser' && (
          <EmberWorld>
            <p className="rest">The organiser&rsquo;s Events screen sits here, as today</p>
            <PastDateSheet d={{ seriesId: kase, date: '2026-12-17', occ: 'past' }} onClose={() => go('organiser', kase)} />
          </EmberWorld>
        )}
        {screen === 'email' && <RaffleEmail kind={kase as EmailKind} onChoose={() => go('pick')} onCant={() => go('cant')} onDashboard={() => go('home', kase === 'newticket' ? 'new' : 'ticket')} />}
      </div>
    </>
  );
}

const client = new QueryClient();
createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={client}>
    <MemoryRouter><App /></MemoryRouter>
  </QueryClientProvider>,
);
