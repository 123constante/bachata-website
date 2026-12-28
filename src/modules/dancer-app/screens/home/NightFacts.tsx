// The one block every holder sees for a date: venue name, full address with postcode, Map and See the event.
// It only shows things: the facts are handed in.
import { MapPin } from 'lucide-react';
import './nightFacts.css';

export type NightFactsData = {
  venue: string;
  /** Street and town. Null when the venue has no address yet: the name and postcode still show. */
  address: string | null;
  postcode: string | null;
  /** The venue's own map link; else its pin; else a search for its name and postcode. */
  mapUrl: string;
  /** The event page opened on this date. */
  eventUrl: string | null;
};

/** "14 Example Road, London E1 1AA", or just the postcode when the address is not known yet. */
export const addressLine = (f: Pick<NightFactsData, 'address' | 'postcode'>): string => [f.address, f.postcode].filter(Boolean).join(' ');

export function NightFacts({ facts }: { facts: NightFactsData }) {
  const line = addressLine(facts);
  return (
    <div className="nf" data-testid="night-facts">
      <p className="nf-where">
        <MapPin size={16} aria-hidden="true" />
        <span>
          <b data-testid="nf-venue">{facts.venue}</b>
          {line && <span className="nf-addr" data-testid="nf-address">{line}</span>}
        </span>
      </p>
      <div className="nf-acts" style={facts.eventUrl ? undefined : { gridTemplateColumns: '1fr' }}>
        <a className="nf-btn da-tap" data-testid="nf-map" href={facts.mapUrl} target="_blank" rel="noopener noreferrer">Map</a>
        {facts.eventUrl && <a className="nf-btn da-tap" data-testid="nf-event" href={facts.eventUrl}>See the event</a>}
      </div>
    </div>
  );
}
