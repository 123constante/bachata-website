// DRAWING ONLY (never in the live build): the new Venues screen with made-up data, inside the real site header
// and footer. Nothing is sent to a server. This file is the wiring; the screen file only shows what it is given.
import './stub';
import { useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '@fontsource-variable/inter';
import '@/index.css';
import { GlobalHeader } from '@/components/GlobalHeader';
import { GlobalFooter } from '@/components/layout/GlobalFooter';
import { CityProvider } from '@/contexts/CityContext';
import { SearchProvider } from '@/components/search/SearchProvider';
import { AuthProvider } from '@/hooks/useAuth';
import ListingRequestForm from '@/components/ListingRequestForm';
import { VenuesScreen, type VenuesScreenProps } from '@/modules/venues-list/VenuesScreen';
import { CARDS, LINKS, LONDON, MANCHESTER, TODAY, TODAY_WITH_TONIGHT } from './data';

const CASES = {
  ok: 'London', tonight: 'Events tonight', loading: 'Loading', failed: 'Could not load', empty: 'London, no venues',
  soon: 'City with no venues', city: 'Another city',
} as const;
type Case = keyof typeof CASES;

/** Every tap that would leave the page lands here and says where it goes. */
function Elsewhere({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  if (pathname === '/venues') return <>{children}</>;
  return (
    <div style={{ padding: '40px 16px', textAlign: 'center', background: '#1a1b25', color: '#fff', fontSize: 15 }}>
      <p>This tap opens {pathname} on the live site.</p>
      <button type="button" onClick={() => navigate(-1)} style={{ marginTop: 16, minHeight: 44, padding: '0 16px', borderRadius: 999, background: '#8B6BFD', color: '#0E0826', fontWeight: 800 }}>Back to venues</button>
    </div>
  );
}

const asked = new URLSearchParams(location.search);

function App() {
  const [kind, setKind] = useState<Case>(() => (asked.get('case') as Case) || 'ok');
  const london = kind !== 'soon' && kind !== 'city';
  const city = london ? 'London' : kind === 'soon' ? 'Bristol' : 'Manchester';
  const props: VenuesScreenProps = {
    state: kind === 'loading' || kind === 'failed' ? kind : kind === 'empty' || kind === 'soon' ? 'empty' : 'ok',
    city,
    isLondon: london,
    today: kind === 'tonight' ? TODAY_WITH_TONIGHT : TODAY,
    venues: kind === 'city' ? MANCHESTER : kind === 'empty' || kind === 'soon' ? [] : LONDON,
    tonightHref: london ? '/tonight' : `/city/${city.toLowerCase()}-gb/tonight`,
    cards: CARDS,
    links: LINKS,
    listingForm: <ListingRequestForm section="venue_detail" />,
    onRetry: () => setKind('ok'),
  };
  return (
    <>
      <AuthProvider><CityProvider><SearchProvider>
        <GlobalHeader />
        <div className="h-[var(--app-header-h,60px)] shrink-0" aria-hidden="true" />
        <main id="main-content" className="overflow-x-clip">
          <Elsewhere key={kind}><VenuesScreen {...props} /></Elsewhere>
        </main>
        <GlobalFooter />
      </SearchProvider></CityProvider></AuthProvider>
      {/* The drawing's own picker, under the footer so the screen above reads as the live page would. */}
      <div id="case-picker" style={{ display: 'flex', flexWrap: 'wrap', gap: 6, padding: 8, background: '#fff' }}>
        {(Object.keys(CASES) as Case[]).map((k) => (
          <button key={k} type="button" aria-pressed={k === kind} onClick={() => { setKind(k); window.scrollTo(0, 0); }}
            style={{ minHeight: 36, padding: '0 12px', borderRadius: 999, border: '1px solid #111', background: k === kind ? '#111' : '#fff', color: k === kind ? '#fff' : '#111', fontWeight: 700, fontSize: 12 }}>{CASES[k]}</button>
        ))}
      </div>
    </>
  );
}

const start = `/venues${['area', 'date'].some((k) => asked.has(k)) ? `?${new URLSearchParams([...asked].filter(([k]) => k !== 'case'))}` : ''}`;
createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={[start]}><App /></MemoryRouter></QueryClientProvider>,
);
