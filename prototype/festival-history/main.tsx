// MOCKUP ONLY (never in the live build): the real admin festival page in the real organiser frame, with made-up data. Nothing is sent to a server.
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import '@fontsource-variable/inter';
import '@/index.css';
import { AppProviders } from '@/App';
import { CityProvider } from '@/contexts/CityContext';
import { SearchProvider } from '@/components/search/SearchProvider';
import type { EventWorkspace } from '@/modules/organiser/events/eventModel';
import { FestivalAdminPage } from '@/modules/organiser/p3/festival/FestivalAdminPage';
import { R4Shell } from '@/modules/organiser/p3/r4/R4Shell';
import { P3_PATHS } from '@/modules/organiser/p3/shell/paths';
import { store } from './fakes';

const made = (cancelled: boolean) => ({
  series: {
    id: 'fest', name: 'London Spring Bachata Festival', format: 'festival', version: 1, lifecycle_status: 'live', slug: 'spring-fest', recurrence_rule: null,
    passes: [], default_cover_image_url: '', default_ticket_url: 'https://example.com/tickets',
  },
  dates: [{ id: 'd1', version: 1, occurrence_date: '2027-03-05', lifecycle_status: cancelled ? 'cancelled' : 'scheduled' }],
  program: [], gallery: [], organiserIds: [], musicStyles: [], videoUrls: [],
}) as unknown as EventWorkspace;

const REASONS = ['Venue closed', 'Teacher unavailable', 'Bank holiday', 'Low signups', 'Venue not available', 'No reason', 'Other'].map((label) => ({ key: label.toLowerCase().replace(/ /g, '_'), label }));

function Drawing() {
  const [cancelled, setCancelled] = useState(false);
  store.flip = () => setCancelled((c) => !c);
  useQueryClient().setQueryData(['cancellation-reasons'], (old: unknown) => old ?? REASONS);
  return <FestivalAdminPage ws={made(cancelled)} />;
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
