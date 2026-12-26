// MOCKUP ONLY (never in the live build): the real pages with made-up data. Nothing is sent to a server.
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import '@fontsource-variable/inter';
import '@/index.css';
import { AppProviders } from '@/App';
import { CityProvider } from '@/contexts/CityContext';
import { SearchProvider } from '@/components/search/SearchProvider';
import { BentoPage } from '@/modules/event-page/bento/BentoPage';
import SearchResults from '@/pages/SearchResults';
import Classes from './fake/Classes';
import { CASES, kind, snapshot, type Case } from './data';

// The page parses what the server sends, which spells citySlug as city_slug.
const wire = (v: unknown): unknown =>
  Array.isArray(v) ? v.map(wire)
    : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k.replace(/[A-Z]/g, (c) => '_' + c.toLowerCase()), wire(x)]))
    : v;

const realFetch = window.fetch.bind(window);
window.fetch = async (input, init) => {
  const url = String(input instanceof Request ? input.url : input);
  if (!url.includes('mockup.invalid')) return realFetch(input, init);
  const body = url.includes('/rpc/event_view_p5') ? wire(snapshot) : url.includes('/rpc/') ? null : [];
  return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });
};

const start = kind === 'search' ? '/search?q=course' : kind === 'classes' ? '/classes' : '/event/demo-course';

function Elsewhere() {
  const { pathname } = useLocation();
  return <p style={{ padding: 24, textAlign: 'center' }}>This tap opens {pathname} on the live site.</p>;
}

function Picker() {
  return (
    <select
      value={kind}
      onChange={(e) => { location.hash = `case=${e.target.value as Case}`; location.reload(); }}
      aria-label="Which case to show"
      style={{ position: 'fixed', top: 2, left: '50%', transform: 'translateX(-50%)', zIndex: 9999, font: '12px sans-serif', padding: 4, background: '#fff', color: '#111', border: '2px solid #FFA600', borderRadius: 8 }}
    >
      {Object.entries(CASES).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
    </select>
  );
}

createRoot(document.getElementById('root')!).render(
  <AppProviders>
    <MemoryRouter initialEntries={[start]}>
      <CityProvider>
        <SearchProvider>
          <Routes>
            <Route path="/event/demo-course" element={<BentoPage eventId="demo-course" />} />
            <Route path="/search" element={<SearchResults />} />
            <Route path="/classes" element={<Classes />} />
            <Route path="*" element={<Elsewhere />} />
          </Routes>
        </SearchProvider>
      </CityProvider>
      <Picker />
    </MemoryRouter>
  </AppProviders>,
);
