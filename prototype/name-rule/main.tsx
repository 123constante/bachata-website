// Prototype only. Made-up data; nothing is sent anywhere.
import { scene } from './stub';
import { useEffect, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Link, MemoryRouter, useLocation } from 'react-router-dom';
import '@fontsource-variable/inter';
import '@/index.css';
import { AppChrome } from '@/components/AppChrome';
import GlobalLayout from '@/components/layout/GlobalLayout';
import { CityProvider } from '@/contexts/CityContext';
import { SearchProvider } from '@/components/search/SearchProvider';
import { AuthProvider } from '@/hooks/useAuth';
import CommunityPage from '@/modules/community-page/CommunityPage';
import { Dancer4Flow } from '@/modules/organiser/home/onboarding/dancer4/Dancer4Flow';
import type { ProfileCompletion, ProfileField } from '@/lib/profileCompletion';
import { LONG_NAME, RAFFLE_NIGHT, VIEWERS, type Viewer } from './data';
import { FirstNameField } from './FirstNameField';
import { firstNameProblem } from './firstNameRule';
import { Keyboard, KEYBOARD_HEIGHT } from './Keyboard';
import { PosterNameScreen } from './PosterNameScreen';
import { RaffleNameStep } from './RaffleNameStep';
import './nameStep.css';

type Case = {
  id: string; group: string; label: string; screen: 'poster' | 'finish' | 'dancers' | 'raffle' | 'white';
  typed?: string; savedName?: string; missing?: ProfileField[]; tap?: boolean; failSave?: boolean; keyboard?: boolean; step?: 'name' | 'city';
  viewer?: Viewer; today?: boolean;
};
const ALL: ProfileField[] = ['first_name', 'based_city_id', 'dance_role', 'avatar_url'];
const NEW = 'New dancer: question 2 of 9';
const BACK = 'Dancer saved as "D"';
const LIST = 'Dancers page';
const OTHER = 'Same field elsewhere';
const CASES: Case[] = [
  { id: 'name-rest', group: NEW, label: 'Arrives, nothing typed', screen: 'poster', typed: '' },
  { id: 'name-1', group: NEW, label: '1 letter', screen: 'poster', typed: 'A', keyboard: true },
  { id: 'name-2', group: NEW, label: '2 letters', screen: 'poster', typed: 'Al', keyboard: true },
  { id: 'name-2-tapped', group: NEW, label: '2 letters, tapped Continue', screen: 'poster', typed: 'Al', tap: true, keyboard: true },
  { id: 'name-dots', group: NEW, label: 'Dots do not count', screen: 'poster', typed: 'J.R.', keyboard: true },
  { id: 'name-ok', group: NEW, label: '3 letters', screen: 'poster', typed: 'Ana', keyboard: true },
  { id: 'name-long', group: NEW, label: 'Too long', screen: 'poster', typed: LONG_NAME, keyboard: true },
  { id: 'name-no-signal', group: NEW, label: 'No signal on save', screen: 'poster', typed: 'Ana', tap: true, failSave: true, keyboard: true },
  { id: 'name-keyboard-down', group: NEW, label: 'Keyboard closed, tapped Continue', screen: 'poster', typed: 'Al', tap: true },
  { id: 'name-next', group: NEW, label: 'Saved: on to the city question', screen: 'poster', step: 'city' },
  { id: 'back-list', group: BACK, label: '1. Sees why they are not listed', screen: 'dancers', viewer: VIEWERS.shortName },
  { id: 'back-name', group: BACK, label: '2. Asked for the full name', screen: 'poster', typed: 'D', savedName: 'D', keyboard: true },
  { id: 'back-name-typed', group: BACK, label: '3. Types it', screen: 'poster', typed: 'Dana', savedName: 'D', keyboard: true },
  { id: 'back-done', group: BACK, label: '4. Back on the page, listed', screen: 'dancers', viewer: VIEWERS.justFixed },
  { id: 'list-visitor', group: LIST, label: 'Visitor, after', screen: 'dancers', viewer: VIEWERS.visitor },
  { id: 'list-two-left', group: LIST, label: 'Signed in, 2 things left', screen: 'dancers', viewer: VIEWERS.twoLeft },
  { id: 'list-today', group: LIST, label: 'Visitor, today (for comparison)', screen: 'dancers', viewer: VIEWERS.visitor, today: true },
  { id: 'raffle-tapped', group: OTHER, label: 'Raffle winner, 2 letters, tapped', screen: 'raffle', typed: 'Al', tap: true, keyboard: true },
  { id: 'raffle-ok', group: OTHER, label: 'Raffle winner, 3 letters', screen: 'raffle', typed: 'Ana', keyboard: true },
  { id: 'white-tapped', group: OTHER, label: 'Organiser adds a person (white)', screen: 'white', typed: 'Al', tap: true },
  { id: 'fallback-dark', group: OTHER, label: 'Old dark question page (rare fallback)', screen: 'finish', typed: 'Al', tap: true, keyboard: true },
];

