import { useState } from 'react';
import { VenueAddSheet } from '../../shared/VenueAddSheet';
import { venueOf, type CreateVenue } from './model';
import type { SheetProps } from './sheetsNameDate';
import './sheetsC.css';

/** The three ways in. All three end in the same existing find / check flow (VenueAddSheet); no lookup code lives here. */
export const HOW: { id: 'name' | 'postcode' | 'link'; label: string }[] = [
  { id: 'name', label: 'Venue name' }, { id: 'postcode', label: 'Postcode' }, { id: 'link', label: 'Google Maps link' },
];

/** Place sheet: "Find it by" chooser, then the existing venue add flow. Picking a venue writes the draft; Back and Close change nothing. */
export function SheetPlace({ draft, commit, close }: SheetProps) {
  const [how, setHow] = useState<string | null>(null);
  const pick = (v: CreateVenue) => { commit((d) => ({ ...d, venue: v })); close(); };
  if (how) {
    return (
      <div className="nnc-find" data-testid="nns-place-flow" data-how={how}>
        <VenueAddSheet
          onClose={() => setHow(null)}
          onPickListed={(v) => pick(venueOf(v))}
          onPickNew={(v) => pick({ id: v.id, name: v.name, place: v.city_name, cityName: v.city_name })}
          onPickNearby={(v) => pick({ id: v.id, name: v.name, place: v.city_name, cityName: v.city_name })}
        />
      </div>
    );
  }
  return (
    <>
      <header className="nns-head"><b>Find it by</b><button type="button" className="nns-link" onClick={close} data-testid="nns-close">Close</button></header>
      {draft.venue && <p className="nns-why" data-testid="nns-place-now">Now: {draft.venue.name}{draft.venue.place ? `, ${draft.venue.place}` : ''}</p>}
      <div className="nnc-sq">
        {HOW.map((h) => <button key={h.id} type="button" onClick={() => setHow(h.id)} data-testid={`nns-how-${h.id}`}>{h.label}</button>)}
      </div>
      <button type="button" className="nns-link nnc-back" onClick={close} data-testid="nns-place-back">Back</button>
    </>
  );
}
