// MOCKUP ONLY (never in the live build): the flyer inbox screens with made-up data. Nothing is sent anywhere.
// Case = the URL hash (page.html#case-id). The list of cases is screens/flyer-inbox/cases.json.
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import cases from './screens/flyer-inbox/cases.json';
import { MemoryRouter } from 'react-router-dom';
import '@fontsource-variable/inter';
import '@/index.css';
import '@/modules/organiser/p3/theme';
import { AppProviders } from '@/App';
import { CityProvider } from '@/contexts/CityContext';
import { SearchProvider } from '@/components/search/SearchProvider';
import { AppChrome } from '@/components/AppChrome';
import GlobalLayout from '@/components/layout/GlobalLayout';
import Inbox from './screens/flyer-inbox/Inbox';
import ShareLanding from './screens/flyer-inbox/ShareLanding';
import AddToHome from './screens/flyer-inbox/AddToHome';

type Spec = (typeof cases)[number];

const fromHash = (): Spec => cases.find((c) => c.id === location.hash.slice(1)) ?? cases[0];

// Nothing leaves the page: every call to the made-up server answers with nothing.
const realFetch = window.fetch.bind(window);
window.fetch = async (input, init) => {
  const url = String(input instanceof Request ? input.url : input);
  if (!url.includes('mockup.invalid')) return realFetch(input, init);
  return new Response(url.includes('/rpc/') ? 'null' : '[]', { headers: { 'content-type': 'application/json' } });
};

function Screen({ spec }: { spec: Spec }) {
  if (spec.screen === 'share') return <ShareLanding kind={spec.kind!} />;
  if (spec.screen === 'home') return <AddToHome />;
  return <Inbox list={spec.kind ?? 'normal'} open={spec.open} />;
}

function App() {
  const [spec, setSpec] = useState(fromHash);
  useEffect(() => {
    const on = () => { setSpec(fromHash()); scrollTo(0, 0); };
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  return (
    <MemoryRouter>
      <CityProvider>
        <SearchProvider>
          <AppChrome>
            <GlobalLayout showSubheader={false} showGradientBg={false} showProgressBar={false}>
              <select
                value={spec.id}
                onChange={(e) => { location.hash = e.target.value; }}
                aria-label="Which case to show"
                style={{ display: 'block', margin: '6px auto', maxWidth: 'calc(100% - 24px)', font: '13px sans-serif', padding: 6, background: '#fff', color: '#111', border: '2px solid #FFA600', borderRadius: 8 }}
              >
                {[...new Set(cases.map((c) => c.group))].map((g) => (
                  <optgroup key={g} label={g}>
                    {cases.filter((c) => c.group === g).map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                  </optgroup>
                ))}
              </select>
              <div className="p3-theme" style={{ background: 'var(--bg)', color: 'var(--fg)', fontSize: 16, lineHeight: 1.4, minHeight: '70vh', paddingBottom: 24 }}>
                <div style={{ maxWidth: 560, margin: '0 auto', padding: '8px 16px' }}>
                  <p className="p3-note" style={{ marginBottom: 8 }}>Drawing with example data. Nothing is saved or sent.</p>
                  {/* keyed, so each case starts from its own state */}
                  <Screen key={spec.id} spec={spec} />
                </div>
              </div>
            </GlobalLayout>
          </AppChrome>
        </SearchProvider>
      </CityProvider>
    </MemoryRouter>
  );
}

createRoot(document.getElementById('root')!).render(<AppProviders><App /></AppProviders>);
