// MOCKUP ONLY (never in the live build): the real raffle screens with made-up data, one per ?case=. Nothing is saved.
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import '@fontsource-variable/inter';
import '@/index.css';
import '@/modules/organiser/p3/theme/p3.css';
import '@/modules/organiser/p3/r4/r4.css';
import { Toaster } from 'sonner';
import { CityProvider } from '@/contexts/CityContext';
import { AppChrome } from '@/components/AppChrome';
import { AuthProvider } from '@/hooks/useAuth';
import { SearchProvider } from '@/components/search/SearchProvider';
import { TooltipProvider } from '@/components/ui/tooltip';
import { qc, type Case } from './data';
import { CASES as ORGANISER } from './organiser';
import { CASES as BOX } from './dancerBox';
import { CASES as RAFFLES } from './dancerRaffles';

// Journey order: organiser sets it up, dancer enters, wins, cannot come, organiser looks back, admin.
const ALL: Record<string, Case> = { ...ORGANISER.setup, ...BOX, ...RAFFLES, ...ORGANISER.after };
export const NAMES = Object.keys(ALL);
const name = new URLSearchParams(location.search).get('case') ?? '';
const one = ALL[name];

function Index() {
  return (
    <main style={{ padding: 16, maxWidth: 480, margin: '0 auto', fontSize: 16 }} data-testid="drawing-index">
      <h1 style={{ fontSize: 24, fontWeight: 700 }}>Raffle job 3 drawing</h1>
      <p style={{ margin: '8px 0 12px' }}>Every case, in journey order. Names, dates and numbers are made up. Nothing is saved.</p>
      <ol style={{ listStyle: 'none', padding: 0, margin: 0 }}>
        {NAMES.map((n) => <li key={n}><a href={`?case=${n}`} data-case={n} style={{ display: 'flex', alignItems: 'center', minHeight: 44, textDecoration: 'underline' }}>{n}: {ALL[n].label}</a></li>)}
      </ol>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={qc}>
    <AuthProvider>
      <TooltipProvider>
        {/* The real site header and footer, chosen by AppChrome from the screen's own address. */}
        <MemoryRouter initialEntries={[one?.path ?? '/']}>
          <CityProvider>
            <SearchProvider>
              <AppChrome>{one ? one.el() : <Index />}</AppChrome>
              <Toaster />
            </SearchProvider>
          </CityProvider>
        </MemoryRouter>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>,
);
