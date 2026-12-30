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
import { AppChrome } from '@/components/AppChrome';
import { FESTIVALS_LIST_QUERY_KEY } from '@/lib/festivalsList';
import FestivalHub from '@/pages/FestivalHub';
import { festivalNightQueryKey } from '@/pages/festivalHubNights';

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

const LIST = [
  { id: 'fest', name: 'London Spring Bachata Festival', city: 'London', date: '2027-03-05', start_time: null, poster_url: null, end_date: '2027-03-07', cancelled: true },
  { id: 'two', name: 'Sensual Weekend', city: 'Manchester', date: '2027-04-09', start_time: null, poster_url: null, end_date: '2027-04-11' },
  { id: 'three', name: 'Coast Bachata Congress', city: 'Brighton', date: '2027-05-14', start_time: null, poster_url: null, end_date: '2027-05-16' },
];

function ListDrawing() {
  const qc = useQueryClient();
  useState(() => {
    qc.setQueryData(FESTIVALS_LIST_QUERY_KEY, LIST);
    LIST.forEach((f) => qc.setQueryData(festivalNightQueryKey(f.id), null));
  });
  return <CityProvider><SearchProvider><AppChrome><FestivalHub serverTodayKey="2026-12-30" /></AppChrome></SearchProvider></CityProvider>;
}

// Mockup only: the small button at the top swaps between the admin page and what dancers see.
function Views() {
  const [list, setList] = useState(false);
  return (
    <>
      <button type="button" data-testid="mock-swap" onClick={() => setList((v) => !v)} style={{ position: 'fixed', top: 2, left: '50%', transform: 'translateX(-50%)', zIndex: 99999, background: '#ffd400', color: '#000', borderRadius: 20, padding: '3px 10px', fontSize: 12 }}>
        {list ? 'Back to admin page' : 'See the Festivals page'}
      </button>
      {list ? <ListDrawing /> : (
        <CityProvider><SearchProvider><Routes><Route element={<R4Shell />}><Route path={`${P3_PATHS.events}/:id`} element={<Drawing />} /></Route></Routes></SearchProvider></CityProvider>
      )}
    </>
  );
}

createRoot(document.getElementById('root')!).render(
  <AppProviders>
    <MemoryRouter initialEntries={[`${P3_PATHS.events}/fest`]}>
      <Views />
    </MemoryRouter>
  </AppProviders>,
);
