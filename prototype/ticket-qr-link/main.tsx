// MOCKUP ONLY (never in the live build): the ticket link page with made-up data, one state per ?case=. Nothing is saved.
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Link } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '@fontsource-variable/inter';
import '@/index.css';
import { AppChrome } from '@/components/AppChrome';
import { CardSignInDoor } from '@/components/auth/CardSignInDoor';
import { AuthProvider } from '@/hooks/useAuth';
import { CityProvider } from '@/contexts/CityContext';
import { SearchProvider } from '@/components/search/SearchProvider';
import { TooltipProvider } from '@/components/ui/tooltip';
import { flags } from '@/lib/featureFlags';
import { buildSignInHref } from '@/lib/authRouting';
import { TicketLinkView } from '@/modules/ticket-link/TicketLinkView';
import { TicketLinkBar } from '@/modules/ticket-link/TicketLinkBar';
import { CASES } from './data';

const query = new URLSearchParams(location.search);
const first = query.get('case') || 'ready';
const here = '/t/' + '0'.repeat(64);
const pick = { font: '12px sans-serif', padding: 4, background: '#fff', color: '#111', border: '2px solid #FFA600', borderRadius: 8, minWidth: 0 } as const;

// The case is picked in React state: the published page cannot change its own address query.
// Default (owner click 2026-12-27): the slim logo bar and no site footer, as every page without the site header is drawn in the app.
// "Full site header" (?head=full) keeps the old look, with the site header, section row and footer, to compare.
function Drawing() {
  const [name, setName] = useState(first);
  const [full, setFull] = useState(query.get('head') === 'full');
  const [, state] = CASES[name] ?? CASES.ready;
  const signIn = flags.signinDoors && name !== 'public-out-doorsoff'
    ? <CardSignInDoor returnTo={here} surface="door_invite" mode="signin" signUpRole={null} onChecking={() => {}} />
    : <Link className="tl-btn tl-btn-main" to={buildSignInHref(here)}>Sign in</Link>;
  const view = <TicketLinkView state={state} signIn={signIn} onCheckIn={() => {}} onRetry={() => {}} onUndo={() => {}} />;
  return (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <AuthProvider>
      <TooltipProvider>
        <MemoryRouter key={name + full} initialEntries={[here]}>
          <CityProvider>
            <SearchProvider>
              {full ? <AppChrome>{view}</AppChrome> : <div style={{ minHeight: '100vh', background: '#fff' }}><TicketLinkBar />{view}</div>}
            </SearchProvider>
          </CityProvider>
        </MemoryRouter>
      </TooltipProvider>
    </AuthProvider>
    <div style={{ position: 'fixed', bottom: 4, left: '50%', transform: 'translateX(-50%)', zIndex: 9999, display: 'flex', gap: 4, maxWidth: 'calc(100vw - 16px)' }}>
      <select value={name} onChange={(e) => setName(e.target.value)} aria-label="Which case to show" style={pick}>
        {Object.entries(CASES).map(([k, [label]]) => <option key={k} value={k}>{label}</option>)}
      </select>
      <select value={full ? '1' : '0'} onChange={(e) => setFull(e.target.value === '1')} aria-label="Slim logo bar or the full site header" style={pick}>
        <option value="0">Logo bar</option>
        <option value="1">Full site header</option>
      </select>
    </div>
  </QueryClientProvider>
  );
}

createRoot(document.getElementById('root')!).render(<Drawing />);
