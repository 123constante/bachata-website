// Prototype only. Made-up data; nothing is sent anywhere.
import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import '@/index.css';
import '@fontsource-variable/inter';
import '@/modules/organiser/p3/theme/p3.css';
import '@/modules/organiser/p3/onboarding/onboarding.css';
import './look.css';
import { Screen, type Answers } from './screens';
import { state } from './fake';

const CASES: [string, string][] = [
  ['door', 'New organiser'], ['match', 'Name already there'], ['managed', 'Name has a manager'], ['mine', 'Email matches'],
  ['pubpage', 'Public page'], ['pubsigned', 'Public page, signed in'], ['sent', 'You sent a link'], ['deadlink', 'Old link'], ['owner', 'Your yes or no'],
];
const EMPTY: Answers = { email: 'you@example.com', name: 'Latin Nights', town: 'Birm', photo: false, event: 'Tuesday Bachata', date: 'Tue 12 Jan', starts: '19:30', ends: '23:00', venue: '', flyer: false, pay: ['Pay at the door'], link: '', price: '\u00a310', who: '' };

// The real claim card moves with router links (sign in): any move away from here opens the email screen.
function OnMove({ then }: { then: () => void }) {
  const { key } = useLocation();
  const first = useRef(key);
  useEffect(() => { if (key !== first.current) then(); }, [key, then]);
  return null;
}

const App = () => {
  const [at, setAt] = useState<{ id: string; dir: 'fwd' | 'back' }>({ id: 'door', dir: 'fwd' });
  const [bad, setBad] = useState(false);
  const [a, setA] = useState(EMPTY);
  const [run, setRun] = useState(0);
  state.codeWrong = bad;
  const go = (id: string, back?: boolean) => { window.scrollTo(0, 0); setAt({ id, dir: back ? 'back' : 'fwd' }); };
  return (
    <>
      <div id="bar">
        <select aria-label="Who is using the phone" value={CASES.some(([k]) => k === at.id) ? at.id : ''} onChange={(e) => { state.asked = false; setRun(run + 1); go(e.target.value); }}>
          <option value="" disabled>Jump to&hellip;</option>
          {CASES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        <button type="button" aria-pressed={bad} onClick={() => setBad(!bad)}>Show mistakes</button>
      </div>
      <QueryClientProvider key={run} client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter>
          <OnMove then={() => go('email')} />
          <Screen key={at.id} id={at.id} p={{ go, dir: at.dir, bad, a, set: (p) => setA((o) => ({ ...o, ...p })) }} />
        </MemoryRouter>
      </QueryClientProvider>
    </>
  );
};

createRoot(document.getElementById('root')!).render(<App />);