const params = new URLSearchParams(window.location.search);
const SHOT = params.has('shot');

/** The same wrapper the Finish your profile page draws around the questions; the page title steps back to a small line. */
const FinishScreen = ({ c, onDone }: { c: Case; onDone: () => void }) => (
  <GlobalLayout showSubheader={false} showGradientBg={false}>
    <div className="px-4 pb-24 pt-4">
      <div className="mx-auto w-full max-w-md space-y-3">
        <h1 className="nr-eyebrow">Finish your profile</h1>
        <div className="rounded-xl border border-border bg-card p-3">
          <Dancer4Flow
            missing={c.missing ?? ALL}
            profileId="p1"
            prefill={{ first_name: c.typed || null, city_id: null }}
            refetch={async () => ({ status: 'complete' }) as ProfileCompletion}
            onDone={onDone}
            {...({ savedName: c.savedName ?? null } as object)}
          />
        </div>
        <Link to="/account/settings" className="flex min-h-[44px] items-center justify-center text-[14px] font-semibold text-primary underline underline-offset-2">
          Account settings (sign out or delete account)
        </Link>
      </div>
    </div>
  </GlobalLayout>
);

const RaffleScreen = ({ c }: { c: Case }) => {
  const [name, setName] = useState(c.typed ?? '');
  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', paddingBottom: c.keyboard ? KEYBOARD_HEIGHT : 0, background: '#150a1c' }} data-raffle>
      <RaffleNameStep value={name} onChange={setName} onContinue={() => {}}
        chrome={{ index: 0, total: 3, intro: 'You won. Three quick questions so the organiser knows who to look for.', night: RAFFLE_NIGHT, onBack: () => {}, onBackToPick: () => {} }} />
    </div>
  );
};

/** A sketch of the white dashboard look (organiser, teacher and DJ screens): heading, the field, one big button. */
const WhiteScreen = ({ c }: { c: Case }) => {
  const [name, setName] = useState(c.typed ?? '');
  const [tried, setTried] = useState(false);
  return (
    <div style={{ minHeight: '100vh', background: '#fff', color: '#1c2433', padding: '28px 20px', fontFamily: 'Outfit, Inter, system-ui, sans-serif' }} data-white>
      <form style={{ maxWidth: 420, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 12 }} onSubmit={(e) => { e.preventDefault(); if (firstNameProblem(name)) setTried(true); }}>
        <h1 style={{ margin: 0, fontSize: 24, lineHeight: 1.2, fontWeight: 700 }}>Add a person</h1>
        <p style={{ margin: 0, fontSize: 15, color: '#5b6577' }}>Their first name, as dancers know them.</p>
        <FirstNameField look="light" value={name} tried={tried} onChange={(v) => { setTried(false); setName(v); }} />
        <button type="submit" style={{ height: 52, borderRadius: 12, border: 0, background: '#f0703a', color: '#1c1205', fontSize: 16, fontWeight: 700 }}>Add person</button>
      </form>
    </div>
  );
};

