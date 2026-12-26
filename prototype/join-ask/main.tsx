// MOCKUP ONLY (never in the live build): the real app as a signed-out visitor, made-up data.
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import '@/index.css';
import { AppProviders } from '@/App';
import { AnimatedRoutes } from '@/components/AnimatedRoutes';
import { AppChrome } from '@/components/AppChrome';
import { SearchProvider } from '@/components/search/SearchProvider';
import { CityProvider } from '@/contexts/CityContext';
import Index from '@/pages/Index';
import Classes from '@/pages/Classes';
import Parties from '@/pages/Parties';
import BachataWeekday from '@/pages/seo/BachataWeekday';
import { JOIN_ASK_STORAGE_KEY } from '@/lib/joinAsk';
import { pickVariant } from './VariantCard';
import { VARIANTS } from './variants';

// nothing leaves the page: every read gets an empty answer
window.fetch = async () => new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } });

const TODAY = new Date().toISOString().slice(0, 10);
const PAGES = [['home', 'Home', '/'], ['classes', 'Classes', '/classes'], ['parties', 'Parties', '/parties'], ['monday', 'Monday', '/bachata-london-monday']] as const;
const INK = '#1d1a17';

const btn = (on: boolean): React.CSSProperties => ({ minHeight: 44, minWidth: 44, padding: '0 10px', borderRadius: 10, border: '1px solid #8a8178', background: on ? INK : '#fff', color: on ? '#fff' : INK, fontSize: 14, fontWeight: 600, textAlign: 'left' });

function App() {
  const [path, setPath] = useState<string>('/');
  const [v, setV] = useState(0);
  const [run, setRun] = useState(0);
  const [open, setOpen] = useState(false);
  const again = () => {
    try { window.localStorage.removeItem(JOIN_ASK_STORAGE_KEY); } catch { /* sandbox */ }
    setRun((n) => n + 1);
  };
  // Swap the design in place; only reload the page when the card was closed.
  const choose = (i: number) => {
    const next = (i + VARIANTS.length) % VARIANTS.length;
    pickVariant(next);
    setV(next);
    setOpen(false);
    if (!document.querySelector('[data-testid=join-ask]')) again();
  };
  return (
    <>
      <MemoryRouter key={run} initialEntries={[path]}>
        <CityProvider>
          <SearchProvider>
            <AppChrome>
              <Routes>
                <Route path="/" element={<Index todayKey={TODAY} />} />
                <Route path="/classes" element={<Classes serverTodayKey={TODAY} />} />
                <Route path="/parties" element={<Parties serverTodayKey={TODAY} />} />
                <Route path="/bachata-london-monday" element={<BachataWeekday serverTodayKey={TODAY} />} />
                <Route path="*" element={<AnimatedRoutes />} />
              </Routes>
            </AppChrome>
          </SearchProvider>
        </CityProvider>
      </MemoryRouter>
      <div style={{ height: 64 }} />
      <div id="pick" style={{ position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 2000, background: '#e9e6e2', color: INK, boxShadow: '0 -4px 18px rgba(0,0,0,.4)', fontFamily: 'system-ui, sans-serif' }}>
        {open && (
          <div style={{ padding: '10px 8px 0', maxHeight: '70vh', overflowY: 'auto' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
              {VARIANTS.map(([name], i) => (
                <button key={name} type="button" data-k={`v${i + 1}`} onClick={() => choose(i)} style={btn(i === v)}>{i + 1}. {name}</button>
              ))}
            </div>
            <div style={{ fontSize: 12, margin: '10px 2px 4px' }}>Page (lists are empty: made-up data)</div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {PAGES.map(([k, label, to]) => (
                <button key={k} type="button" data-k={k} onClick={() => { setPath(to); setOpen(false); again(); }} style={btn(path === to)}>{label}</button>
              ))}
            </div>
          </div>
        )}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: 8 }}>
          <button type="button" data-k="prev" aria-label="Previous design" onClick={() => choose(v - 1)} style={{ ...btn(false), fontSize: 20, textAlign: 'center' }}>&lsaquo;</button>
          <button type="button" data-k="menu" onClick={() => setOpen((o) => !o)} style={{ ...btn(open), flex: 1, minWidth: 0, lineHeight: '16px', textAlign: 'center' }}>
            <span style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>Design {v + 1} of {VARIANTS.length}: {VARIANTS[v][0]}</span>
            <span style={{ display: 'block', fontSize: 11, fontWeight: 400, opacity: 0.75 }}>Mockup &middot; made-up data &middot; tap for all</span>
          </button>
          <button type="button" data-k="next" aria-label="Next design" onClick={() => choose(v + 1)} style={{ ...btn(false), fontSize: 20, textAlign: 'center' }}>&rsaquo;</button>
        </div>
      </div>
    </>
  );
}

createRoot(document.getElementById('root')!).render(
  <AppProviders><App /></AppProviders>,
);
