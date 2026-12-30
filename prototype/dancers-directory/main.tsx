// Prototype only. Made-up data; nothing is sent anywhere.
import './stub';
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import '@fontsource-variable/inter';
import '@/index.css';
import { AppChrome } from '@/components/AppChrome';
import { CityProvider } from '@/contexts/CityContext';
import { SearchProvider } from '@/components/search/SearchProvider';
import { AuthProvider } from '@/hooks/useAuth';
import { ListedLine, NotListedCard } from '@/modules/community-page/NotListedCard';
import { DancersScreen, type DancersScreenProps } from './DancersScreen';
import { Extra, type ExtraCase } from './Extra';
import { CARDS, CITIES, DANCERS, OTHERS } from './data';

type Case = { id: string; group: string; label: string } & Partial<DancersScreenProps> & { viewer?: 'out' | 'unfinished' | 'listed' | 'teacher'; extra?: ExtraCase };
const PAGE = 'The page';
const TABS = 'Tabs and name search';
const GATE = 'Signed out taps';
const STATES = 'Loading, errors, few people';
const OTHER = 'Other screens that change';
const CASES: Case[] = [
  { id: 'visitor', group: PAGE, label: 'Visitor' },
  { id: 'unfinished', group: PAGE, label: 'Signed in, profile not finished', viewer: 'unfinished' },
  { id: 'listed', group: PAGE, label: 'Signed in, on the page', viewer: 'listed' },
  { id: 'teacher', group: PAGE, label: 'Signed in teacher or DJ', viewer: 'teacher' },
  { id: 'style', group: TABS, label: 'By style', viewer: 'listed', start: { group: 'style' } },
  { id: 'language', group: TABS, label: 'By language', viewer: 'listed', start: { group: 'language' } },
  { id: 'plans', group: TABS, label: 'By plans', viewer: 'listed', start: { group: 'plans' } },
  { id: 'plans-out', group: TABS, label: 'By plans, visitor', start: { group: 'plans' } },
  { id: 'plans-few', group: TABS, label: 'By plans, too few going', viewer: 'listed', start: { group: 'plans' }, dancers: DANCERS.map((d) => ({ ...d, tonight: false, festival: false })) },
  { id: 'name', group: TABS, label: 'Name search', viewer: 'listed', start: { query: 'ma' } },
  { id: 'see-all', group: TABS, label: 'Long row opened', viewer: 'listed', start: { open: 'roleLeads' }, dancers: DANCERS.map((d) => ({ ...d, role: 'Lead' as const })) },
  { id: 'two', group: TABS, label: 'City with two', viewer: 'listed', city: 'Birmingham', dancers: DANCERS.slice(0, 2).map((d) => ({ ...d, role: null })), festival: null },
  { id: 'no-match', group: TABS, label: 'No name matches', viewer: 'listed', start: { query: 'zzz' } },
  { id: 'gate-tonight', group: GATE, label: 'Out tonight', start: { sheet: 'invite-tonight' } },
  { id: 'gate-fest', group: GATE, label: 'Festival', start: { sheet: 'invite-fest' } },
  { id: 'gate-partner', group: GATE, label: 'Find a dance partner', start: { sheet: 'invite-partner' } },
  { id: 'city-sheet', group: STATES, label: 'City picker', start: { sheet: 'city' } },
  { id: 'loading', group: STATES, label: 'Loading', state: 'loading' },
  { id: 'failed', group: STATES, label: 'Could not load / no signal', state: 'failed' },
  { id: 'empty', group: STATES, label: 'City with nobody', state: 'empty', city: 'Cardiff', dancers: [] },
  { id: 'one', group: STATES, label: 'One dancer', dancers: DANCERS.slice(0, 1), festival: null },
  { id: 'page-today', group: OTHER, label: 'Dancer page today', extra: 'page-today' },
  { id: 'page-after', group: OTHER, label: 'Dancer page after', extra: 'page-after' },
  { id: 'row-can', group: OTHER, label: 'Edit profile, can be seen', extra: 'row-can' },
  { id: 'row-photo', group: OTHER, label: 'Edit profile, no photo', extra: 'row-photo' },
  { id: 'who-photo', group: OTHER, label: 'See who, no photo', extra: 'who-photo' },
];

const params = new URLSearchParams(window.location.search);
const SHOT = params.has('shot');
const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

function App() {
  const [id, setId] = useState(params.get('case') ?? CASES[0].id);
  const at = Math.max(0, CASES.findIndex((k) => k.id === id));
  const c = CASES[at];
  const viewer = c.viewer ?? 'out';
  const mine = viewer === 'unfinished'
    ? <NotListedCard missing={['based_city_id', 'avatar_url']} nameTooShort={false} href="/finish" />
    : viewer === 'listed' ? <ListedLine firstName="Sam" fresh={false} href="/profile" /> : undefined;
  const button = { minHeight: 40, borderRadius: 10, border: '1px solid #555', background: '#1b1b1b', color: '#fff', fontSize: 13, padding: '0 10px' } as const;
  return (
    <>
      {!SHOT && (
        // Drawing controls, not part of the page.
        <div style={{ position: 'fixed', top: 'calc(50% - 20px)', right: 0, zIndex: 9999, display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-end' }}>
          <select aria-label="Case" value={c.id} onChange={(e) => setId(e.target.value)} style={{ ...button, width: 92 }}>
            {[...new Set(CASES.map((k) => k.group))].map((g) => <optgroup key={g} label={g}>{CASES.filter((k) => k.group === g).map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}</optgroup>)}
          </select>
        </div>
      )}
      {c.extra ? <Extra key={c.id} which={c.extra} /> : <DancersScreen
        key={c.id}
        state={c.state ?? 'ok'}
        city={c.city ?? 'London'}
        cities={CITIES}
        dancers={c.dancers ?? DANCERS}
        others={OTHERS}
        festival={c.festival === undefined ? 'ABCD' : c.festival}
        signedIn={viewer !== 'out'}
        mine={mine}
        cards={CARDS}
        joinHref="/join"
        partnerHref="/tonight?see=who"
        inviteUrl="https://bachatacalendar.co.uk/join"
        counts={{ tonight: DANCERS.filter((d) => d.tonight).length, festival: DANCERS.filter((d) => d.festival).length }}
        start={c.start}
        onPickCity={() => {}}
        onRetry={() => {}}
      />}
    </>
  );
}

(window as unknown as { __cases: string[] }).__cases = CASES.map((k) => k.id);
createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={client}>
    <MemoryRouter initialEntries={['/dancers']}>
      <AuthProvider>
        <CityProvider>
          <SearchProvider>
            <AppChrome><App /></AppChrome>
          </SearchProvider>
        </CityProvider>
      </AuthProvider>
    </MemoryRouter>
  </QueryClientProvider>,
);
