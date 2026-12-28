import { useState } from 'react';
import { Sheet } from '../p3/screens/Sheet';
import './venueAddMatch.css';

/** What the organiser is told about each fact. Drawn only: nothing here reads or saves. */
type FactStatus = 'found' | 'check' | 'add';
export type FactKey = 'photo' | 'name' | 'street' | 'postcode' | 'city' | 'station' | 'stationType' | 'walk' | 'parking' | 'wheelchair' | 'website' | 'phone';
type Fact = { value: string; status?: FactStatus };
export type FactSet = Record<FactKey, Fact>;

const WORD: Record<FactStatus, string> = { found: 'found', check: 'check', add: 'add it' };
const STATION_TYPES = ['Underground', 'Rail', 'DLR', 'Overground', 'Tram', 'Bus'];
const WHEELCHAIR = ['Step-free', 'Some steps', 'Stairs only'];
/** Locked for a venue another organiser also uses (name, pin, street, city, postcode). */
const LOCKED: FactKey[] = ['name', 'street', 'city', 'postcode'];

function Mark({ status }: { status: FactStatus }) {
  if (status === 'check') return <span className="vam-chk">{WORD.check}</span>;
  return <span className={status === 'add' ? 'vam-add' : 'vam-done'}>{WORD[status]}</span>;
}

/** Every fact that will be saved, each editable and labelled. Used by "Is this it?", "Type it in" and "Fix venue details". */
export function VenueFactsForm({ facts, postcodes, locked = false, plain = false }: {
  facts: FactSet; postcodes?: string[]; locked?: boolean;
  /** Typed or already saved values: only blanks are labelled, since nothing was "found". */
  plain?: boolean;
}) {
  // Typed text lives here, so a failed save or a reload warning keeps it on screen.
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(Object.entries(facts).map(([k, f]) => [k, f.value])));
  const set = (k: FactKey, v: string) => setValues((s) => ({ ...s, [k]: v }));
  const field = (k: FactKey, label: string, options?: string[], numeric = false) => {
    const id = `venue-fact-${k}`;
    const off = locked && LOCKED.includes(k);
    const status: FactStatus = !values[k] ? 'add' : facts[k].status ?? 'found';
    return (
      <div className="vam-f">
        <div className="vam-labrow"><label className="vam-lab" htmlFor={id}>{label}</label>{off ? <span className="vam-done">locked</span> : (!plain || status === 'add') && <Mark status={status} />}</div>
        {options ? (
          <select id={id} className="vam-in" value={values[k]} disabled={off} onChange={(e) => set(k, e.target.value)}>
            <option value="">Choose</option>
            {options.map((o) => <option key={o} value={o}>{o}</option>)}
          </select>
        ) : (
          <input id={id} className="vam-in" value={values[k]} disabled={off} inputMode={numeric ? 'numeric' : undefined} onChange={(e) => set(k, e.target.value)} />
        )}
      </div>
    );
  };
  return (
    <div className="vam-facts" data-testid="venue-facts">
      <div className="vam-f">
        <div className="vam-labrow"><span className="vam-lab">Photo</span>{(!plain || !values.photo) && <Mark status={values.photo ? facts.photo.status ?? 'found' : 'add'} />}</div>
        <div className="vam-photo">
          {values.photo ? <img className="vam-thumb vam-thumb-lg" src={values.photo} alt="" loading="lazy" /> : <span className="vam-thumb vam-thumb-lg" aria-hidden="true">No photo</span>}
          <button type="button" className="vam-ghost">{values.photo ? 'Change photo' : 'Add a photo'}</button>
        </div>
      </div>
      {field('name', 'Name')}
      {field('street', 'Street')}
      {field('postcode', 'Postcode')}
      {!!postcodes?.length && !locked && (
        <div className="vam-posts" role="group" aria-label="Postcodes near the pin">
          <p className="vam-why">Postcodes near the pin. Tap one only if you&rsquo;re sure, or type it.</p>
          <div className="vam-chips">{postcodes.map((c) => <button key={c} type="button" className="vam-chip" onClick={() => set('postcode', c)}>{c}</button>)}</div>
        </div>
      )}
      {field('city', 'City')}
      {field('station', 'Nearest station')}
      <div className="vam-2">
        {field('stationType', 'Station type', STATION_TYPES)}
        {field('walk', 'Walk (min)', undefined, true)}
      </div>
      {field('parking', 'Parking')}
      {field('wheelchair', 'Wheelchair access', WHEELCHAIR)}
      {field('website', 'Website')}
      {field('phone', 'Phone')}
    </div>
  );
}

/** "Fix venue details": only the person who created the venue is offered the button that opens this. */
export function VenueEditSheet({ facts, shared = false, saving = false, changed = false, onSave, onReload, onClose }: {
  facts: FactSet; shared?: boolean; saving?: boolean; changed?: boolean; onSave: () => void; onReload: () => void; onClose: () => void;
}) {
  return (
    <Sheet title="Fix venue details" onClose={onClose}>
      <div className="vam" data-testid="venue-edit">
        {shared && <p className="vam-note">Another organiser uses this venue too, so its name, map pin, street, city and postcode are locked.</p>}
        <VenueFactsForm facts={facts} locked={shared} plain />
        {changed && (
          <>
            <p className="vam-red" role="alert">Changed since you opened. Reload; what you typed is kept.</p>
            <button type="button" className="vam-ghost" onClick={onReload}>Reload</button>
          </>
        )}
        <button type="button" className="vam-main" disabled={saving || changed} onClick={onSave}>{saving ? 'Saving\u2026' : 'Save'}</button>
      </div>
    </Sheet>
  );
}
