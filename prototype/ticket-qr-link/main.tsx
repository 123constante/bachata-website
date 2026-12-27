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
import { TicketLinkView } from './views/TicketLinkView';
import { CASES } from './data';

const first = new URLSearchParams(location.search).get('case') || 'ready';
const here = '/t/' + '0'.repeat(64);

// The case is picked in React state: the published page cannot change its own address query.
function Drawing() {
  const [name, setName] = useState(first);
  const [, state] = CASES[name] ?? CASES.ready;
  const signIn = flags.signinDoors && name !== 'public-out-doorsoff'
    ? <CardSignInDoor returnTo={here} surface="door_invite" mode="signin" signUpRole={null} onChecking={() => {}} />
    : <Link className="wk-wide wk-door-dark" to={buildSignInHref(here)}>Sign in</Link>;
  return (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <AuthProvider>
      <TooltipProvider>
        <MemoryRouter key={name} initialEntries={[here]}>
          <CityProvider>
            <SearchProvider>
              <AppChrome>
                <TicketLinkView state={state} signIn={signIn} onCheckIn={() => {}} onRetry={() => {}} />
              </AppChrome>
            </SearchProvider>
          </CityProvider>
        </MemoryRouter>
      </TooltipProvider>
    </AuthProvider>
    <select
      value={name}
      onChange={(e) => setName(e.target.value)}
      aria-label="Which case to show"
      style={{ position: 'fixed', bottom: 4, left: '50%', transform: 'translateX(-50%)', zIndex: 9999, maxWidth: 'calc(100vw - 16px)', font: '12px sans-serif', padding: 4, background: '#fff', color: '#111', border: '2px solid #FFA600', borderRadius: 8 }}
    >
      {Object.entries(CASES).map(([k, [label]]) => <option key={k} value={k}>{label}</option>)}
    </select>
  </QueryClientProvider>
  );
}

createRoot(document.getElementById('root')!).render(<Drawing />);
