// MOCKUP ONLY (never in the live build): the real Passes screen with made-up data. Nothing is sent to a server.
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import '@fontsource-variable/inter';
import '@/index.css';
import { AppProviders } from '@/App';
import { CityProvider } from '@/contexts/CityContext';
import { SearchProvider } from '@/components/search/SearchProvider';
import { FestivalPasses } from '@/modules/organiser/p3/festival/FestivalExtras';
import { passesOf, putPass, dropPass, type Sheet } from '@/modules/organiser/p3/festival/festivalModel';
import '@/modules/organiser/p3/theme/p3.css';
import '@/modules/organiser/p3/v2/v2.css';
import { SiteFrame } from './Frame';

const days = ['2027-03-05', '2027-03-06', '2027-03-07'];
const start = [
  { id: 'full', name: 'Full Pass', price: 160, early_bird_price: 105, currency: 'GBP', covers_days: days },
  { id: 'sat', name: 'Saturday party', price: 25, currency: 'GBP', covers_days: [days[1]] },
];

function Drawing() {
  const [raw, setRaw] = useState<unknown[]>(start);
  const [sheet, setSheet] = useState<Sheet>({ kind: 'closed' });
  return (
    <div className="p3-screen fe-page p3-theme">
      <FestivalPasses passes={passesOf(raw)} days={days} dropped={[]} readOnly={false} sheet={sheet} busy={false} onSheet={setSheet} onBack={() => {}}
        onSave={(p) => { setRaw((r) => putPass(r, p, `new-${r.length}`)); setSheet({ kind: 'closed' }); }}
        onDelete={(id) => { setRaw((r) => dropPass(r, id)); setSheet({ kind: 'closed' }); }} />
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <AppProviders>
    <MemoryRouter>
      <CityProvider>
        <SearchProvider>
          <SiteFrame><Drawing /></SiteFrame>
        </SearchProvider>
      </CityProvider>
    </MemoryRouter>
  </AppProviders>,
);
