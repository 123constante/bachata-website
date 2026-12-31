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
import { ChatRoute, MyPicks, PhoneBack, SheetHost } from './hosts';
import PartyWeekPicker from './PartyWeekPicker';
import { LOGO } from './logo';
import { client } from './client';
import { CHAT_ID, CITY, NEED, SCREENS, TODAY, adminReports, adminRows, makeScene, screenOf } from './data';
import { adminAnnounce, adminBan, adminDismiss, adminMore, adminOlder, adminOpenChat, adminRemove, adminSet, adminUnban, chatPath, join, restartAt, showCase, useNonce, useScene } from './store';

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
    partner: { count: s.id === 't-none' ? 0 : 4, meLooking: false, faces: [] }, needsPhoto: false,
  } as TonightMeet;
  return (
    <Site>
      <TonightView dayLabel={formatKeyDayLabel(TODAY) ?? ''} city={CITY} meet={meet} onJoin={() => { if (s.signedIn) join(); else nav('/signin'); }} onSeeWho={() => nav('/elsewhere')} onSayLooking={() => nav('/elsewhere')}>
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
  // The "3 want this" email goes to everyone in the chat, so it has words for a person who picked something else or nothing.
  const other = s.email === 'other';
  const place = s.where?.places.find((p) => p.id === s.where?.planId)?.text ?? null;
  return (
    <MeetEmail
      logo={LOGO}
      subject={plan ? `Plan set for tonight: ${place}` : other ? '3 in your chat want After-party. Where?' : '3 of you want After-party. Where?'}
      kicker={`Party chat \u00b7 ${CITY} \u00b7 tonight`}
      heading={plan ? 'Plan set' : other ? '3 in your chat want After-party. Where?' : '3 of you want After-party. Where?'}
      firstName="Sam"
      lines={plan
        ? ['3 of you agreed on a place for After-party tonight.', 'Say in the chat what time you will be there.']
        : other ? ['3 people in tonight\u2019s chat picked After-party. You have not picked it.', 'Want to come? Open the chat to pick it too and help choose the place. When 3 agree on a place, the plan is set.']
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
  const c = a.chats.find((x) => x.id === a.openId) ?? a.chats[0];
  return (
    <div className="pm-admin">
      <AdminChatMeetup
        view={a.view} tab={a.tab} filterDate={a.filterDate} openOnly={a.openOnly} chats={adminRows(a)} reports={a.loading ? [] : adminReports(a)}
        error={a.error} toast={a.toast} unbanResult={a.unbanResult}
        city={c.city} date={c.date} state={c.state} total={c.total} people={c.people} ideas={c.ideas} places={c.places} messages={c.messages} hasOlder={c.older.length > 0}
        onTab={(tab) => adminSet({ tab })} onFilterDate={(filterDate) => adminSet({ filterDate })} onOpenOnly={(openOnly) => adminSet({ openOnly })}
        onOpenChat={adminOpenChat} onBack={() => adminSet({ view: 'list' })} onUnban={adminUnban} onRemove={adminRemove} onBan={adminBan} onDismiss={adminDismiss}
        onLoadOlder={adminOlder} onLoadMore={adminMore} onAnnounce={adminAnnounce}
      />
    </div>
  );
};

/** The Home page's chat row on its own: the rest of Home is not part of this drawing. */
const HomeRowRoute = () => (
  <>
    <div className="pm-home">
      <p className="pm-cap" data-demo>Home page: only this row is drawn. The rest of Home stays as it is today.</p>
      <PartyWeekPicker where="home" />
    </div>
    <MyPicks />
    <SheetHost />
  </>
);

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
        <div className="r c">
          {cases.map(([id, label]) => <button key={id} type="button" data-case={id} aria-pressed={id === s.id} onClick={() => showCase(id)}>{label}</button>)}
          <button type="button" className="bk" data-testid="demo-back" title="Stands in for the phone's own Back button" onClick={() => window.history.back()}>&larr; Phone Back</button>
        </div>
      </nav>
      <PhoneBack />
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
                  <Route path="/app/home-row" element={<HomeRowRoute />} />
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
