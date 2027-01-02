import '../party-meetup/stub';
import { Component, useEffect, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import '@fontsource-variable/inter';
import '@/index.css';
import '@/modules/dancer-app/theme/dancer.css';
import '@/components/tonight/tonight.css';
import '../photo-nudge/fonts.css';
import '../party-meetup/proto.css';
import './proto.css';
import scriptFont from '@/components/tonight/tonight-script.woff2?inline';
import { TooltipProvider } from '@/components/ui/tooltip';
import { CityProvider } from '@/contexts/CityContext';
import { SearchProvider } from '@/components/search/SearchProvider';
import { GlobalHeader } from '@/components/GlobalHeader';
import { GlobalFooter } from '@/components/layout/GlobalFooter';
import PartnerBox from '@/components/tonight/PartnerBox';
import type { TonightMeet } from '@/components/tonight/meetApi';
import { DancerAppShell } from '@/modules/dancer-app/shell/DancerAppShell';
import { NightsOff } from '@/modules/dancer-app/screens/nights/NightsOff';
import PartyWeekPicker from '@/modules/dancer-app/screens/nights/PartyWeekPicker';
import { myDancerEditKey } from '@/modules/dancer-app/api/useMyDancerEdit';
import { FAKE_USER_ID, CITY_LONDON, makeProfile } from '@/modules/dancer-app/api/fixtures';
import { loadGigPosterFonts } from '@/modules/dancer-app/shell/gigPosterFlag';
import { formatKeyDayLabel } from '@/lib/londonDate';
import { client } from '../party-meetup/client';
import { CITY, NEED, TODAY, YOU } from '../party-meetup/data';
import JoinBox from './JoinBox';
import MeetAsk from './MeetAsk';
import { FifthSheet, PhoneBack, PopHost, useCanAsk, usePicked } from './hosts';
import { SCREENS } from './scenes';
import { join, openPop, set, showCase, useCaseId, useNonce, useScene } from './store';

const font = document.createElement('style');
font.textContent = `@font-face{font-family:"Tonight Script";src:url(${scriptFont}) format("woff2");font-display:swap}`;
document.head.appendChild(font);

class Safe extends Component<{ children: ReactNode }, { bad: boolean }> {
  state = { bad: false };
  static getDerivedStateFromError() { return { bad: true }; }
  render() { return this.state.bad ? null : this.props.children; }
}

const none = () => {};
const LINE_UP = [['20:00', 'Wild Bachata', 'Dance Station', '20:00 - 01:00'], ['21:00', 'NYE Masquerade Ball', 'BPM Dance Studios', '21:00 - 03:00'], ['22:00', 'Outdoor Party', 'Grant\u2019s Quay Wharf', '22:00 - 00:00']];

/** The Tonight page's own markup around the two boxes, with made-up data. */
const TonightRoute = () => {
  const s = useScene();
  const nav = useNavigate();
  const picked = usePicked();
  const can = useCanAsk();
  useEffect(() => { loadGigPosterFonts(); }, []);
  const meet = {
    date: TODAY, joined: s.joined, chatOpen: s.joined >= NEED && s.mine === 'open', paused: s.paused, full: false,
    mine: { state: s.banned ? 'banned' : s.mine, chatId: s.mine === 'none' ? null : 'demo', otherCity: !!s.otherCity, otherCityName: s.otherCity ?? null, lastNightChatId: null },
    partner: { count: 4, meLooking: false, faces: [] }, needsPhoto: false,
  } as TonightMeet;
  return (
    <>
      <Safe><GlobalHeader /></Safe>
      <div style={{ height: 'var(--app-header-h,60px)' }} />
      <div className="tn-ground" aria-hidden="true" />
      <div className="tn">
        <div className="hero">
          <h1>Tonight</h1>
          <p>{formatKeyDayLabel(TODAY)} &middot; {CITY}</p>
        </div>
        <div className="wrap">
          <div className="duo">
            <JoinBox
              meet={meet} failed={false} offline={false} busy={null} error={s.joinError} onRetry={none}
              onJoin={() => (s.signedIn ? join() : nav('/signin'))}
              ask={can ? <MeetAsk look="box" picked={picked} onOpen={openPop} /> : null}
            />
            <PartnerBox partner={meet.partner} city={CITY} onSeeWho={none} onSayLooking={none} />
          </div>
          <section aria-labelledby="tonight-line-up">
            <h2 id="tonight-line-up" className="evh">Tonight&rsquo;s line-up</h2>
            <div className="evs">
              {LINE_UP.map(([time, name, where, from]) => (
                <div className="ev" key={name}>
                  <span className="t0">{time}</span>
                  <div className="bd"><h3>{name}</h3><p className="vn">{where}</p><p className="tm pa"><b>Party</b><span>{from}</span></p></div>
                  <span className="th" aria-hidden="true" />
                </div>
              ))}
            </div>
          </section>
          <p className="intro">What&rsquo;s on for bachata dancers in {CITY} tonight - socials, classes, warm-ups and after-parties happening in the next few hours.</p>
        </div>
      </div>
      <Safe><GlobalFooter /></Safe>
    </>
  );
};

/** Stand-in for the real sign-in screen, which this drawing does not change. */
const SignInRoute = () => {
  const nav = useNavigate();
  return (
    <div className="pm-note" data-testid="signin-standin" style={{ paddingTop: 120 }}>
      <h1>Sign in to join</h1>
      <p>The normal sign-in screen goes here. Your tap on &ldquo;Join the chat&rdquo; is kept, so you land back on Tonight, joined, with the pop-up up.</p>
      <button type="button" data-testid="signin-go" onClick={() => { set({ signedIn: true }); join(); nav('/tonight'); }}>Sign in</button>
    </div>
  );
};

/** The Home page's chat row on its own: the rest of Home is not part of this drawing. */
const HomeRowRoute = () => (
  <div className="pm-home">
    <p className="pm-cap" data-demo>Home page: only this row is drawn. The rest of Home stays as it is today.</p>
    <PartyWeekPicker where="home" />
  </div>
);

const Elsewhere = () => {
  const nav = useNavigate();
  return (
    <div className="pm-note" data-testid="elsewhere" style={{ paddingTop: 120 }}>
      <h1>The chat</h1>
      <p>This tap opens the party chat, which this drawing does not change.</p>
      <button type="button" onClick={() => nav(-1)}>Back</button>
    </div>
  );
};

/** The pop-ups sit outside the pages, so one copy serves Tonight, Nights and Home. */
const Pops = () => {
  const nav = useNavigate();
  return (
    <>
      <PopHost onOpenChat={() => { set({ pop: false }); nav('/chat'); }} />
      <FifthSheet />
    </>
  );
};

client.setQueryData(myDancerEditKey(FAKE_USER_ID), makeProfile({ first_name: 'Sam', based_city_id: CITY_LONDON.id, dance_role: 'follower', avatar_url: YOU.photo ?? null }));

const App = () => {
  const s = useScene();
  const id = useCaseId();
  const nonce = useNonce();
  const screen = SCREENS.find(([, , cs]) => cs.some(([c]) => c === id)) ?? SCREENS[0];
  useEffect(() => { window.scrollTo(0, 0); }, [nonce]);
  return (
    <div id="pm-app" className="flow">
      <nav className="pm-bar" data-demo aria-label="Mockup: pick a screen and a situation">
        <div className="r">{SCREENS.map(([sid, label, cs]) => <button key={sid} type="button" data-screen={sid} aria-pressed={sid === screen[0]} onClick={() => showCase(cs[0][0])}>{label}</button>)}</div>
        <div className="r c">
          {screen[2].map(([c, label]) => <button key={c} type="button" data-case={c} aria-pressed={c === id} onClick={() => showCase(c)}>{label}</button>)}
          <button type="button" className="bk" data-testid="demo-back" title="Stands in for the phone's own Back button" onClick={() => window.history.back()}>&larr; Phone Back</button>
        </div>
      </nav>
      <PhoneBack />
      <div id="stage">
        <MemoryRouter key={nonce} initialEntries={[s.route]}>
          <CityProvider>
            <SearchProvider>
              <Routes>
                <Route path="/tonight" element={<TonightRoute />} />
                <Route path="/signin" element={<SignInRoute />} />
                <Route element={<DancerAppShell />}>
                  <Route path="/app/nights" element={<NightsOff />} />
                  <Route path="/app/home-row" element={<HomeRowRoute />} />
                </Route>
                <Route path="*" element={<Elsewhere />} />
              </Routes>
              <Pops />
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
