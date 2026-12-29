// DRAWING ONLY (never in the live build): the real event page with made-up data. Nothing is sent to a server.
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import '@fontsource-variable/inter';
import '@/index.css';
import { AppProviders } from '@/App';
import { AppChrome } from '@/components/AppChrome';
import { CityProvider } from '@/contexts/CityContext';
import { SearchProvider } from '@/components/search/SearchProvider';
import { rafflePoolJoinedKey } from '@/lib/raffleSession';
import { BentoPage } from '@/modules/event-page/bento/BentoPage';
import { CASES, caseName, current } from './data';

const realFetch = window.fetch.bind(window);
window.fetch = async (input, init) => {
  const url = String(input instanceof Request ? input.url : input);
  if (!url.includes('mockup.invalid')) return realFetch(input, init);
  const body = url.includes('get_nights_going_v1') ? JSON.stringify([{ occurrence_id: 'occ-1', going_count: 6, people: [] }]) : '[]';
  return new Response(body, { headers: { 'content-type': 'application/json' } });
};

// The joined mark is per case, so one case never leaks into the next.
if (current.joined) localStorage.setItem(rafflePoolJoinedKey, '1');
else { localStorage.removeItem(rafflePoolJoinedKey); sessionStorage.removeItem(rafflePoolJoinedKey); }

function Screen() {
  if (!caseName) {
    return (
      <main style={{ padding: 16, color: '#fff' }}>
        <h1>Event page top drawing</h1>
        <ol>{Object.entries(CASES).map(([k, c]) => <li key={k}><a href={`?case=${k}`} style={{ display: 'block', padding: '10px 0' }}>{c.label}</a></li>)}</ol>
      </main>
    );
  }
  return <BentoPage eventId="e1" occurrenceId="occ-1" />;
}

createRoot(document.getElementById('root')!).render(
  <AppProviders>
    <MemoryRouter initialEntries={['/event/e1']}>
      <CityProvider>
        <SearchProvider>
          <AppChrome><Routes><Route path="/event/:id" element={<Screen />} /></Routes></AppChrome>
        </SearchProvider>
      </CityProvider>
    </MemoryRouter>
  </AppProviders>,
);
