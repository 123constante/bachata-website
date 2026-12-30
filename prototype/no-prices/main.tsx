// MOCKUP ONLY (never in the live build): the real admin festival page in the real organiser frame, with made-up data. Nothing is sent to a server.
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import '@fontsource-variable/inter';
import '@/index.css';
import { AppProviders } from '@/App';
import { CityProvider } from '@/contexts/CityContext';
import { SearchProvider } from '@/components/search/SearchProvider';
import { FestivalPage } from '@/modules/organiser/p3/festival/FestivalPage';
import { type Sheet } from '@/modules/organiser/p3/festival/festivalModel';
import { R4Shell } from '@/modules/organiser/p3/r4/R4Shell';
import { P3_PATHS } from '@/modules/organiser/p3/shell/paths';
import '@/modules/organiser/p3/v2/adminBar.css';
import '@/modules/organiser/p3/v2/v2.css';

const days = ["2027-03-05", "2027-03-06", "2027-03-07"].map((date, offset) => ({ date, offset, sessions: [] }));
const none = () => {};

function Drawing() {
  const [sheet, setSheet] = useState<Sheet>({ kind: "closed" });
  return (
    <FestivalPage days={days} passes={[]} photos={4} link="https://example.com/tickets" draft={false} readOnly={false} sheet={sheet} onSheet={setSheet}
      onDay={none} onPasses={none} onPictures={none} today="2026-12-30" busy={false} canAdd liveWhy={null} liveFailed={null} moveWhy={null}
      onAddDay={none} onMove={none} onCopy={none} onLink={none} onLive={none} onOpenCopy={none} />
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
