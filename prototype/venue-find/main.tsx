// Prototype only: the real organiser screens with made-up data; "Change the place" opens the "Find it by" search.
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '@/index.css';
import '@fontsource-variable/inter';
import Look, { LOOK_KEYS } from './look';
import Batch2, { BATCH2, type Batch2Key } from './batch2';
import './pills.css';
import './onelook.css';

const CASES = [
  BATCH2.find((x) => x.k === 'every')!,
  { ...BATCH2.find((x) => x.k === 'namedet')!, k: 'details' as 'namedet', label: 'Details' },
  BATCH2.find((x) => x.k === 'edit')!,
  BATCH2.find((x) => x.k === 'all')!,
  { k: 'adddate', label: 'Add date' },
  { k: 'new', label: 'New event' },
  ...BATCH2.filter((x) => !['every', 'edit', 'all', 'new'].includes(x.k)),
] as const;

const App = () => {
  const [k, setK] = useState<string>('every');
  return (
    <>
      <div id="kinds" style={{ position: 'fixed', top: 6, right: 6, left: 6, overflowX: 'auto', whiteSpace: 'nowrap', zIndex: 9999, display: 'flex', gap: 4 }}>
        {CASES.map((x) => (
          <button key={x.k} data-k={x.k} onClick={() => {
            setK(x.k); window.scrollTo(0, 0);
          }}
            style={{ flex: 'none', minHeight: 32, padding: '0 8px', borderRadius: 6, border: '1px solid #888', fontSize: 12, background: x.k === k ? '#222' : '#fff', color: x.k === k ? '#fff' : '#222' }}>
            {x.label}
          </button>
        ))}
      </div>
      {/* The mockup's own chip bar sits on this grey strip; the app runs in the box under it, so the bar never covers the app's top bar
          (calendar, Organiser, bell, Switch). The transform keeps the app's fixed bars inside the box; the inner div is the scroller. */}
      <div aria-hidden="true" style={{ position: 'fixed', top: 0, left: 0, right: 0, height: 44, background: '#ececec', zIndex: 9998 }} />
      <div id="app-box" style={{ position: 'fixed', top: 44, left: 0, right: 0, bottom: 0, transform: 'translateZ(0)' }}>
        <div key={k} style={{ height: '100%', overflow: 'auto' }}>
          {LOOK_KEYS.includes(k) ? <Look key={k} go={k} /> : <Batch2 key={k} go={(k === 'details' ? 'namedet' : k === 'adddate' ? 'edit' : k) as Batch2Key} />}
        </div>
      </div>
    </>
  );
};

createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={new QueryClient()}>
    <BrowserRouter><App /></BrowserRouter>
  </QueryClientProvider>,
);
