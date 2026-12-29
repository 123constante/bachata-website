// MOCKUP ONLY (never in the live build): the real Passes screen in the real organiser frame, with made-up data. Nothing is sent to a server.
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import '@fontsource-variable/inter';
import '@/index.css';
import { AppProviders } from '@/App';
import { CityProvider } from '@/contexts/CityContext';
import { SearchProvider } from '@/components/search/SearchProvider';
import { FestivalPasses } from '@/modules/organiser/p3/festival/FestivalExtras';
import { passesOf, putPass, dropPass, type Sheet } from '@/modules/organiser/p3/festival/festivalModel';
import { R4Shell } from '@/modules/organiser/p3/r4/R4Shell';
import { P3_PATHS } from '@/modules/organiser/p3/shell/paths';
import '@/modules/organiser/p3/v2/adminBar.css';
import '@/modules/organiser/p3/v2/v2.css';

const days = ['2027-03-05', '2027-03-06', '2027-03-07'];
const start = [
  { id: 'full', name: 'Full Pass', price: 160, early_bird_price: 105, currency: 'GBP', covers_days: days },
  { id: 'sat', name: 'Saturday party', price: 25, currency: 'GBP', covers_days: [days[1]] },
];

function Drawing() {
  const [raw, setRaw] = useState<unknown[]>(start);
  const [sheet, setSheet] = useState<Sheet>({ kind: 'closed' });
  return (
    <FestivalPasses passes={passesOf(raw)} days={days} dropped={[]} readOnly={false} sheet={sheet} busy={false} onSheet={setSheet} onBack={() => {}}
        onSave={(p) => { setRaw((r) => putPass(r, p, `new-${r.length}`)); setSheet({ kind: 'closed' }); }}
        onDelete={(id) => { setRaw((r) => dropPass(r, id)); setSheet({ kind: 'closed' }); }} />
  );
}

createRoot(document.getElementById('root')!).render(
  <AppProviders>
    <MemoryRouter initialEntries={[`${P3_PATHS.events}/fest`]}>
      <CityProvider>
        <SearchProvider>
          <Routes><Route element={<R4Shell />}><Route path={`${P3_PATHS.events}/:id`} element={<Drawing />} /></Route></Routes>
        </SearchProvider>
      </CityProvider>
    </MemoryRouter>
  </AppProviders>,
);
