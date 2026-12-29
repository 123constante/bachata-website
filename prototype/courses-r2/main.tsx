// MOCKUP ONLY. "#today" is the real calendar, unchanged; "#new" is the copy in views/ with the labels.
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import '@fontsource-variable/inter';
import '@/index.css';
import { AppProviders } from '@/App';
import { CityProvider } from '@/contexts/CityContext';
import { SearchProvider } from '@/components/search/SearchProvider';
import { AppChrome } from '@/components/AppChrome';
import GlobalLayout from '@/components/layout/GlobalLayout';
import { EventCalendar as Today } from '@/components/EventCalendar';
import { EventCalendar as Labelled } from './views/EventCalendar';
import { ROWS } from './data';

// Every database call gets a made-up answer; only the calendar read returns rows.
const realFetch = window.fetch.bind(window);
window.fetch = async (input, init) => {
  const url = String(input instanceof Request ? input.url : input);
  if (!url.includes('mockup.invalid')) return realFetch(input, init);
  const body = url.includes('/rpc/get_calendar_events_v2') ? ROWS : url.includes('/rpc/') ? null : [];
  return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });
};

const Calendar = location.hash === '#new' ? Labelled : Today;

createRoot(document.getElementById('root')!).render(
  <AppProviders>
    <MemoryRouter initialEntries={['/classes']}>
      <CityProvider>
        <SearchProvider>
          <AppChrome>
            <GlobalLayout>
              <Calendar citySlug="london-gb" />
            </GlobalLayout>
          </AppChrome>
        </SearchProvider>
      </CityProvider>
    </MemoryRouter>
  </AppProviders>,
);
