import '../party-meetup/stub';
import { Component, useEffect, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import '@fontsource-variable/inter';
import '@/index.css';
import '@/components/tonight/tonight.css';
import '../photo-nudge/fonts.css';
import '../party-meetup/proto.css';
import scriptFont from '@/components/tonight/tonight-script.woff2?inline';
import { TooltipProvider } from '@/components/ui/tooltip';
import { CityProvider } from '@/contexts/CityContext';
import { SearchProvider } from '@/components/search/SearchProvider';
import { GlobalHeader } from '@/components/GlobalHeader';
import { GlobalFooter } from '@/components/layout/GlobalFooter';
import PartnerBox from '@/components/tonight/PartnerBox';
import type { TonightMeet } from '@/components/tonight/meetApi';
import JoinedSheet, { JoinedAfter } from '@/modules/dancer-app/screens/meetup/JoinedSheet';
import WhichParty from '@/modules/dancer-app/screens/meetup/WhichParty';
import MeetCard from '@/modules/dancer-app/screens/meetup/MeetCard';
import { loadGigPosterFonts } from '@/modules/dancer-app/shell/gigPosterFlag';
import { formatKeyDayLabel } from '@/lib/londonDate';
import { client } from '../party-meetup/client';
import { authState } from '../party-meetup/mockAuth';
import { CITY, TODAY } from '../party-meetup/data';
import JoinBox, { isWide } from './JoinBox';
import TonightCard from './TonightCard';
import { CASES, pickIn, type Scene } from './scenes';

const font = document.createElement('style');
font.textContent = `@font-face{font-family:"Tonight Script";src:url(${scriptFont}) format("woff2");font-display:swap}`;
document.head.appendChild(font);

class Safe extends Component<{ children: ReactNode }, { bad: boolean }> {
  state = { bad: false };
  static getDerivedStateFromError() { return { bad: true }; }
  render() { return this.state.bad ? null : this.props.children; }
}

const SAVE_FAILED = 'Couldn\u2019t save. Try again.';
const none = () => {};
const LINE_UP = [['20:00', 'Wild Bachata', 'Dance Station', '20:00 - 01:00'], ['21:00', 'NYE Masquerade Ball', 'BPM Dance Studios', '21:00 - 03:00'], ['22:00', 'Outdoor Party', 'Grant\u2019s Quay Wharf', '22:00 - 00:00']];

/** The Tonight page's own markup around the two boxes, with made-up data. */
const Page = ({ start }: { start: Scene }) => {
  const [s, set] = useState(start);
  const [signin, setSignin] = useState(false);
  const up = (over: Partial<Scene>) => set((x) => ({ ...x, error: null, ...over }));
  authState.signedIn = s.signedIn;
  useEffect(() => { loadGigPosterFonts(); }, []);
  // The phone's Back on "Which party?" returns to the question.
  useEffect(() => {
    if (!s.ask) return;
    window.history.pushState({ ask: true }, '');
    const back = () => up({ ask: false });
    window.addEventListener('popstate', back);
    return () => window.removeEventListener('popstate', back);
  }, [s.ask]);

  const meet = {
    date: TODAY, joined: s.joined, chatOpen: s.joined >= 5 && s.mine === 'open', paused: s.paused, full: false,
    mine: { state: s.banned ? 'banned' : s.mine, chatId: s.mine === 'none' ? null : 'demo', otherCity: !!s.otherCity, otherCityName: s.otherCity ?? null, lastNightChatId: null },
    partner: { count: 4, meLooking: false, faces: [] }, needsPhoto: false,
  } as TonightMeet;
  const join = () => {
    if (!s.signedIn) return setSignin(true);
    const joined = s.joined + 1;
    up({ joined, mine: joined >= 5 ? 'open' : 'joined', sheet: joined >= 5 });
  };
  const pick = (id: string) => {
    if (s.broken) return set((x) => ({ ...x, error: SAVE_FAILED }));
    if (id === 'party') return up({ ask: true });
    up({ options: pickIn(s.options, s.sharp, id) });
  };
  const card = {
    options: s.options, saving: s.saving, canAddIdea: s.canAddIdea, draft: s.draft, ideaError: s.error, ideaNote: s.note, foot: 'none' as const,
    onDraft: (draft: string) => up({ draft }), onPick: pick,
    onAddIdea: async (text: string) => {
      if (s.broken) { set((x) => ({ ...x, error: SAVE_FAILED })); return false; }
      up({ draft: '', canAddIdea: false, options: [...s.options, { id: 'mine', label: text.slice(0, 40), count: 1, on: true, faces: pickIn([{ id: 'mine', label: '', count: 0, faces: [], on: false }], {}, 'mine')[0].faces }] });
      return true;
    },
    onReport: (id: string) => up({ options: s.options.map((o) => (o.id === id ? { ...o, reported: true } : o)) }),
  };
  const which = s.ask ? {
    city: CITY, parties: s.parties, unsure: s.unsure, goneName: s.goneName, error: s.error, onBack: () => window.history.back(),
    onPick: (id: string | null) => {
      if (s.broken) return set((x) => ({ ...x, error: SAVE_FAILED }));
      const p = s.parties.find((x) => x.id === id);
      up({ ask: false, goneName: null, options: pickIn(s.options, s.sharp, 'party', `Meet at the party: ${p ? p.name : 'not sure yet'}`) });
    },
  } : null;

  if (signin) {
    return (
      <div className="pm-note" data-testid="signin-standin" style={{ paddingTop: 120 }}>
        <h1>Sign in to join</h1>
        <p>The normal sign-in screen goes here. Your tap is kept, so you land back on Tonight, joined.</p>
        <button type="button" onClick={() => { setSignin(false); set((x) => ({ ...x, signedIn: true, joined: x.joined + 1, mine: 'joined' })); }}>Sign in</button>
      </div>
    );
  }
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
          <div className={isWide(meet) ? 'duo wide' : 'duo'}>
            <JoinBox
              meet={meet} failed={false} offline={false} busy={null} error={null} onJoin={join} onRetry={none}
              card={<TonightCard status={s.status} onRetry={() => up({ status: 'ready' })} which={which} card={card} />}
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
      {s.sheet && (
        <JoinedSheet dateLine="" joined={s.joined} need={5} chatOpen>
          {s.step !== 'card' ? (
            <JoinedAfter
              title={s.step === 'done' ? 'Got it.' : 'No problem.'}
              line={s.step === 'done' ? 'Now say hello in the chat.' : 'The card stays at the top of the chat.'}
              button="Open the chat" onOk={() => up({ sheet: false })}
            />
          ) : which ? <WhichParty {...which} /> : (
            <MeetCard {...card} foot={s.options.some((o) => o.on) ? 'done' : 'skip'} onDone={() => up({ step: 'done' })} onSkip={() => up({ step: 'skip' })} />
          )}
        </JoinedSheet>
      )}
    </>
  );
};

const App = () => {
  const [[id, n], setCase] = useState<[string, number]>(['in', 0]);
  const scene = (CASES.find(([c]) => c === id) ?? CASES[0])[2];
  useEffect(() => { window.scrollTo(0, 0); }, [n]);
  return (
    <div id="pm-app" className="flow">
      <nav className="pm-bar" data-demo aria-label="Mockup: pick a situation">
        <div className="r c">{CASES.map(([c, label]) => <button key={c} type="button" data-case={c} aria-pressed={c === id} onClick={() => setCase([c, n + 1])}>{label}</button>)}</div>
      </nav>
      <div id="stage">
        <MemoryRouter key={n}>
          <CityProvider>
            <SearchProvider>
              <Page start={scene} />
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
