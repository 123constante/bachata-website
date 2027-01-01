// MOCKUP ONLY (never in the live build): the real pages with made-up data. Nothing is sent to a server.
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import '@fontsource-variable/inter';
import '@/index.css';
import { AppProviders } from '@/App';
import { CityProvider } from '@/contexts/CityContext';
import { SearchProvider } from '@/components/search/SearchProvider';
import { BentoPage } from '@/modules/event-page/bento/BentoPage';
import Organiser from './fake/Organiser';
import { CASES, drawing, isOrganiser, showCase, snapshotOf, useDrawing, type Case } from './data';

// The page parses what the server sends, which spells citySlug as city_slug.
const wire = (v: unknown): unknown =>
  Array.isArray(v) ? v.map(wire)
    : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k.replace(/[A-Z]/g, (c) => '_' + c.toLowerCase()), wire(x)]))
    : v;

const realFetch = window.fetch.bind(window);
window.fetch = async (input, init) => {
  const url = String(input instanceof Request ? input.url : input);
  if (!url.includes('mockup.invalid')) return realFetch(input, init);
  const body = url.includes('/rpc/event_view_p5') ? wire(snapshotOf(drawing())) : url.includes('/rpc/') ? null : [];
  return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });
};

// One screen at a time, picked by the case; a new case is a new page load for the app's own data cache.
function Stage() {
  const s = useDrawing();
  const id = `demo-${s.kind}-${s.rev}`;
  return isOrganiser(s.kind) ? <Organiser /> : <BentoPage key={id} eventId={id} />;
}

function Elsewhere() {
  const { pathname } = useLocation();
  return <p style={{ padding: 24, textAlign: 'center' }}>This tap opens {pathname} on the live site.</p>;
}

function Picker() {
  const { kind } = useDrawing();
  const navigate = useNavigate();
  return (
    <select
      value={kind}
      onChange={(e) => { showCase(e.target.value as Case); navigate('/'); scrollTo(0, 0); }}
      aria-label="Which case to show"
      style={{ position: 'fixed', top: 2, left: '50%', transform: 'translateX(-50%)', zIndex: 9999, maxWidth: 'calc(100vw - 110px)', font: '12px sans-serif', padding: 4, background: '#fff', color: '#111', border: '2px solid #FFA600', borderRadius: 8 }}
    >
      {Object.entries(CASES).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
    </select>
  );
}

// The case picker sits above the app, so full-page screens start under it.
const gap = document.createElement('style');
gap.textContent = '.ev2-sheet.cb-page { top: 34px; }';
document.head.append(gap);

createRoot(document.getElementById('root')!).render(
  <AppProviders>
    <MemoryRouter initialEntries={['/']}>
      <CityProvider>
        <SearchProvider>
          <Routes>
            <Route path="/" element={<Stage />} />
            <Route path="*" element={<Elsewhere />} />
          </Routes>
        </SearchProvider>
      </CityProvider>
      <Picker />
    </MemoryRouter>
  </AppProviders>,
);
