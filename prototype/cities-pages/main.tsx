// DRAWING ONLY (never in the live build): the real home page with made-up data, plus the new city button and sheet.
import './stub';
import { useEffect, useState } from 'react';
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
import { CitySheet } from './CitySheet';
import { CITIES } from './stub';

const which = new URLSearchParams(location.search).get('case') ?? '';
const startCity = which === 'mumbai' ? 'mumbai-in' : 'london-gb';

function CityButton() {
  const { citySlug = 'london-gb' } = useParams();
  const navigate = useNavigate();
  const [open, setOpen] = useState(['list', 'search', 'nomatch', 'loading', 'error', 'many'].includes(which));
  const [card, setCard] = useState<Element | null>(null);
  // The button takes the place of the map's "2 today in London" label and keeps its count.
  const [today, setToday] = useState('');
  useEffect(() => {
    const timer = setInterval(() => {
      const found = document.querySelector('.hm-mapcard');
      setCard(found);
      const label = [...(found?.querySelectorAll('span') ?? [])].find((s) => / (today|on \w+) in /.test(s.textContent ?? ''));
      if (!label) return;
      label.style.display = 'none';
      setToday((label.textContent ?? '').replace(/ in [^0-9]+$/, ''));
    }, 200);
    return () => clearInterval(timer);
  }, []);
  const name = CITIES.find((c) => c.slug === citySlug)?.name ?? citySlug;
  const many = which === 'many'
    ? [...CITIES, ...Array.from({ length: 120 }, (_, i) => ({ slug: `x${i}`, name: `Sample town ${i + 1}`, country: 'United Kingdom' }))]
    : CITIES;
  return (
    <>
      {card && createPortal(
        <button type="button" data-testid="city-chip" aria-haspopup="dialog" aria-label={`Events in ${name}. Change city`}
          onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen(true); }}
          style={{ position: 'absolute', left: 10, top: 10, zIndex: 700, minHeight: 44, maxWidth: 'calc(100% - 70px)', padding: '0 16px', display: 'flex', alignItems: 'center', gap: 8, borderRadius: 22, background: 'rgba(10,10,11,.92)', border: '1px solid rgba(255,255,255,.18)', color: '#fff', fontSize: 15, fontWeight: 700 }}>
          <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{name}</span>
          {today && <span style={{ fontWeight: 400, fontSize: 13, color: 'rgba(255,255,255,.75)', whiteSpace: 'nowrap' }}>&middot; {today}</span>}
          <span aria-hidden="true" style={{ color: '#FFA600' }}>&#9662;</span>
        </button>, card)}
      <CitySheet open={open} onOpenChange={setOpen} cities={many} current={citySlug}
        state={which === 'loading' ? 'loading' : which === 'error' ? 'error' : 'ready'}
        onRetry={() => {}} onPick={(slug) => { setOpen(false); navigate(`/city/${slug}`); }} />
    </>
  );
}

createRoot(document.getElementById('root')!).render(
  <AppProviders>
    <MemoryRouter initialEntries={[`/city/${startCity}`]}>
      <CityProvider>
        <SearchProvider>
          <AppChrome>
            <Routes>
              <Route path="/city/:citySlug" element={<><Index /><CityButton /></>} />
              <Route path="*" element={<p style={{ padding: 24 }}>This opens another page on the real site.</p>} />
            </Routes>
          </AppChrome>
        </SearchProvider>
      </CityProvider>
    </MemoryRouter>
  </AppProviders>,
);
