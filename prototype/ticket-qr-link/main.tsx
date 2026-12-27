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

const query = new URLSearchParams(location.search);
const first = query.get('case') || 'ready';
const here = '/t/' + '0'.repeat(64);
const pick = { font: '12px sans-serif', padding: 4, background: '#fff', color: '#111', border: '2px solid #FFA600', borderRadius: 8, minWidth: 0 } as const;

// The case is picked in React state: the published page cannot change its own address query.
// "No site header" is a second look for the owner to compare (?bare=1): the same page as the door screen shows it, with no site header or footer.
function Drawing() {
  const [name, setName] = useState(first);
  const [bare, setBare] = useState(query.get('bare') === '1');
  const [, state] = CASES[name] ?? CASES.ready;
  const signIn = flags.signinDoors && name !== 'public-out-doorsoff'
    ? <CardSignInDoor returnTo={here} surface="door_invite" mode="signin" signUpRole={null} onChecking={() => {}} />
    : <Link className="tl-btn tl-btn-main" to={buildSignInHref(here)}>Sign in</Link>;
  const view = <TicketLinkView state={state} signIn={signIn} onCheckIn={() => {}} onRetry={() => {}} />;
  return (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <AuthProvider>
      <TooltipProvider>
        <MemoryRouter key={name + bare} initialEntries={[here]}>
          <CityProvider>
            <SearchProvider>
              {bare ? <div style={{ minHeight: '100vh', background: '#fff' }}>{view}</div> : <AppChrome>{view}</AppChrome>}
            </SearchProvider>
          </CityProvider>
        </MemoryRouter>
      </TooltipProvider>
    </AuthProvider>
    <div style={{ position: 'fixed', bottom: 4, left: '50%', transform: 'translateX(-50%)', zIndex: 9999, display: 'flex', gap: 4, maxWidth: 'calc(100vw - 16px)' }}>
      <select value={name} onChange={(e) => setName(e.target.value)} aria-label="Which case to show" style={pick}>
        {Object.entries(CASES).map(([k, [label]]) => <option key={k} value={k}>{label}</option>)}
      </select>
      <select value={bare ? '1' : '0'} onChange={(e) => setBare(e.target.value === '1')} aria-label="With or without the site header" style={pick}>
        <option value="0">Site header</option>
        <option value="1">No site header</option>
      </select>
    </div>
  </QueryClientProvider>
  );
}

createRoot(document.getElementById('root')!).render(<Drawing />);
