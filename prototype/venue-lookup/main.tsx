// DRAWING ONLY (never in the live build): the real components with made-up data. Nothing is sent to a server.
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import '@fontsource-variable/inter';
import '@/index.css';
import '@/modules/organiser/p3/theme/p3.css';
import { AppProviders } from '@/App';
import { AppChrome } from '@/components/AppChrome';
import { CityProvider } from '@/contexts/CityContext';
import { SearchProvider } from '@/components/search/SearchProvider';
import GlobalLayout from '@/components/layout/GlobalLayout';
import { buildBreadcrumbs } from '@/lib/breadcrumbs';
import { VenueFind } from '@/modules/organiser/p3/v2/VenueFind';
import { VenueAddSheet } from '@/modules/organiser/shared/VenueAddSheet';
import { VenueFactsCard, type VenueFactsCardProps } from '@/modules/organiser/shared/VenueEditSheet';
import { VenueDuplicate, VenueFinder } from '@/modules/organiser/shared/VenueFlow';
import { ownVenueKey } from '@/modules/organiser/shared/venueLookup';
import { venueOptionsQueryKey } from '@/modules/organiser/shared/publicVenues';
import { VenueBlock } from '@/modules/event-page/bento/blocks/VenueBlock';
import VenueEntity from '@/pages/VenueEntity';
import { BentoPage } from '@/modules/event-page/bento/BentoPage';
import { VenueFactsTile } from '@/components/venue/VenueFactsTile';
import { stationLine, venueStations } from '@/components/venue/venueStations';
import { CASES, VENUE_ID, eventLocation, liveAnswer, livePlace, publicVenue } from './data';
import { EVENT_ID, PUBLIC, eventSnapshot, facilityOptions, whatsOn } from './publicData';

// The "show everything" cases, on both public pages.
for (const page of ['event', 'venue'] as const)
  for (const [draw, c] of Object.entries(PUBLIC)) CASES[`public-${page}-${draw}`] = { label: `Public ${page} page, ${c.label}`, kind: 'public', page, draw };

const name = new URLSearchParams(location.search).get('case');
const current = name ? CASES[name] : undefined;
const shown = current?.kind === 'public' ? PUBLIC[current.draw].venue : null;
const noop = () => {};

const realFetch = window.fetch.bind(window);
window.fetch = async (input, init) => {
  const url = String(input instanceof Request ? input.url : input);
  if (!url.includes('mockup.invalid')) return realFetch(input, init);
  const drawn = !shown ? undefined : url.includes('get_public_venue_by_venues_id') ? shown : url.includes('event_view_p5') ? eventSnapshot(shown)
    : url.includes('calendar_events_dto') ? whatsOn : url.includes('facility_options') ? facilityOptions : undefined;
  const body = drawn ?? (url.includes('/functions/v1/venue-lookup') ? liveAnswer : url.includes('get_public_venue_by_venues_id') && current?.kind === 'venue' ? publicVenue(current.full) : url.includes('/rpc/get_') ? null : []);
  return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });
};

function Card({ facts: start, ...p }: Omit<VenueFactsCardProps, 'onEdit' | 'pin' | 'onPin' | 'onSave' | 'onClose'>) {
  const [facts, setFacts] = useState(start);
  return <VenueFactsCard {...p} facts={facts} onEdit={(k, value) => setFacts((f) => ({ ...f, [k]: { value } }))} pin={p.mode === 'typed' ? null : { lat: 51.5, lng: -0.1 }} onPin={noop} onSave={noop} onClose={noop} />;
}
type FinderCase = Extract<typeof current, { kind: 'find' }>;
function Finder({ finder }: FinderCase) {
  const [text, setText] = useState(finder.text);
  // Typing again after a list or an error: the old answer no longer fits, so "Find it" comes back.
  return <VenueFinder {...finder} phase={text === finder.text ? finder.phase : 'idle'} text={text} onText={setText} onClose={noop} />;
}
/** The live Where sheet; the button shows only when the venue read (seeded here) says this person created it. */
function Where({ creator }: { creator: boolean }) {
  const qc = useQueryClient();
  qc.setQueryDefaults(ownVenueKey(VENUE_ID), { staleTime: Infinity });
  qc.setQueryData(venueOptionsQueryKey, []);
  qc.setQueryData([...ownVenueKey(VENUE_ID), ''], creator ? { id: VENUE_ID } : null);
  return <VenueFind current={VENUE_ID} currentName="The Copper Room" mode="usual" dateWords="" onSave={noop} onClose={noop} />;
}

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
  if (current.kind === 'public') {
    // AppChrome: the real site header and footer.
    if (current.page === 'venue') return <AppChrome><VenueEntity everyFact /></AppChrome>;
    const nearest = venueStations(shown?.transport_json)[0];
    return <AppChrome><BentoPage eventId={EVENT_ID} occurrenceId={null} venueFacts={{ nearestLine: nearest ? stationLine(nearest) : null, tile: shown && <VenueFactsTile venue={shown} /> }} /></AppChrome>;
  }
  return (
    <GlobalLayout breadcrumbs={buildBreadcrumbs('event.detail', { entityName: 'Friday Bachata', eventType: 'social', isLoading: false })}>
      {current.kind === 'event' ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8, padding: '96px 12px 12px', minHeight: 460 }}>
          <VenueBlock location={eventLocation(current.full) as never} />
        </div>
      ) : (
        <div className="p3-theme">
          {current.kind === 'find' && <Finder {...current} />}
          {current.kind === 'where' && <Where creator={current.creator} />}
          {current.kind === 'add' && (current.draw.step === 'facts' ? <Card {...current.draw} /> : <VenueDuplicate matches={current.draw.matches} onClose={noop} />)}
          {current.kind === 'live' && <VenueAddSheet look="match" initialPlace={livePlace} onPickListed={noop} onPickNew={noop} onPickNearby={noop} onClose={noop} />}
          {current.kind === 'edit' && <Card mode="fix" {...current.edit} />}
        </div>
      )}
    </GlobalLayout>
  );
}

createRoot(document.getElementById('root')!).render(
  <AppProviders>
    <MemoryRouter initialEntries={[current?.kind === 'venue' || (current?.kind === 'public' && current.page === 'venue') ? `/venue-entity/${VENUE_ID}` : current?.kind === 'public' ? `/event/${EVENT_ID}` : '/']}>
      <CityProvider>
        <SearchProvider>
          <Routes>
            <Route path="/" element={<Screen />} />
            <Route path="/event/:id" element={<Screen />} />
            <Route path="/venue-entity/:id" element={<Screen />} />
          </Routes>
        </SearchProvider>
      </CityProvider>
    </MemoryRouter>
  </AppProviders>,
);
