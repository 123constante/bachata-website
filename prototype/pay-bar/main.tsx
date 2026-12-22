// Prototype only: the real event page with made-up data, plus the new pay bar.
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import '@/index.css';
import '@fontsource-variable/inter';
import EventPage from '@/pages/EventPage';
import { CityProvider } from '@/contexts/CityContext';
import { PayBar } from './PayBar';
import { state } from './fake';

const CASES = [
  { k: 'door', label: 'Door', pay: 'door', words: 'Tickets available at the door' },
  { k: 'none', label: 'Nothing saved', pay: null, words: 'Tickets available at the door' },
  { k: 'more', label: 'Door + bank', pay: 'door,bank_transfer', words: 'Tickets at the door, or pay by bank transfer' },
  { k: 'free', label: 'Free', pay: 'free', words: 'Free entry' },
  { k: 'sign', label: 'Sign up first', pay: 'door', words: 'Book with the organiser first.' },
  { k: 'tickets', label: 'Sells online', pay: 'ticket_link,door', ticket: 'https://example.com/tickets', words: null },
  { k: 'past', label: 'Past', pay: 'door', past: true, words: null },
];

const App = () => {
  const [k, setK] = useState('door');
  const c = CASES.find((x) => x.k === k)!;
  state.pay = c.pay;
  state.ticket = c.ticket ?? null;
  state.past = !!c.past;
  return (
    <>
      <div id="kinds" style={{ display: 'flex', flexWrap: 'wrap', gap: 4, padding: 6, background: '#fff' }}>
        {CASES.map((x) => (
          <button key={x.k} data-k={x.k} onClick={() => { setK(x.k); window.scrollTo(0, 0); }}
            style={{ minHeight: 36, padding: '0 8px', borderRadius: 6, border: '1px solid #888', fontSize: 12, background: x.k === k ? '#222' : '#fff', color: x.k === k ? '#fff' : '#222' }}>
            {x.label}
          </button>
        ))}
      </div>
      <QueryClientProvider key={k} client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={['/event/friday-social']}>
          <CityProvider>
            <Routes><Route path="*" element={<Routes><Route path="/event/:id" element={<EventPage />} /></Routes>} /></Routes>
          </CityProvider>
        </MemoryRouter>
      </QueryClientProvider>
      <PayBar words={c.words} />
    </>
  );
};

createRoot(document.getElementById('root')!).render(<App />);
