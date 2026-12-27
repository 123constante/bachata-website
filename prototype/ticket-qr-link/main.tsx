// MOCKUP ONLY (never in the live build): the ticket link page with made-up data, one state per ?case=. Nothing is saved.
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

const name = new URLSearchParams(location.search).get('case') || 'ready';
const [, state] = CASES[name] ?? CASES.ready;
const here = '/t/' + '0'.repeat(64);
const doorsOff = name === 'public-out-doorsoff';
const signIn = flags.signinDoors && !doorsOff
  ? <CardSignInDoor returnTo={here} surface="door_invite" mode="signin" signUpRole={null} onChecking={() => {}} />
  : <Link className="wk-wide wk-door-dark" to={buildSignInHref(here)}>Sign in</Link>;

createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <AuthProvider>
      <TooltipProvider>
        <MemoryRouter initialEntries={[here]}>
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
      onChange={(e) => { location.search = '?case=' + e.target.value; }}
      aria-label="Which case to show"
      style={{ position: 'fixed', bottom: 4, left: '50%', transform: 'translateX(-50%)', zIndex: 9999, maxWidth: 'calc(100vw - 16px)', font: '12px sans-serif', padding: 4, background: '#fff', color: '#111', border: '2px solid #FFA600', borderRadius: 8 }}
    >
      {Object.entries(CASES).map(([k, [label]]) => <option key={k} value={k}>{label}</option>)}
    </select>
  </QueryClientProvider>,
);
