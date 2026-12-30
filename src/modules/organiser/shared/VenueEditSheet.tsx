import { Suspense, useEffect, useLayoutEffect, useRef, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { lazyWithRetry } from '@/lib/lazyWithRetry';
import { useKeyboardInset } from '../ui/useKeyboardInset';
import { Sheet } from '../p3/screens/Sheet';
import { cleanWebsite } from './venueAdd';
import { FLYER_ACCEPT } from './flyerModel';
import type { FactKey, FactSet, Pin } from './venueLookup';
import { TownPicks } from './TownPicks';
import type { Town } from './towns';
import './venueAddMatch.css';

const VenueMiniMap = lazyWithRetry(() => import('./VenueMiniMap'));

/** One small box per row; website and phone share one, and so do the three station facts (as the live card's website box does). */
type Box = 'photo' | 'name' | 'street' | 'postcode' | 'city' | 'station' | 'parking' | 'wheelchair' | 'web';

const STATION_TYPES = ['Underground', 'Rail', 'DLR', 'Overground', 'Tram', 'Bus'];
const WHEELCHAIR = ['Step-free', 'Some steps', 'Stairs only'];
const BOX_TITLE: Record<Box, string> = { photo: 'Photo', name: 'Name', street: 'Number and street', postcode: 'Postcode', city: 'City', station: 'Nearest station', parking: 'Parking', wheelchair: 'Wheelchair access', web: 'Website and phone' };
const CARD_TITLE = { isit: 'Is this it?', typed: 'Type it in', fix: 'Fix venue details' };
/** Where a venue is. London venues are handed none, so they look as before. `country` and `abroad`: a venue outside the UK; `district`: the part of `city` it is in. `city` '': no town found. */
export interface VenueWhere { city: string; country?: string; /** The country's ISO code. */ code?: string; district?: string; abroad?: boolean }
export const cityCountry = (w: VenueWhere) => [w.city, w.country].filter(Boolean).join(', ');
export const underCity = (w: VenueWhere) => (w.district && w.city ? `${w.district}, under ${w.city}` : '');
/** The one quiet line on a venue card abroad. */
export const VenueTime = ({ where }: { where?: VenueWhere | null }) => (where?.abroad && where.city ? <p className="vam-why" data-testid="venue-time">Event times are {where.city} time</p> : null);
/** No town found: the venue still saves; the event cannot go public without one. Never filled with London. */
export const AskTown = ({ onClick }: { onClick: () => void }) => (
  <button type="button" className="vam-ask" onClick={onClick} data-testid="venue-ask-town"><b>Which town is it in?</b><span>The event cannot go public without it.</span></button>
);

const boxOf = (k: FactKey): Box => (k === 'website' || k === 'phone' ? 'web' : k === 'stationType' || k === 'walk' ? 'station' : k);
const fieldId = (k: FactKey) => `vf-fact-${k}`;

/** Keeps the sheet around the returned ref above the phone keyboard (same measure as FieldSheet); the two CSS files read the values. */
export function useAboveKeyboard() {
  const ref = useRef<HTMLDivElement>(null);
  const { inset, height } = useKeyboardInset();
  useLayoutEffect(() => {
    const sheet = ref.current?.closest<HTMLElement>('.p3-scrim, .ev2-sheet');
    sheet?.style.setProperty('--kb-inset', `${inset}px`);
    sheet?.style.setProperty('--kb-height', height ? `${height}px` : '100vh');
  });
  return ref;
}

/** Who the lookup's data comes from (docs/plans/venue-ref-data.md): shown wherever its results are shown. `abroad`: no UK station or postcode data is used. */
export const LookupCredit = ({ abroad = false }: { abroad?: boolean }) => (
  <p className="vam-credit">Places: Overture Maps Foundation. {!abroad && <>Stations: Powered by TfL Open Data. </>}Car parks and access: &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>, ODbL.{!abroad && <> Postcodes: contains OS data, Royal Mail data and National Statistics data &copy; Crown copyright and database right.</>}</p>
);

export interface VenueFactsCardProps {
  /** isit: found by search. typed: typed by hand. fix: a saved venue, opened by the person who created it. */
  mode: 'isit' | 'typed' | 'fix';
  /** The parent holds the values, so closing a box, a failed save or a reload never loses what was typed. */
  facts: FactSet; onEdit: (k: FactKey, value: string, /** The listed town tapped, for `city`. */ town?: Town) => void;
  /** null (typing it in, not placed yet): no map. */
  pin: Pin | null; onPin: (lat: number, lng: number) => void;
  /** One line about the pin, under the map. */
  pinNote?: string | null;
  onPhoto?: (file: File) => void; photoProblem?: string | null; photoBusy?: boolean;
  /** Codes near the pin: offered in the postcode box, never filled in without a tap. */
  postcodes?: string[];
  /** Another organiser uses this venue: name, address and pin are locked. */
  shared?: boolean;
  checkFailed?: boolean; saveFailed?: boolean; saving?: boolean; changed?: boolean;
  /** Station, parking and postcodes are being looked up. */
  checking?: boolean;
  /** Why the lookup or the save said no, in plain words; absent: the standard line. */
  checkText?: string | null; saveError?: string | null;
  /** Open on this fact's small box. */
  open?: FactKey;
  onSave: () => void; onClose: () => void; onReload?: () => void; onRetry?: () => void; onRestart?: () => void;
  /** Absent: a London venue, as before. */
  where?: VenueWhere | null;
  /** The save found no listed town near the pin: ask for it, whatever the City row says. */
  townRefused?: boolean;
}

/** The live "Is this it?" card with every fact as a row. No inputs on the card: a row opens a small box above the keyboard. */
export function VenueFactsCard({ mode, facts: now, onEdit: set, pin, onPin, pinNote, onPhoto, photoProblem, photoBusy = false, postcodes = [], shared = false, checkFailed: noAnswer = false, saveFailed = false, saving = false, changed = false, checking = false, checkText, saveError, open, onSave, onClose, onReload, onRetry, onRestart, where, townRefused = false }: VenueFactsCardProps) {
  const [at, setAt] = useState<FactKey | null>(open ?? null);
  const file = useRef<HTMLInputElement>(null);
  const root = useAboveKeyboard();
  // After the sheet's own focus step (a parent effect runs after its child's).
  useEffect(() => { if (at) document.getElementById(fieldId(at))?.focus(); }, [at]);
  const v = (k: FactKey) => now[k].value.trim();
  // P801: one source that could not be checked is enough to say so. Blank facts only: a typed value needs no lookup.
  const checkFailed = noAnswer || Object.values(now).some((f) => f.failed && !f.value);
  const back = () => setAt(null);
  const box = at && boxOf(at);
  const abroad = !!where?.abroad;
  // Not while the lookup may still fill it, and never for a locked (shared) venue.
  const askTown = !shared && !checking && ((!!where && !v('city')) || (townRefused && !now.city.town));
  const postWord = abroad ? 'Postal code' : 'Postcode';
  const boxTitle = (b: Box) => (b === 'postcode' ? postWord : b === 'city' && askTown ? 'Which town is it in?' : BOX_TITLE[b]);

  // `alone`: the only field in its box, so the box title is its label.
  const fld = (k: FactKey, label: string, more?: InputHTMLAttributes<HTMLInputElement>, alone = false) => (
    <div className="vam-f">
      {!alone && <div className="vam-labrow"><label className="vam-lab" htmlFor={fieldId(k)}>{label}</label>{now[k].check && v(k) && <span className="vam-chk">Check</span>}</div>}
      <input id={fieldId(k)} aria-label={alone ? label : undefined} className="vam-in" value={now[k].value} maxLength={120} autoComplete="off" enterKeyHint="done" onChange={(e) => set(k, e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') back(); }} {...more} />
    </div>
  );
  const webBad = cleanWebsite(v('website')) === null;
  const boxes: Record<Box, () => ReactNode> = {
    name: () => <>{fld('name', 'Name', {}, true)}{!v('name') && <p className="vam-red" role="alert">Add the venue name to save.</p>}</>,
    street: () => fld('street', 'Number and street', {}, true),
    city: () => <>{fld('city', 'City', {}, true)}{!now.city.town && (askTown || (abroad && now.city.hand)) && <TownPicks text={now.city.value} first={where?.code} onPick={(t) => set('city', t.name, t)} />}</>,
    parking: () => fld('parking', 'Parking', { placeholder: 'Street parking after 6.30pm' }, true),
    postcode: () => (
      <>
        {fld('postcode', postWord, { maxLength: 10, autoCapitalize: 'characters' }, true)}
        {!abroad && postcodes.length > 0 && (
          <div className="vam-posts" role="group" aria-label="Postcodes near the pin">
            <p className="vam-why">Postcodes near the pin. Tap one only if you&rsquo;re sure it&rsquo;s right.</p>
            <div className="vam-chips">{postcodes.map((c) => <button key={c} type="button" className="vam-chip" onClick={() => set('postcode', c)}>{c}</button>)}</div>
          </div>
        )}
      </>
    ),
    station: () => (
      <>
        {fld('station', 'Station name')}
        <div className="vam-2">
          <div className="vam-f">
            <div className="vam-labrow"><label className="vam-lab" htmlFor={fieldId('stationType')}>Type</label></div>
            <select id={fieldId('stationType')} className="vam-in" value={now.stationType.value} onChange={(e) => set('stationType', e.target.value)}>
              <option value="">Choose</option>
              {STATION_TYPES.map((o) => <option key={o}>{o}</option>)}
            </select>
          </div>
          {fld('walk', 'Minutes to walk', { inputMode: 'numeric', maxLength: 2 })}
        </div>
      </>
    ),
    web: () => (
      <>
        <p className="vam-why">Dancers see these. Use the venue&rsquo;s own public number.</p>
        {fld('website', 'Website', { inputMode: 'url', autoCapitalize: 'none', maxLength: 300, placeholder: 'Optional' })}
        {webBad && <p className="vam-red" role="alert">That website doesn&rsquo;t look right</p>}
        {fld('phone', 'Phone', { type: 'tel', inputMode: 'tel', maxLength: 40, placeholder: 'Optional' })}
      </>
    ),
    wheelchair: () => (
      <div className="vam-sq">
        {WHEELCHAIR.map((o) => <button key={o} type="button" className={`vam-sqb${v('wheelchair') === o ? ' on' : ''}`} aria-pressed={v('wheelchair') === o} onClick={() => set('wheelchair', v('wheelchair') === o ? '' : o)}>{o}</button>)}
      </div>
    ),
    photo: () => (
      <>
        {v('photo') && <img className="vam-pic" src={v('photo')} alt="The venue" loading="lazy" />}
        <button type="button" className="vam-ghost" disabled={photoBusy} onClick={() => { if (v('photo')) set('photo', ''); else file.current?.click(); }} data-testid="venue-fact-photo">{v('photo') ? 'Remove' : 'Add a photo'}</button>
        {photoProblem && <p className="vam-red" role="alert">{photoProblem}</p>}
      </>
    ),
  };
  if (box) {
    return (
      <Sheet title={boxTitle(box)} onClose={back}>
        <span className="vam-fresh" aria-hidden="true" />
        <div ref={root} className="vam vam-stack vam-box" data-testid="venue-fact-box">
          {boxes[box]()}
          <button type="button" className="vam-main" onClick={back}>Done</button>
        </div>
        {box === 'photo' && <input ref={file} type="file" accept={FLYER_ACCEPT} className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onPhoto?.(f); }} data-testid="venue-fact-photo-input" />}
      </Sheet>
    );
  }

  const blankOf = (k: FactKey) => (mode !== 'isit' ? 'Not added' : checking && !now[k].hand ? 'Checking\u2026' : noAnswer || now[k].failed ? 'Not checked' : 'Not found');
  const row = (label: string, k: FactKey, value: ReactNode, { lock = false, part = false, check = !!now[k].check } = {}) => (
    <button key={k} type="button" className="vam-row-d" disabled={lock || saving} onClick={() => setAt(k)} data-testid={`venue-fact-row-${k}`}>
      <span className="vam-row-l">{label}</span>
      <span className={`vam-row-v${value ? '' : ' vam-blank'}${!value && blankOf(k) === 'Not found' ? ' vam-missing' : ''}`}>{value || blankOf(k)}</span>
      {!lock && (!value || part ? <span className="vam-add">Add</span> : check && <span className="vam-chk">Check</span>)}
      {!lock && <span className="vam-chev" aria-hidden="true">&rsaquo;</span>}
    </button>
  );
  const walk = v('walk') && `${v('walk')} min walk`;
  const more = [v('stationType'), walk].filter(Boolean).join(', ');
  const station = v('station') && <>{v('station')}{more && <small>{more}</small>}</>;
  // Abroad there is no station lookup; a missing town has its own question.
  const lacking = [v('street'), askTown || v('city'), v('postcode'), abroad || station, v('parking'), v('wheelchair'), v('website'), v('phone'), v('photo')].filter((x) => !x).length;
  const them = lacking === 1 ? 'it' : 'them';
  const line = mode === 'fix' ? (shared ? 'Another organiser uses this venue too, so its name, address and pin are locked.' : null)
    : checkFailed || checking ? null : lacking ? `${lacking} not found. Add ${them} now if you know ${them}.` : 'Check these details are right, then save.';
  const save = mode === 'fix' ? 'Save' : saveFailed ? 'Try again' : mode === 'typed' ? 'Save venue' : 'Yes, save venue';
  return (
    <Sheet title={CARD_TITLE[mode]} onClose={onClose}>
      <span className="vam-fresh" aria-hidden="true" />
      <div ref={root} className="vam vam-stack" data-testid="venue-facts-card">
        {mode === 'typed' ? <p className="vam-why">For venues the search cannot find, also outside London or abroad.</p> : (
          <>
            <div className="vam-it">
              <b>{v('name')}</b>
              {line && <p className="vam-why">{line}</p>}
              <VenueTime where={where} />
            </div>
            {/* Above the rows: below them (as today) it would sit under the first screen, now the card is longer. */}
            {checkFailed && <div className="vam-failed" role="status"><span>{checkText ?? 'Could not check'}</span><button type="button" className="vam-link" onClick={onRetry}>Try again</button></div>}
          </>
        )}
        {askTown && <AskTown onClick={() => setAt('city')} />}
        {pin && (
          <div className="vam-mapbox vam-mapbox-it">
            <Suspense fallback={<div className="vam-map" aria-hidden="true" />}>
              <VenueMiniMap lat={pin.lat} lng={pin.lng} busy={saving || shared} onMove={onPin} />
            </Suspense>
          </div>
        )}
        {pinNote && <p className="vam-why" role="status" data-testid="venue-pin-note">{pinNote}</p>}
        <div className="vam-rows">
          {mode === 'typed' && row('Name', 'name', v('name'))}
          {row('Street', 'street', v('street'), { lock: shared })}
          {row('City', 'city', where && v('city') ? <>{abroad ? cityCountry({ ...where, city: v('city') }) : v('city')}{underCity(where) && <small>{underCity(where)}</small>}</> : v('city'), { lock: shared })}
          {row(postWord, 'postcode', v('postcode'), { lock: shared })}
          <p className="vam-cap">Getting there</p>
          {!abroad && row('Station', 'station', station, { part: !v('stationType') || !walk, check: !!(now.station.check || now.walk.check) })}
          {row('Parking', 'parking', v('parking'))}
          {row('Step-free', 'wheelchair', v('wheelchair') === WHEELCHAIR[0] ? 'Yes' : v('wheelchair'))}
          <p className="vam-cap">Contact for dancers</p>
          {row('Website', 'website', v('website').replace(/^https?:\/\//i, '').replace(/\/$/, ''))}
          {row('Phone', 'phone', v('phone'))}
          <p className="vam-cap">Photo for dancers</p>
          {row('Photo', 'photo', v('photo') && <img className="vam-pic" src={v('photo')} alt="The venue" loading="lazy" />)}
        </div>
        {mode === 'isit' && Object.values(now).some((f) => f.check) && <p className="vam-legend"><span className="vam-chk">Check</span> Found in map data, not confirmed by the venue.</p>}
        {mode === 'isit' && <LookupCredit abroad={abroad} />}
        {webBad && <p className="vam-red">That website doesn&rsquo;t look right</p>}
        {!v('name') && <p className="vam-red" data-testid="venue-add-reason">Add the venue name to save.</p>}
        {saveFailed && <p className="vam-red" role="alert" data-testid="venue-add-error">{saveError ?? <>Couldn&rsquo;t save the venue. What you typed is kept. Try again.</>}</p>}
        {changed && <p className="vam-red" role="alert">Changed since you opened. Reload; what you typed is kept.</p>}
        {changed && <button type="button" className="vam-ghost" onClick={onReload} data-testid="venue-fix-reload">Reload</button>}
        <button type="button" className="vam-main" disabled={saving || checking || changed || webBad || photoBusy || !v('name')} onClick={onSave} data-testid="venue-add-save">{saving ? 'Saving\u2026' : checking ? 'Checking\u2026' : save}</button>
        {!(mode === 'fix' && shared) && (
          <div className="vam-links">
            {mode !== 'typed' && <button type="button" className="vam-link" disabled={saving} onClick={() => setAt('name')}>Change the name</button>}
            {mode !== 'fix' && <button type="button" className="vam-link vam-quiet" disabled={saving} onClick={onRestart} data-testid="venue-add-restart">{mode === 'isit' ? 'No, start again' : 'Start again'}</button>}
          </div>
        )}
      </div>
    </Sheet>
  );
}
