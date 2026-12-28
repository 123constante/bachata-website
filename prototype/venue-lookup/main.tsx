// DRAWING ONLY (never in the live build): the real components with made-up data. Nothing is sent to a server.
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import '@fontsource-variable/inter';
import '@/index.css';
import '@/modules/organiser/p3/theme/p3.css';
import { AppProviders } from '@/App';
import { CityProvider } from '@/contexts/CityContext';
import { SearchProvider } from '@/components/search/SearchProvider';
import GlobalLayout from '@/components/layout/GlobalLayout';
import { buildBreadcrumbs } from '@/lib/breadcrumbs';
import { VenueFind } from '@/modules/organiser/p3/v2/VenueFind';
import { VenueAddSheet } from '@/modules/organiser/shared/VenueAddSheet';
import { VenueEditSheet } from '@/modules/organiser/shared/VenueEditSheet';
import { VenueBlock } from '@/modules/event-page/bento/blocks/VenueBlock';
import VenueEntity from '@/pages/VenueEntity';
import { CASES, VENUE_ID, eventFacts, eventLocation, fixFacts, liveAnswer, livePlace, publicVenue } from './data';

const name = new URLSearchParams(location.search).get('case');
const current = name ? CASES[name] : undefined;
const noop = () => {};

const realFetch = window.fetch.bind(window);
window.fetch = async (input, init) => {
  const url = String(input instanceof Request ? input.url : input);
  if (!url.includes('mockup.invalid')) return realFetch(input, init);
  const body = url.includes('/functions/v1/venue-lookup') ? liveAnswer : url.includes('get_public_venue_by_venues_id') && current?.kind === 'venue' ? publicVenue(current.full) : url.includes('/rpc/get_') ? null : [];
  return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });
};

function Screen() {
  if (!current) {
    return (
      <main style={{ padding: 16, color: '#fff' }}>
        <h1>Venue lookup drawing</h1>
        <ol>{Object.entries(CASES).map(([k, c]) => <li key={k}><a href={`?case=${k}`} style={{ display: 'block', padding: '10px 0' }}>{c.label}</a></li>)}</ol>
      </main>
    );
  }
  if (current.kind === 'venue') return <VenueEntity />;
  return (
    <GlobalLayout breadcrumbs={buildBreadcrumbs('event.detail', { entityName: 'Friday Bachata', eventType: 'social', isLoading: false })}>
      {current.kind === 'event' ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8, padding: '96px 12px 12px', minHeight: 460 }}>
          <VenueBlock location={eventLocation(current.full) as never} facts={eventFacts(current.full)} />
        </div>
      ) : (
        <div className="p3-theme">
          {current.kind === 'find' && <VenueFind current={null} mode="series" dateWords="" onSave={noop} onClose={noop} finder={current.finder} />}
          {current.kind === 'where' && <VenueFind current={VENUE_ID} currentName="The Copper Room" mode="series" dateWords="" onSave={noop} onClose={noop} fix={current.creator ? { facts: fixFacts, onSave: noop, onReload: noop } : undefined} />}
          {current.kind === 'add' && <VenueAddSheet onPickListed={noop} onPickNew={noop} onPickNearby={noop} onClose={noop} draw={current.draw} />}
          {current.kind === 'live' && <VenueAddSheet look="match" initialPlace={livePlace} onPickListed={noop} onPickNew={noop} onPickNearby={noop} onClose={noop} />}
          {current.kind === 'edit' && <VenueEditSheet {...current.edit} onSave={noop} onClose={noop} />}
        </div>
      )}
    </GlobalLayout>
  );
}

createRoot(document.getElementById('root')!).render(
  <AppProviders>
    <MemoryRouter initialEntries={[current?.kind === 'venue' ? `/venue-entity/${VENUE_ID}` : '/']}>
      <CityProvider>
        <SearchProvider>
          <Routes>
            <Route path="/" element={<Screen />} />
            <Route path="/venue-entity/:id" element={<Screen />} />
          </Routes>
        </SearchProvider>
      </CityProvider>
    </MemoryRouter>
  </AppProviders>,
);
