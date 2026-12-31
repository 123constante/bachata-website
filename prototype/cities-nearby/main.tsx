// DRAWING ONLY (never in the live build): what a city with nothing on looks like. ?case=madrid|mumbai|quiet|nothing|london
import { CITIES, FESTIVALS, kmBetween } from './stub';
import { useCallback, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import '@fontsource-variable/inter';
import '@/index.css';
import { AppProviders } from '@/App';
import { AppChrome } from '@/components/AppChrome';
import { CityProvider } from '@/contexts/CityContext';
import { SearchProvider } from '@/components/search/SearchProvider';
import { CityButton } from '@/modules/city-switch/CityButton';
import Index from '@/pages/Index';
import { NearbyView } from './NearbyView';

const which = new URLSearchParams(location.search).get('case') ?? 'madrid';
const start = which === 'mumbai' ? 'mumbai-in' : which === 'london' ? 'london-gb' : 'madrid-es';

function Page() {
  const { citySlug = start } = useParams();
  const navigate = useNavigate();
  const [opens, setOpens] = useState('');
  const city = CITIES.find((c) => c.slug === citySlug) ?? CITIES[0];
  const near = useMemo(() => CITIES.filter((c) => c.slug !== city.slug && c.week > 0)
    .map((c) => ({ ...c, km: kmBetween(city, c) })).sort((a, b) => a.km - b.km).slice(0, 3), [city]);
  const festivals = useMemo(() => (which === 'nothing' ? [] : FESTIVALS).map((f) => ({ ...f, km: kmBetween(city, f) })), [city]);
  const pick = useCallback((slug: string) => navigate(`/city/${slug}`), [navigate]);
  const openFestival = useCallback((id: string) => setOpens(`the ${FESTIVALS.find((f) => f.id === id)?.name} page`), []);
  if (city.slug === 'london-gb') return <Index />;
  return (
    <>
      <NearbyView city={city} near={near} festivals={festivals} cityButton={<CityButton slug={city.slug} />} onPickCity={pick}
        onOpenFestival={openFestival} onAddEvent={() => setOpens('Add an event')} onCreateProfile={() => setOpens('Create free profile')} />
      {opens && (
        <button type="button" onClick={() => setOpens('')} className="fixed inset-x-2 bottom-20 rounded-xl bg-foreground px-3 py-3 text-[14px] font-bold text-background" style={{ zIndex: 2000 }}>
          Opens {opens} (on the real site)
        </button>
      )}
    </>
  );
}

// A new city starts a new page.
function Keyed() {
  return <Page key={useLocation().pathname} />;
}

createRoot(document.getElementById('root')!).render(
  <AppProviders>
    <MemoryRouter initialEntries={[`/city/${start}`]}>
      <CityProvider>
        <SearchProvider>
          <AppChrome>
            <Routes>
              <Route path="/city/:citySlug" element={<Keyed />} />
              <Route path="*" element={<p style={{ padding: 24 }}>This opens another page on the real site.</p>} />
            </Routes>
          </AppChrome>
        </SearchProvider>
      </CityProvider>
    </MemoryRouter>
  </AppProviders>,
);
