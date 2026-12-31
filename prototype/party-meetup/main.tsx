import './stub';
import { Component, useEffect, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import '@fontsource-variable/inter';
import '@/index.css';
import '@/modules/dancer-app/theme/dancer.css';
import '../photo-nudge/fonts.css';
import './proto.css';
import scriptFont from '@/components/tonight/tonight-script.woff2?inline';
import { TooltipProvider } from '@/components/ui/tooltip';
import { CityProvider } from '@/contexts/CityContext';
import { SearchProvider } from '@/components/search/SearchProvider';
import { GlobalHeader } from '@/components/GlobalHeader';
import { GlobalFooter } from '@/components/layout/GlobalFooter';
import { formatKeyDayLabel } from '@/lib/londonDate';
import { DancerAppShell } from '@/modules/dancer-app/shell/DancerAppShell';
import { NightsOff } from '@/modules/dancer-app/screens/nights/NightsOff';
import { myDancerEditKey } from '@/modules/dancer-app/api/useMyDancerEdit';
import { FAKE_USER_ID, CITY_LONDON, makeProfile } from '@/modules/dancer-app/api/fixtures';
import type { TonightMeet } from '@/components/tonight/meetApi';
import TonightView from './TonightView';
import StopEmailsPage from './StopEmailsPage';
import MeetEmail from './MeetEmail';
import AdminChatMeetup from './AdminChatMeetup';
import { ChatRoute, MyPicks, SheetHost } from './hosts';
import { LOGO } from './logo';
import { client } from './client';
import { CHAT_ID, CITY, NEED, SCREENS, TODAY, makeScene, screenOf } from './data';
import { adminRemove, chatPath, join, restartAt, showCase, useNonce, useScene } from './store';

const font = document.createElement('style');
font.textContent = `@font-face{font-family:"Tonight Script";src:url(${scriptFont}) format("woff2");font-display:swap}`;
document.head.appendChild(font);

class Safe extends Component<{ children: ReactNode }, { bad: boolean }> {
  state = { bad: false };
  static getDerivedStateFromError() { return { bad: true }; }
  render() { return this.state.bad ? null : this.props.children; }
}

/** The real site header and footer around a page. */
const Site = ({ children, gap = 60 }: { children: ReactNode; gap?: number }) => (
  <>
    <Safe><GlobalHeader /></Safe>
    <div style={{ height: gap }} />
    {children}
    <Safe><GlobalFooter /></Safe>
  </>
);

const TonightRoute = () => {
  const s = useScene();
  const nav = useNavigate();
  const mine = !s.signedIn || s.mine === 'none' ? 'none' : s.mine === 'in' ? 'joined' : 'open';
  const meet = {
    date: TODAY, joined: s.joined, chatOpen: s.joined >= NEED, paused: false, full: false,
    mine: { state: mine, chatId: mine === 'none' ? null : CHAT_ID, otherCity: false, otherCityName: null, lastNightChatId: null },
    partner: { count: 4, meLooking: false, faces: [] }, needsPhoto: false,
  } as TonightMeet;
  return (
    <Site>
      <TonightView dayLabel={formatKeyDayLabel(TODAY) ?? ''} city={CITY} meet={meet} onJoin={() => { if (s.signedIn) join(); else nav('/signin'); }}>
        <MyPicks />
      </TonightView>
      <SheetHost />
    </Site>
  );
};

/** Stand-in for the real sign-in screen, which this drawing does not change. */
const SignInRoute = () => (
  <Site gap={120}>
    <div className="pm-note" data-testid="signin-standin">
      <h1>Sign in to join</h1>
      <p>The normal sign-in screen goes here. Your tap on &ldquo;Join the chat&rdquo; is kept, so you land on the card right after.</p>
      <button type="button" data-testid="signin-go" onClick={() => { restartAt('/tonight', { signedIn: true }); join(); }}>Sign in</button>
    </div>
  </Site>
);

const NightsRoute = () => (
  <>
    <NightsOff />
    <MyPicks />
    <SheetHost />
  </>
);

const EmailRoute = () => {
  const s = useScene();
  const plan = s.email === 'plan';
  const place = s.where?.places.find((p) => p.id === s.where?.planId)?.text ?? null;
  return (
    <MeetEmail
      logo={LOGO}
      subject={plan ? `Plan set for tonight: ${place}` : '3 of you want After-party. Where?'}
      kicker={`Party chat \u00b7 ${CITY} \u00b7 tonight`}
      heading={plan ? 'Plan set' : '3 of you want After-party. Where?'}
      firstName="Sam"
      lines={plan
        ? ['3 of you agreed on a place for After-party tonight.', 'Say in the chat what time you will be there.']
        : ['You and 2 others picked After-party for tonight.', 'Add a place in the chat, or tap one to agree. When 3 agree, the plan is set.']}
      place={plan ? place : null}
      button="Open the chat"
      hint="The chat closes at noon tomorrow."
      onButton={() => restartAt(chatPath)}
      onStop={() => restartAt('/stop', { stop: 'ok' })}
    />
  );
};

const StopRoute = () => {
  const s = useScene();
  return <Site gap={120}><StopEmailsPage kind={s.stop} onChat={() => restartAt(chatPath)} onTonight={() => showCase('t-one')} /></Site>;
};

const AdminRoute = () => {
  const a = useScene().admin;
  const [list, setList] = useState(false);
  return (
    <div className="pm-admin">
      {list ? (
        <div className="p-4 max-w-3xl mx-auto text-slate-100 space-y-3">
          <h1 className="text-xl font-bold">Party Chats</h1>
          <button type="button" onClick={() => setList(false)} className="block w-full min-h-[48px] p-3 rounded-lg bg-slate-800 border border-slate-700 text-left text-sm font-semibold">{CITY} &middot; {a.date} &middot; {a.state}</button>
        </div>
      ) : (
        <AdminChatMeetup city={CITY} date={a.date} state={a.state} total={a.total} people={a.people} ideas={a.ideas} places={a.places} messages={a.messages} onRemove={adminRemove} onBack={() => setList(true)} />
      )}
    </div>
  );
};

const Elsewhere = () => {
  const nav = useNavigate();
  return (
    <div className="pm-note" data-testid="elsewhere">
      <h1>Another screen</h1>
      <p>This tap opens a screen that is not part of this drawing. It stays as it is today.</p>
      <button type="button" onClick={() => nav(-1)}>Back</button>
    </div>
  );
};

const Watch = ({ onPath }: { onPath: (p: string) => void }) => {
  const { pathname } = useLocation();
  useEffect(() => { onPath(pathname); }, [pathname, onPath]);
  return null;
};

client.setQueryData(myDancerEditKey(FAKE_USER_ID), makeProfile({ first_name: 'Sam', based_city_id: CITY_LONDON.id, dance_role: 'follower', avatar_url: makeScene('t-one').members[0].avatar_url }));

const App = () => {
  const s = useScene();
  const nonce = useNonce();
  const [path, setPath] = useState(s.route);
  const screen = screenOf(s.id);
  const cases = SCREENS.find(([id]) => id === screen)?.[2] ?? [];
  const phone = path.startsWith('/app/party-chat') || s.sheet !== null;
  useEffect(() => { window.scrollTo(0, 0); }, [nonce]);
  return (
    <div id="pm-app" className={phone ? 'phone' : 'flow'}>
      <nav className="pm-bar" data-demo aria-label="Mockup: pick a screen and a situation">
        <div className="r">{SCREENS.map(([id, label, cs]) => <button key={id} type="button" data-screen={id} aria-pressed={id === screen} onClick={() => showCase(cs[0][0])}>{label}</button>)}</div>
        <div className="r c">{cases.map(([id, label]) => <button key={id} type="button" data-case={id} aria-pressed={id === s.id} onClick={() => showCase(id)}>{label}</button>)}</div>
      </nav>
      <div id="stage">
        <MemoryRouter key={nonce} initialEntries={[s.route]}>
          <Watch onPath={setPath} />
          <CityProvider>
            <SearchProvider>
              <Routes>
                <Route path="/tonight" element={<TonightRoute />} />
                <Route path="/signin" element={<SignInRoute />} />
                <Route path="/stop" element={<StopRoute />} />
                <Route path="/email" element={<EmailRoute />} />
                <Route path="/admin" element={<AdminRoute />} />
                <Route element={<DancerAppShell />}>
                  <Route path="/app/nights" element={<NightsRoute />} />
                  <Route path="/app/party-chat/:chatId" element={<ChatRoute />} />
                </Route>
                <Route path="*" element={<Elsewhere />} />
              </Routes>
            </SearchProvider>
          </CityProvider>
        </MemoryRouter>
      </div>
    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={client}>
    <TooltipProvider>
      <App />
    </TooltipProvider>
  </QueryClientProvider>,
);
