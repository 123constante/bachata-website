// DRAWING ONLY (never in the live build): the real home and event pages with made-up data.
// `?` nothing = home; `#<case name from ../event-top/data>` = event page.
import '../home-row/stub';
import './cities';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import '@fontsource-variable/inter';
import '@/index.css';
import './desktop.css';
import { AppProviders } from '@/App';
import { AppChrome } from '@/components/AppChrome';
import { CityProvider } from '@/contexts/CityContext';
import { SearchProvider } from '@/components/search/SearchProvider';
import Index from '@/pages/Index';
import { BentoPage } from '@/modules/event-page/bento/BentoPage';
import { CASES } from '../event-top/data';

const event = location.hash.slice(1) in CASES;
window.addEventListener('hashchange', () => location.reload());

createRoot(document.getElementById('root')!).render(
  <AppProviders>
    <MemoryRouter initialEntries={[event ? '/event/e1' : '/city/london-gb']}>
      <CityProvider>
        <SearchProvider>
          <AppChrome>
            <Routes>
              <Route path="/city/:citySlug" element={<Index />} />
              <Route path="/event/:id" element={<BentoPage eventId="e1" occurrenceId="occ-1" />} />
              <Route path="*" element={<p style={{ padding: 24 }}>This opens another page on the real site.</p>} />
            </Routes>
          </AppChrome>
        </SearchProvider>
      </CityProvider>
    </MemoryRouter>
  </AppProviders>,
);