/** A tap on "Finish my profile" in the drawing opens the name step. */
const Follow = ({ onFinish }: { onFinish: () => void }) => {
  const { pathname } = useLocation();
  useEffect(() => { if (pathname === '/finish-profile') onFinish(); }, [pathname]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
};

const Site = ({ path, children, onFinish }: { path: string; children: ReactNode; onFinish?: () => void }) => (
  <QueryClientProvider client={new QueryClient()}>
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider><CityProvider><SearchProvider>
        {onFinish && <Follow onFinish={onFinish} />}
        <AppChrome>{children}</AppChrome>
      </SearchProvider></CityProvider></AuthProvider>
    </MemoryRouter>
  </QueryClientProvider>
);

const App = () => {
  const [id, setId] = useState(params.get('case') ?? CASES[0].id);
  const at = Math.max(0, CASES.findIndex((k) => k.id === id));
  const c = CASES[at];
  scene.viewer = c.viewer ?? VIEWERS.visitor;
  scene.hideUnfinished = !c.today;
  scene.failSave = !!c.failSave;
  scene.danaListed = c.id === 'back-done';

  // "Tapped" cases: the drawing presses the button once, so the answer to a tap is on screen.
  useEffect(() => {
    if (!c.tap) return;
    const t = setTimeout(() => document.querySelector<HTMLButtonElement>('[data-testid="onboarding-continue"], [data-testid="dancer4"] button[type="submit"], [data-raffle] footer button, [data-white] button[type="submit"]')?.click(), 500);
    return () => clearTimeout(t);
  }, [c]);
  // Keyboard up means the box has the cursor, after what is typed.
  useEffect(() => {
    if (!c.keyboard || c.screen !== 'poster') return;
    const t = setTimeout(() => {
      const el = document.querySelector<HTMLInputElement>('[data-testid="first-name-input"]');
      el?.focus({ preventScroll: true });
      el?.setSelectionRange(el.value.length, el.value.length);
    }, 120);
    return () => clearTimeout(t);
  }, [c]);
  useEffect(() => { window.scrollTo(0, 0); }, [id]);

  const groups = [...new Set(CASES.map((k) => k.group))];
  const arrow = { width: 44, height: 44, borderRadius: 10, border: '1px solid #555', background: '#1b1b1b', color: '#fff', fontSize: 18 } as const;
  return (
    <>
      <div key={c.id} style={SHOT ? undefined : { paddingTop: 57 }}>
        {c.screen === 'poster' && (
          <PosterNameScreen typed={c.typed ?? ''} savedName={c.savedName ?? null} step={c.step ?? 'name'} failSave={!!c.failSave}
            onBack={() => {}} onSaved={() => setId(c.savedName ? 'back-done' : 'name-next')} />
        )}
        {c.screen === 'finish' && <Site path="/finish-profile"><FinishScreen c={c} onDone={() => setId(c.savedName ? 'back-done' : 'list-visitor')} /></Site>}
        {c.screen === 'dancers' && <Site path="/dancers" onFinish={() => setId(c.id === 'back-list' ? 'back-name' : 'name-rest')}><CommunityPage /></Site>}
        {c.screen === 'raffle' && <RaffleScreen c={c} />}
        {c.screen === 'white' && <WhiteScreen c={c} />}
      </div>
      {c.keyboard && <Keyboard />}
      {!SHOT && (
        <div style={{ position: 'fixed', left: 0, right: 0, top: 0, zIndex: 9999, background: '#000', borderBottom: '1px solid #555', padding: 6, display: 'flex', gap: 6, alignItems: 'center' }}>
          <button type="button" aria-label="Previous case" style={arrow} onClick={() => setId(CASES[(at + CASES.length - 1) % CASES.length].id)}>&lsaquo;</button>
          <select aria-label="Case" value={c.id} onChange={(e) => setId(e.target.value)} style={{ flex: 1, minWidth: 0, height: 44, borderRadius: 10, border: '1px solid #555', background: '#1b1b1b', color: '#fff', fontSize: 14, padding: '0 8px' }}>
            {groups.map((g) => <optgroup key={g} label={g}>{CASES.filter((k) => k.group === g).map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}</optgroup>)}
          </select>
          <button type="button" aria-label="Next case" style={arrow} onClick={() => setId(CASES[(at + 1) % CASES.length].id)}>&rsaquo;</button>
        </div>
      )}
    </>
  );
};

// The case list, for the screenshot script.
(window as unknown as { __cases: string[] }).__cases = CASES.map((k) => k.id);
createRoot(document.getElementById('root')!).render(<App />);
