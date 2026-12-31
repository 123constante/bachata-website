// DRAWING ONLY (never in the live build): the real home page with made-up data, plus the new "Change city" zoomed-out map.
import './stub';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes, useNavigate, useParams } from 'react-router-dom';
import '@fontsource-variable/inter';
import '@/index.css';
import { AppProviders } from '@/App';
import { AppChrome } from '@/components/AppChrome';
import { CityProvider } from '@/contexts/CityContext';
import { SearchProvider } from '@/components/search/SearchProvider';
import Index from '@/pages/Index';
import CityMap from '@/pages/CityMap';
import { CityZoom } from '@/modules/city-switch/CityZoom';
import { flag } from '@/modules/city-switch/cityList';
import { CITIES } from './stub';

const which = new URLSearchParams(location.search).get('case') ?? '';
// ?real=1: the app's own button and picker, for the compare walk.
const real = new URLSearchParams(location.search).has('real');
const startCity = which === 'mumbai' ? 'mumbai-in' : 'london-gb';

// Sits on the home map card and on the full map page. The choice is kept for every page.
function CityButton({ onMap }: { onMap?: boolean }) {
  const { citySlug = startCity, slug } = useParams();
  const here = slug ?? citySlug;
  const navigate = useNavigate();
  const [open, setOpen] = useState(['zoom', 'search', 'nomatch', 'loading', 'error', 'many'].includes(which));
  const [card, setCard] = useState<Element | null>(null);
  // On the home card the city name takes the place of "2 today in London", and the button takes the place of the venue count.
  const [info, setInfo] = useState({ today: '', venues: '' });
  useEffect(() => {
    const timer = setInterval(() => {
      // On the map page the button sits inside the map box, so it never floats over the venue card or footer.
      const found = onMap ? document.querySelector('#root .leaflet-container')?.parentElement ?? null : document.querySelector('.hm-mapcard');
      setCard(found);
      if (onMap || !found) return;
      const label = [...found.querySelectorAll('span')].find((s) => / (today|on \w+) in /.test(s.textContent ?? ''));
      const venues = found.querySelector<HTMLElement>('.hm-hook p');
      if (!label || !venues) return;
      label.style.display = 'none';
      venues.style.visibility = 'hidden';
      setInfo({ today: (label.textContent ?? '').replace(/ in [^0-9]+$/, ''), venues: venues.textContent ?? '' });
    }, 200);
    return () => clearInterval(timer);
  }, [onMap]);
  const city = CITIES.find((c) => c.slug === here) ?? CITIES[0];
  const many = useMemo(() => which === 'many'
    ? [...CITIES, ...Array.from({ length: 120 }, (_, i) => ({ slug: `x${i}`, name: `Sample town ${i + 1}`, country: 'Example', code: 'eu', lat: 36 + (i % 12) * 2, lng: -9 + Math.floor(i / 12) * 4, week: 1 + (i % 5) }))]
    : CITIES, []);
  const close = useCallback(() => setOpen(false), []);
  return (
    <>
      {card && createPortal(
        <>
          {/* The city name and "Change city" are one button, in the same corner on both pages. */}
          <button type="button" data-testid="city-chip" aria-haspopup="dialog" aria-label={`Events in ${city.name}. Change city`}
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen(true); }}
            style={{ position: 'absolute', left: 8, top: 8, zIndex: 700, maxWidth: 'calc(100% - 60px)', minHeight: 44, padding: '0 6px 0 12px', display: 'flex', alignItems: 'center', gap: 10, borderRadius: 22, background: 'rgba(10,10,11,.92)', border: '1px solid rgba(255,255,255,.18)', color: '#fff' }}>
            <b style={{ fontSize: 16, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{flag(city.code)} {city.name}</b>
            <span style={{ flexShrink: 0, fontSize: 12, fontWeight: 700, padding: '6px 10px', borderRadius: 16, background: 'rgba(255,255,255,.12)' }}>Change city &#9662;</span>
          </button>
          {!onMap && (
            <span style={{ position: 'absolute', left: 12, bottom: 14, zIndex: 700, fontSize: 12, color: '#fff', textShadow: '0 1px 4px #000', pointerEvents: 'none' }}>
              {[info.today, info.venues].filter(Boolean).join(' \u00b7 ')}
            </span>
          )}
        </>, card)}
      <CityZoom open={open} onClose={close} cities={many} current={here}
        state={which === 'loading' ? 'loading' : which === 'error' ? 'error' : 'ready'}
        onRetry={() => {}} onPick={(to) => { setOpen(false); navigate(onMap ? `/city/${to}/map` : `/city/${to}`); }} />
    </>
  );
}

// A new city starts a new map, so it opens on that city.
function Home() {
  const { citySlug } = useParams();
  return <><Index key={citySlug} />{!real && <CityButton />}</>;
}

createRoot(document.getElementById('root')!).render(
  <AppProviders>
    <MemoryRouter initialEntries={[`/city/${startCity}${which === 'mappage' ? '/map' : ''}`]}>
      <CityProvider>
        <SearchProvider>
          <AppChrome>
            <Routes>
              <Route path="/city/:citySlug" element={<Home />} />
              <Route path="/city/:slug/map" element={<><CityMap />{!real && <CityButton onMap />}</>} />
              <Route path="*" element={<p style={{ padding: 24 }}>This opens another page on the real site.</p>} />
            </Routes>
          </AppChrome>
        </SearchProvider>
      </CityProvider>
    </MemoryRouter>
  </AppProviders>,
);
