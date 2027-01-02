// Drawing only. ?case=new|kept|out|today, ?bare=1 hides the case picker.
import './stub';
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import '@fontsource-variable/inter';
import '@/index.css';
import '@/modules/dancer-app/theme/dancer.css';
import { AppChrome } from '@/components/AppChrome';
import { TooltipProvider } from '@/components/ui/tooltip';
import { CityProvider } from '@/contexts/CityContext';
import { SearchProvider } from '@/components/search/SearchProvider';
import StatusScreen from '@/modules/raffle-win/screens/StatusScreen';
import NewerWinScreen from './screens/NewerWinScreen';

const CASES = [['new', 'Old link, signed in'], ['kept', 'No open nights'], ['out', 'Old link, signed out'], ['today', 'Today (unchanged)']] as const;
type Case = (typeof CASES)[number][0];
const q = new URLSearchParams(location.search);
const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });

const signed = (k: string) => { (window as { __signedOut?: boolean }).__signedOut = k === 'out'; };
signed(q.get('case') ?? 'new');

const App = () => {
  const [kase, setKase] = useState<Case>((q.get('case') as Case) || 'new');
  const [note, setNote] = useState('');
  const pick = (k: Case) => { signed(k); setNote(''); setKase(k); };
  return (
    <>
      {q.get('bare') ? null : (
        <div style={{ position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 100, display: 'flex', gap: 6, overflowX: 'auto', whiteSpace: 'nowrap', padding: 8, background: '#111' }}>
          {CASES.map(([k, t]) => <button key={k} type="button" data-case={k} onClick={() => pick(k)} style={{ flex: 'none', font: '600 13px system-ui', padding: '8px 10px', borderRadius: 12, border: '1px solid #666', background: kase === k ? '#f2b544' : '#222', color: kase === k ? '#000' : '#eee' }}>{t}</button>)}
          {note && <span style={{ font: '600 13px system-ui', color: '#fff', alignSelf: 'center' }}>{note}</span>}
        </div>
      )}
      <MemoryRouter key={kase} initialEntries={['/raffle/win/drawing']}>
        <AppChrome>
          {kase === 'today'
            ? <StatusScreen kind="cancel" />
            : <NewerWinScreen kind={kase} onAction={() => setNote(kase === 'out' ? 'Opens sign-in' : 'Opens the new link')} />}
        </AppChrome>
      </MemoryRouter>
    </>
  );
};
createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={client}><TooltipProvider><CityProvider><SearchProvider><App /></SearchProvider></CityProvider></TooltipProvider></QueryClientProvider>,
);
